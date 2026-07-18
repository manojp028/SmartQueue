import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Session from '../models/Session.js';
import logger from '../config/logger.js';

// Helper: Hash refresh token for secure database storage
const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

// Helper: Parse ms/string expiry into seconds/milliseconds
const getExpiryMs = (expiryStr) => {
  // Simple parser: e.g., '15m' -> 15 * 60 * 1000, '7d' -> 7 * 24 * 3600 * 1000
  const unit = expiryStr.slice(-1);
  const value = parseInt(expiryStr.slice(0, -1), 10);
  switch (unit) {
    case 'm': return value * 60 * 1000;
    case 'h': return value * 60 * 60 * 1000;
    case 'd': return value * 24 * 60 * 60 * 1000;
    default: return value * 1000; // seconds
  }
};

// Helper: Generate tokens and save session in DB
const generateTokensAndSession = async (user, req) => {
  // Generate Access Token (short-lived)
  const accessToken = jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY }
  );

  // Generate Refresh Token (long-lived) with a unique JTI (JWT ID) to prevent collisions
  const refreshToken = jwt.sign(
    { 
      id: user._id,
      jti: crypto.randomBytes(16).toString('hex')
    },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRY }
  );

  // Hash Refresh Token before storing
  const tokenHash = hashToken(refreshToken);

  // Determine expiration date
  const expiryMs = getExpiryMs(process.env.JWT_REFRESH_EXPIRY || '7d');
  const expiresAt = new Date(Date.now() + expiryMs);

  // Store in database Session collection (multi-device support)
  await Session.create({
    userId: user._id,
    tokenHash,
    userAgent: req.headers['user-agent'] || 'unknown',
    ipAddress: req.ip || req.connection.remoteAddress,
    expiresAt
  });

  return { accessToken, refreshToken };
};

// Helper: Clear cookie config options
const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/'
});

// @desc    Register a new user
// @route   POST /api/v1/auth/register
// @access  Public
export const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    // Check if user already exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'Email is already registered'
      });
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role: role || 'customer'
    });

    const { accessToken, refreshToken } = await generateTokensAndSession(user, req);

    // Set refresh token in HttpOnly cookie
    const cookieOptions = {
      ...getCookieOptions(),
      maxAge: getExpiryMs(process.env.JWT_REFRESH_EXPIRY || '7d')
    };

    res.cookie('refreshToken', refreshToken, cookieOptions);

    res.status(201).json({
      success: true,
      accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user
// @route   POST /api/v1/auth/login
// @access  Public
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    // Find user and explicitly select password field
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'User account is deactivated'
      });
    }

    // Validate password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const { accessToken, refreshToken } = await generateTokensAndSession(user, req);

    // Set refresh token in HttpOnly cookie
    const cookieOptions = {
      ...getCookieOptions(),
      maxAge: getExpiryMs(process.env.JWT_REFRESH_EXPIRY || '7d')
    };

    res.cookie('refreshToken', refreshToken, cookieOptions);

    res.status(200).json({
      success: true,
      accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Refresh Access Token (using Rotation)
// @route   POST /api/v1/auth/refresh
// @access  Public
export const refreshToken = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. Refresh token missing.'
      });
    }

    // Find and delete the old session (Refresh Token Rotation)
    const oldTokenHash = hashToken(token);
    const session = await Session.findOneAndDelete({ tokenHash: oldTokenHash });

    if (!session) {
      // Security warning: Token reuse detected!
      logger.warn(`Possible token theft attempt or expired session reuse for IP: ${req.ip}`);
      return res.status(401).json({
        success: false,
        message: 'Invalid session or token reuse detected. Please re-login.'
      });
    }

    // Verify refresh token signature
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    } catch (err) {
      logger.error(`Refresh token verification failed: ${err.message}`);
      return res.status(401).json({
        success: false,
        message: 'Refresh token expired or invalid.'
      });
    }

    // Fetch user
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User session invalid.'
      });
    }

    // Generate new Access and Refresh tokens (Rotation)
    const { accessToken, refreshToken: newRefreshToken } = await generateTokensAndSession(user, req);

    // Set new refresh token in cookie
    const cookieOptions = {
      ...getCookieOptions(),
      maxAge: getExpiryMs(process.env.JWT_REFRESH_EXPIRY || '7d')
    };

    res.cookie('refreshToken', newRefreshToken, cookieOptions);

    res.status(200).json({
      success: true,
      accessToken
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Logout user & invalidate session
// @route   POST /api/v1/auth/logout
// @access  Public (Requires cookie check)
export const logout = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken;

    if (token) {
      const tokenHash = hashToken(token);
      // Revoke session in database
      await Session.findOneAndDelete({ tokenHash });
    }

    // Clear client-side cookie
    res.clearCookie('refreshToken', getCookieOptions());

    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    next(error);
  }
};

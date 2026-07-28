import TokenService from '../services/TokenService.js';

export const bookToken = async (req, res, next) => {
  try {
    const queueId = req.params.id;
    const userId = req.user._id;
    const { customerName, customerPhone } = req.body;

    const token = await TokenService.bookToken(queueId, userId, customerName, customerPhone);
    
    res.status(201).json({
      success: true,
      data: token
    });
  } catch (error) {
    next(error);
  }
};

export const getTokensByQueueId = async (req, res, next) => {
  try {
    const tokens = await TokenService.getTokensByQueueId(req.params.id);
    res.status(200).json({
      success: true,
      data: tokens
    });
  } catch (error) {
    next(error);
  }
};

export const updateTokenStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const userId = req.user._id;
    const userRole = req.user.role;

    // Enforce business rules: Customers can only cancel their own tokens
    if (userRole === 'customer') {
      if (status !== 'CANCELLED') {
        return res.status(403).json({
          success: false,
          message: 'Customers are only authorized to cancel their own tokens.'
        });
      }

      const token = await TokenService.getTokenById(req.params.id);
      if (token.userId.toString() !== userId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to modify another customer\'s token.'
        });
      }
    } else if (userRole === 'staff' || userRole === 'manager' || userRole === 'admin') {
      // Staff, manager, and admin can execute all operations
      // Allowed transition to CANCELLED, CALLED, SERVING, MISSED, COMPLETED
    } else {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to execute this status transition.'
      });
    }

    const token = await TokenService.updateTokenStatus(req.params.id, status, userId);
    res.status(200).json({
      success: true,
      data: token
    });
  } catch (error) {
    next(error);
  }
};

export const getTokenById = async (req, res, next) => {
  try {
    const token = await TokenService.getTokenById(req.params.id);
    res.status(200).json({
      success: true,
      data: token
    });
  } catch (error) {
    next(error);
  }
};

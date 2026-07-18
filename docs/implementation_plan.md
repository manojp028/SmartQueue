# SmartQueue: Phase 1 Implementation Plan - Backend Foundation

This document outlines the detailed architectural design, database schemas, folder structure, security patterns, and testing strategy for the **SmartQueue Backend Foundation (Phase 1)**.

SmartQueue is a production-grade, real-time digital queue management system. Phase 1 focuses on establishing a rock-solid, secure, and scalable backend foundation utilizing Node.js, Express.js, MongoDB (Mongoose), and JSON Web Tokens (JWT) with Role-Based Access Control (RBAC).

---

## User Review Required

Before proceeding with the implementation, please review the following critical design decisions and trade-offs.

### 1. Refresh Token Storage Strategy: Single Token vs. Session Collection
> [!IMPORTANT]
> For production-grade security and scalability, we need to decide how to persist and validate Refresh Tokens.
* **Option A (Recommended): Dedicated `Session` Collection**
  * *How it works*: Instead of saving a single `refreshToken` string in the `User` document, we create a `Session` model referencing the `User`. Each session stores the refresh token hash, user agent, IP address, expiration date, and status (active/revoked).
  * *Pros*: Supports multi-device login (e.g., a manager logged into both a mobile app and desktop), enables audit logs, and allows users to "logout of all devices" or revoke a specific device.
  * *Cons*: Requires an extra query/join during token refresh.
* **Option B: Single String in `User` Model**
  * *How it works*: Storing a single `refreshToken` on the user schema.
  * *Pros*: Simple database lookups.
  * *Cons*: Limits users to a single active session (logging in on a second device invalidates the first), and lacks session audit metadata.

### 2. Testing Framework: Vitest vs. Jest
> [!TIP]
> Since we are using **ES Modules (`import`/`export`)**, setting up Jest requires complex Babel/compiler configuration or relying on experimental flags.
* **We propose using [Vitest](https://vitest.dev/)** along with [Supertest](https://github.com/ladjs/supertest) and [mongodb-memory-server](https://github.com/nodkz/mongodb-memory-server). Vitest works natively with ES Modules out-of-the-box, is extremely fast, and shares the same API signature as Jest (e.g., `describe`, `it`, `expect`).

---

## Open Questions

1. **Password Hashing Rounds**: Do you prefer the standard `10` or a higher cost factor like `12` for bcrypt? (Higher increases CPU time per login but improves brute-force resistance).
2. **MongoDB Connection URL**: For the local integration testing, should we configure a fallback to `mongodb://localhost:27017/smartqueue_test` or rely entirely on `mongodb-memory-server`? (We recommend `mongodb-memory-server` as it doesn't require the user to have a running MongoDB instance during tests).

---

## Proposed System Architecture (Phase 1)

### Request-Response Lifecycle
The diagram below shows how a secure, authenticated request travels through our layered architecture:

```mermaid
sequenceDiagram
    autonumber
    Client ->> Express Server: Request (with Cookie / Header)
    Express Server ->> Logger Middleware: Log Request Metadata
    Logger Middleware ->> Auth Middleware: Verify Access Token (JWT)
    alt Token Invalid / Expired
        Auth Middleware -->> Client: 401 Unauthorized
    else Token Valid
        Auth Middleware ->> RBAC Middleware: Check Role Permissions
        alt User Role Lacks Permission
            RBAC Middleware -->> Client: 403 Forbidden
        else Authorized
            RBAC Middleware ->> Controller: Forward Request
            Controller ->> Database / Service: Fetch / Update Data
            Database / Service -->> Controller: Return Data
            Controller -->> Client: 200 OK / 210 Created
        end
    end
    Note over Express Server, Client: Uncaught errors are caught by Global Error Handler (500 Internal Error)
```

---

## Folder Structure

We will implement a clean, **Layered/MVC Hybrid Architecture** separating route definitions, request processing, database access models, utility services, and custom middlewares.

```
/
├── .env.example
├── .gitignore
├── package.json
├── server.js
├── config/
│   ├── db.js             # MongoDB Connection Setup with Mongoose
│   └── logger.js         # Winston Logger setup for logs console & file
├── middleware/
│   ├── auth.js           # Authentication & RBAC Middlewares
│   └── errorHandler.js   # Centralized Global Error Handler
├── models/
│   ├── User.js           # User schema (Credentials, Roles, Sessions)
│   ├── Department.js     # Department schema
│   ├── Queue.js          # Queue schema overview (empty/stub for Phase 1)
│   └── QueueToken.js     # QueueToken schema overview (empty/stub for Phase 1)
├── controllers/
│   └── authController.js # Handles Register, Login, Refresh, Logout operations
├── routes/
│   └── authRoutes.js     # Route mappings for auth operations
└── tests/
    ├── setup.js          # Vitest global setup (Memory MongoDB initialization)
    └── auth.test.js      # Integration tests for Auth endpoints
```

---

## Database Design & Schemas

### 1. User Schema (`User.js`)
* **Role-Based Access Control**: Standardizes users into one of four roles: `customer`, `staff`, `manager`, or `admin`.
* **Index Strategy**:
  * `{ email: 1 }` (Unique, Lowercase) - Crucial for fast lookups during registration and login.
* **Fields**:
  ```javascript
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true }, // Hashed using bcrypt
    role: { type: String, enum: ['customer', 'staff', 'manager', 'admin'], default: 'customer' },
    isActive: { type: Boolean, default: true }
  }
  ```

### 2. Session Schema (`Session.js` - Highly Recommended for Refresh Tokens)
* **Index Strategy**:
  * `{ userId: 1 }` - Fast lookups for listing user sessions.
  * `{ tokenHash: 1 }` (Unique) - Fast retrieval when verifying/refreshing tokens.
  * `{ expiresAt: 1 }` (TTL index) - Automatic cleanup of expired sessions by MongoDB.
* **Fields**:
  ```javascript
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true, unique: true }, // SHA-256 hash of refresh token
    userAgent: { type: String },
    ipAddress: { type: String },
    expiresAt: { type: Date, required: true }
  }
  ```

### 3. Department Schema (`Department.js`)
* **Index Strategy**:
  * `{ code: 1 }` (Unique, Uppercase) - Unique identifier for fast matching.
* **Fields**:
  ```javascript
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true }, // E.g., 'OPD', 'LOAN'
    description: { type: String },
    isActive: { type: Boolean, default: true }
  }
  ```

### 4. Queue Schema Overview (`Queue.js` - Placeholder/Stubs for Phase 1)
* Represents a configured line under a department (e.g. "General OPD Queue").
* Fields will include `name`, `departmentId`, `status`, `prefix`, `lastSequenceNumber`, etc.

---

## Verification Plan

### Automated Tests
We will write full integration tests utilizing **Vitest**, **Supertest**, and **mongodb-memory-server**.

1. **Install Dev Dependencies**:
   ```bash
   npm install -D vitest supertest mongodb-memory-server
   ```
2. **Execute Tests Command**:
   ```bash
   npm run test
   ```

#### Test Scenarios to Verify:
* **Database Connection**: Confirms connection succeeds, handles errors gracefully.
* **User Registration**:
  * Register new user with valid data (default role `customer`).
  * Reject duplicate email registrations.
  * Reject registrations with invalid fields or missing data.
* **User Login**:
  * Authenticate user with correct credentials and return Access Token (JSON) and Refresh Token (HttpOnly Cookie).
  * Assert password hashing is working (i.e. database doesn't store plain text).
  * Deny authentication on wrong password/email.
* **JWT Access & RBAC**:
  * Allow access to protected routes with valid Access Token.
  * Block unauthorized requests (401 Unauthorized) when token is missing or malformed.
  * Block requests (403 Forbidden) if user role does not match required RBAC policy.
* **Token Refresh**:
  * Successfully issue a new Access Token using a valid Refresh Token cookie.
  * Prevent reuse of a revoked refresh token.
* **User Logout**:
  * Clear Refresh Token cookie and remove the active session from database.

### Manual Verification
* Execute test suite and verify output.
* Provide manual validation steps in the `walkthrough.md` using `curl` or `Postman` equivalents.

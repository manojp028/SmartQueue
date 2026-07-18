# SmartQueue: Phase 1 Interview Preparation Notes

These preparation notes are curated to help you explain and defend the architectural, security, and database design choices of the SmartQueue **Backend Foundation (Phase 1)** during technical interviews.

---

## 1. Authentication Security: LocalStorage vs. HttpOnly Cookie

### The Interview Question
> *"Why did you store the access token in memory/state and the refresh token in an HttpOnly cookie instead of storing both in LocalStorage?"*

### The Defense
* **LocalStorage Vulnerability (XSS)**: LocalStorage is accessible by any JavaScript running on the same origin. If the application suffers from a Cross-Site Scripting (XSS) vulnerability, an attacker can execute `localStorage.getItem('token')` to steal the token.
* **HttpOnly Mitigation**: Setting the `httpOnly: true` flag on the `refreshToken` cookie instructs the browser that JavaScript *cannot* read this cookie. Even under XSS, the attacker cannot read or extract the refresh token.
* **Access Token Strategy**: The `accessToken` is short-lived (15 minutes) and is held strictly in-memory (application state) on the client, passed via the `Authorization: Bearer <token>` header. Since it is not written to disk, it is highly protected.
* **CSRF Mitigation**: Cookies are vulnerable to Cross-Site Request Forgery (CSRF). To mitigate this, we add the `sameSite: 'strict'` (or `'lax'`) attribute, instructing the browser to only append the cookie on first-party requests. We also set `secure: true` in production so it is only transmitted over HTTPS.

---

## 2. Refresh Token Rotation (RTR) & Reuse Detection

### The Interview Question
> *"How does your Refresh Token Rotation work, and how does it detect token theft?"*

### The Defense
* **What is RTR?** Instead of using a single static refresh token, every time a client requests a new access token using their refresh token, the server revokes the old refresh token and issues a brand-new one.
* **Reuse Detection Mechanism**:
  1. When a refresh token is issued, its hash is recorded in a `Session` collection in MongoDB.
  2. When the client refreshes, the server finds the session with the matching hash, deletes it (revokes it), and creates a new session document with the hash of the new refresh token.
  3. If an attacker intercepts a refresh token and attempts to reuse it *after* the legitimate client has already rotated it, the lookup for the old hash fails because it was already deleted.
  4. This immediately signals a **token reuse event** (a possible replay attack).
  5. The server responds with `401 Unauthorized` and logs an alert containing the IP address and client metadata for audit tracking.

---

## 3. Stateful vs. Stateless Authentication Compromise

### The Interview Question
> *"JWTs are supposed to be stateless. By storing sessions in a database, didn't you turn JWTs into stateful sessions? Why not just use traditional session cookies?"*

### The Defense
* **The Hybrid Compromise**: A purely stateless JWT cannot be revoked before its expiration. If a user logs out, they would still have access until the token expires.
* **How SmartQueue Solves This**:
  * **Access Tokens** remain **fully stateless** and short-lived (15 minutes). The database is *never* queried to verify the access token on standard routes, maintaining maximum performance.
  * **Refresh Tokens** are **stateful** and long-lived (7 days). The database is only queried once every 15 minutes (when the access token expires and needs a refresh).
  * This hybrid approach gives us the best of both worlds: high performance on standard transactions (stateless authorization) and complete control over session revocation, multi-device management, and security audits (stateful refresh).

---

## 4. Database Optimizations: TTL & Compound Indexes

### The Interview Question
> *"How do you prevent the `sessions` collection from growing infinitely and slowing down queries?"*

### The Defense
* **Mongoose TTL Index**: We added a TTL (Time-To-Live) index to the `expiresAt` field in the `Session` model:
  ```javascript
  expiresAt: { type: Date, required: true, expires: 0 }
  ```
  MongoDB runs a background thread every 60 seconds that evaluates these indexes and automatically purges documents where the `expiresAt` timestamp is less than or equal to the current time. This prevents database bloat automatically.
* **Compound Indexing**: We defined a compound index on the `Session` model:
  ```javascript
  sessionSchema.index({ userId: 1, createdAt: -1 });
  ```
  This optimizes queries listing a user's active sessions ordered by creation date (useful for device management dashboards or security activity logs).

---

## 5. Security & Collision Bugs in Fast-Running Environments

### The Interview Question
> *"What is a common pitfall when implementing database-backed session validation in integration tests, and how do you resolve it?"*

### The Defense
* **The Pitfall (Signature Collision)**: In test suites, operations like `Register` and `Login` run within milliseconds. Because standard JWT `iat` (Issued At) timestamps only have 1-second precision, the payload for the refresh token remains exactly identical when requests are executed in the same second. If the secret is identical, the generated JWT signatures and hashes will be duplicate. Under unique index constraints on token hashes, this causes database write failures.
* **The Resolution**: We append the standard **`jti` (JWT ID)** claim containing a cryptographically secure random string (`crypto.randomBytes(16).toString('hex')`) to the refresh token payload. This guarantees token uniqueness, resolving database constraint issues and preventing token replay vectors.

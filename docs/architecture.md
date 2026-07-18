# SmartQueue: System Architecture & Design Manual (Phase 1 & 2)

This document provides a comprehensive technical overview of the SmartQueue system architecture, including design patterns, directory structures, data schemas, API contracts, sequence flows, and scalability considerations.

---

## 1. System Folder Structure

The project is built using a **Clean Layered Architecture** coupled with the **Repository Pattern** to separate routing, validation, business orchestration, and data access layer concerns.

```
smartqueue-backend/
├── .env                  # Configuration variables
├── .env.example          # Template for configurations
├── .gitignore            # Version control filters
├── package.json          # Dependency registrations
├── server.js             # Express app bootstrap & route registration
├── vitest.config.js      # Testing configuration
├── config/
│   ├── db.js             # Mongoose connection pool & lifecycle signals
│   └── logger.js         # Winston logger configuration
├── middleware/
│   ├── auth.js           # JWT authentication & RBAC guards
│   ├── errorHandler.js   # Global error parsing & mapping middleware
│   └── validation.js     # Reusable express-validator result handler
├── utils/
│   └── errors.js         # Custom domain-level error classes
├── validators/
│   ├── queueValidator.js # Validation rules for Queues
│   └── tokenValidator.js # Validation rules for Tokens
├── models/
│   ├── User.js           # User profiles schema
│   ├── Session.js        # Active refresh tokens tracking schema
│   ├── Department.js     # Organization business divisions
│   ├── Queue.js          # Queue configuration schema (Phase 2)
│   └── Token.js          # Queue Token allocation schema (Phase 2)
├── repositories/
│   ├── QueueRepository.js# Encapsulation of Queue-related database operations
│   └── TokenRepository.js# Encapsulation of Token-related database operations
├── services/
│   ├── QueueService.js   # Logical validation & orchestrations for Queues
│   └── TokenService.js   # Logic for booking tokens & wait-time recalculations
├── controllers/
│   ├── queueController.js# Express controllers for Queues
│   └── tokenController.js# Express controllers for Tokens
├── routes/
│   ├── authRoutes.js     # Routing maps for auth operations
│   ├── queueRoutes.js    # Routing maps for queues
│   └── tokenRoutes.js    # Routing maps for tokens
└── tests/
    ├── setup.js          # Memory MongoDB database setup
    ├── auth.test.js      # Authentication tests (Phase 1)
    └── queue.test.js     # Queue & Token operations tests (Phase 2)
```

---

## 2. Clean Architecture Pattern Rationale

SmartQueue enforces clear boundaries between layers to satisfy the **Single Responsibility Principle (SRP)** and **Dependency Inversion Principle (DIP)**:

```
┌────────────────────────────────────────────────────────┐
│                       TRANSPORT                        │
│            Express Router / http requests              │
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                      CONTROLLERS                       │
│        Parse payloads, verify RBAC, map responses      │
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                     SERVICE LAYER                      │
│        Orchestrates business logic & transactions       │
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                    REPOSITORY LAYER                    │
│      Encapsulates Mongoose/MongoDB data access query    │
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                    PERSISTENCE (DB)                    │
│                        MongoDB                         │
└────────────────────────────────────────────────────────┘
```

* **Why Service Layer?** The controller only maps inputs to logic. Core business rules (e.g. "Do not book a token if queue capacity is exceeded") belong in the service layer, keeping endpoints protocol-agnostic.
* **Why Repository Layer?** Repositories isolate Mongoose queries from the services. If the database engine changes (e.g. switching from MongoDB to PostgreSQL/Prisma) or caching layers are integrated, only the Repository files are modified.

---

## 3. Database Schema Design (Phase 2 Models)

```mermaid
erDiagram
    User ||--o{ Session : has
    User ||--o{ Queue : creates
    Queue ||--o{ Token : contains
    User ||--o{ Token : books

    User {
        ObjectId id PK
        string name
        string email UK
        string password
        string role "customer | staff | manager | admin"
        boolean isActive
    }

    Session {
        ObjectId id PK
        ObjectId userId FK
        string tokenHash UK
        string userAgent
        string ipAddress
        date expiresAt
    }

    Queue {
        ObjectId id PK
        ObjectId businessId
        string queueName
        string description
        string serviceType
        number maximumCapacity
        number averageServiceTime
        string currentServingNumber
        number currentWaitingCount
        number lastSequenceNumber
        string queueStatus "OPEN | PAUSED | CLOSED"
        string openingTime
        string closingTime
        ObjectId createdBy FK
    }

    Token {
        ObjectId id PK
        ObjectId queueId FK
        ObjectId userId FK
        string customerName
        string customerPhone
        string tokenNumber
        number sequenceNumber
        number estimatedWaitTime
        string status "WAITING | CALLED | SERVING | COMPLETED | MISSED | CANCELLED"
        date bookedAt
        date calledAt
        date servedAt
        date completedAt
    }
```

---

## 4. Logical Sequence Flows

### 1. Token Booking Request Sequence (Concurrency Protected)

This flow outlines the atomic counter progression that prevents ticket number duplicates under heavy load.

```mermaid
sequenceDiagram
    autonumber
    Client ->> Express Router: POST /api/v1/queues/:id/tokens
    Express Router ->> Auth Middleware: Authenticate JWT
    Auth Middleware -->> Express Router: User authenticated
    Express Router ->> Validator: Validate payload (Phone/Name)
    Validator -->> Express Router: Validation passed
    Express Router ->> Token Controller: Dispatch bookToken()
    Token Controller ->> Token Service: bookToken(queueId, userId, details)
    Token Service ->> DB Session: Start Session & Transaction
    Token Service ->> Queue Repository: findById(queueId)
    Queue Repository -->> Token Service: Queue Document
    Note over Token Service: Check Queue Status (OPEN) & Capacity
    Token Service ->> Token Repository: findActiveTokensForUser(queueId, userId)
    Token Repository -->> Token Service: Active Tokens count
    Note over Token Service: Ensure no active double-bookings
    Token Service ->> Queue Repository: incrementSequenceAndWaiting(queueId)
    Note over Queue Repository: Atomically increments counters ($inc)
    Queue Repository -->> Token Service: Updated Queue Document
    Note over Token Service: Formats Token Number & calculates waitTime
    Token Service ->> Token Repository: create(tokenDocument)
    Token Repository -->> Token Service: Saved Token Document
    Token Service ->> DB Session: Commit Transaction & Close Session
    Token Service -->> Token Controller: Success Token Details
    Token Controller -->> Client: 201 Created (Token details, waitTime)
```

### 2. Token Status Transition & Wait Time Recalculation

This flow details the transition logic and the bulk wait time recalculation that executes when a token leaves the waiting line.

```mermaid
sequenceDiagram
    autonumber
    Staff Client ->> Express Router: PATCH /api/v1/tokens/:id/status
    Express Router ->> Auth Middleware: Authenticate (Require Staff/Admin)
    Auth Middleware -->> Express Router: Staff user authenticated
    Express Router ->> Token Controller: Dispatch updateTokenStatus()
    Token Controller ->> Token Service: updateTokenStatus(tokenId, newStatus)
    Token Service ->> DB Session: Start Transaction
    Token Service ->> Token Repository: findById(tokenId)
    Token Repository -->> Token Service: Token Document
    Note over Token Service: Validate transition (e.g. WAITING -> CALLED)
    Token Service ->> Token Repository: update(tokenId, updateData)
    
    alt Transition is CALLED
        Token Service ->> Queue Repository: update(queueId, { currentServingNumber })
    else Transition is SERVING, MISSED, or CANCELLED
        Token Service ->> Queue Repository: updateWaitingCount(queueId, -1)
        Token Service ->> Token Repository: findWaitingTokensForQueue(queueId)
        Token Repository -->> Token Service: Array of remaining WAITING tokens
        Note over Token Service: Calculate position * averageServiceTime for all
        Token Service ->> Token Repository: bulkUpdateWaitTimes(bulkWriteOps)
    end
    
    Token Service ->> DB Session: Commit Transaction
    Token Service -->> Token Controller: Updated Token Document
    Token Controller -->> Client: 200 OK
```

---

## 5. Wait Time Calculation Formula

The estimated wait time for any token is calculated dynamically using:

$$\text{Estimated Wait Time} = \text{position} \times \text{averageServiceTime}$$

* **At Booking**: The new token is appended to the end of the waitlist. Its position is $\text{currentWaitingCount} - 1$ (excluding itself).
* **At Completion/Cancellation/Miss**: The token leaves the waitlist, decreasing the wait count. We fetch the remaining tokens sorted by sequence number and update their wait times sequentially:
  * Index `0` (next in line) gets $0 \times \text{averageServiceTime} = 0 \text{ mins}$.
  * Index `1` gets $1 \times \text{averageServiceTime} = 10 \text{ mins}$ (assuming 10-minute service average).
  * Index `N` gets $N \times \text{averageServiceTime} \text{ mins}$.

---

## 6. API Documentation

### Queues Endpoint

#### 1. Create Queue
* **Route**: `POST /api/v1/queues`
* **Access**: Private (Admin Only)
* **Payload**:
  ```json
  {
    "businessId": "65f2a1b2c3d4e5f6a7b8c9d0",
    "queueName": "General Medicine Clinic",
    "description": "Ground floor consulting desk",
    "serviceType": "Medicine",
    "maximumCapacity": 30,
    "averageServiceTime": 15,
    "openingTime": "08:30",
    "closingTime": "17:30"
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "success": true,
    "data": {
      "_id": "65f2a1b2c3d4e5f6a7b8c9e1",
      "businessId": "65f2a1b2c3d4e5f6a7b8c9d0",
      "queueName": "General Medicine Clinic",
      "queueStatus": "CLOSED",
      "currentWaitingCount": 0,
      "lastSequenceNumber": 0,
      "openingTime": "08:30",
      "closingTime": "17:30",
      "createdBy": "65f2a1b2c3d4e5f6a7b8c9a1"
    }
  }
  ```

#### 2. Update Queue Status / Details
* **Route**: `PATCH /api/v1/queues/:id`
* **Access**: Private (Admin Only)
* **Payload**:
  ```json
  {
    "queueStatus": "OPEN"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "_id": "65f2a1b2c3d4e5f6a7b8c9e1",
      "queueStatus": "OPEN"
    }
  }
  ```

---

### Tokens Endpoint

#### 1. Book Token
* **Route**: `POST /api/v1/queues/:id/tokens`
* **Access**: Private (Customer, Admin)
* **Payload**:
  ```json
  {
    "customerName": "Alice Johnson",
    "customerPhone": "+19876543210"
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "success": true,
    "data": {
      "_id": "65f2a1b2c3d4e5f6a7b8c9f2",
      "queueId": "65f2a1b2c3d4e5f6a7b8c9e1",
      "userId": "65f2a1b2c3d4e5f6a7b8c9b2",
      "customerName": "Alice Johnson",
      "customerPhone": "+19876543210",
      "tokenNumber": "Q001",
      "sequenceNumber": 1,
      "estimatedWaitTime": 0,
      "status": "WAITING"
    }
  }
  ```

#### 2. Update Token Status
* **Route**: `PATCH /api/v1/tokens/:id/status`
* **Access**: Private (Staff / Admin for general transitions; Customer for cancelling own token)
* **Payload**:
  ```json
  {
    "status": "CALLED"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "_id": "65f2a1b2c3d4e5f6a7b8c9f2",
      "status": "CALLED",
      "calledAt": "2026-07-18T04:45:00.000Z"
    }
  }
  ```

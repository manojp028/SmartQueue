# SmartQueue: System Architecture & Design Manual (Phase 1, 2 & 3)

This document provides a comprehensive technical overview of the SmartQueue system architecture, including clean architecture structures, data models, API endpoints, WebSocket connection lifecycles, real-time message routing grids, sequence flows, and scalability considerations.

---

## 1. System Folder Structure

The project is built using a **Clean Layered Architecture** coupled with the **Repository Pattern** and an **Event-Driven Real-Time Transport Layer**:

```
smartqueue-backend/
├── .env                  # Configuration variables
├── .env.example          # Template for configurations
├── .gitignore            # Version control filters
├── package.json          # Dependency registrations
├── server.js             # Express app & native HTTP server bootstrap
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
│   ├── Token.js          # Queue Token allocation schema (Phase 2)
│   ├── Notification.js   # Persistent user notifications schema (Phase 3)
│   ├── QueueSession.js   # Active staff counter sessions tracking schema (Phase 3)
│   └── QueueEvent.js     # Immutable event ledger logging schema (Phase 3)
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
├── socket/
│   ├── index.js          # Socket.IO server bootstrap & configuration
│   ├── middleware/
│   │   └── socketAuth.js # Handshake authorization (JWT) middleware
│   ├── handlers/
│   │   ├── connectionHandler.js # Manages connection/disconnect lifecycles
│   │   └── queueHandler.js      # Handles room subscriptions (join/leave)
│   └── services/
│       └── socketService.js # Decoupled real-time event publisher service
├── client-stub/          # Skeletons for frontend React integration (Phase 4 setup)
│   ├── SocketContext.js  # React context for Socket connection
│   └── SocketProvider.jsx# React provider with connection & error handling
└── tests/
    ├── setup.js          # Memory MongoDB database setup (Replica Set)
    ├── auth.test.js      # Authentication tests (Phase 1)
    ├── queue.test.js     # Queue & Token operations tests (Phase 2)
    └── socket.test.js    # Socket.IO integration tests (Phase 3)
```

---

## 2. Clean Architecture Pattern Rationale

SmartQueue enforces clear boundaries between layers to satisfy the **Single Responsibility Principle (SRP)** and **Dependency Inversion Principle (DIP)**:

```
┌────────────────────────────────────────────────────────┐
│                       TRANSPORT                        │
│          HTTP endpoints & Socket.IO Event Grid         │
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

* **Decoupled Publisher Pattern (`SocketService`)**: To prevent circular dependencies, controllers and services do not import the `io` instance. They trigger real-time updates via [socketService.js](file:///c:/Users/manoj/Downloads/smartQue1/socket/services/socketService.js) which acts as a clean boundary. If the socket driver shifts (e.g. raw WebSockets or MQTT), only `socketService.js` is modified.

---

## 3. Database Schema Design (All Models)

```mermaid
erDiagram
    User ||--o{ Session : has
    User ||--o{ Queue : creates
    Queue ||--o{ Token : contains
    User ||--o{ Token : books
    User ||--o{ Notification : receives
    User ||--o{ QueueSession : logs
    Queue ||--o{ QueueSession : has
    Queue ||--o{ QueueEvent : tracks
    Token ||--o{ QueueEvent : references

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

    Notification {
        ObjectId id PK
        ObjectId userId FK
        string title
        string message
        string type "TOKEN_CALLED | TOKEN_MISSED | QUEUE_PAUSED | QUEUE_RESUMED | SYSTEM_ALERT"
        boolean isRead
    }

    QueueSession {
        ObjectId id PK
        ObjectId queueId FK
        ObjectId staffId FK
        string socketId UK
        string status "ACTIVE | INACTIVE"
        date connectedAt
    }

    QueueEvent {
        ObjectId id PK
        ObjectId queueId FK
        ObjectId tokenId FK
        string eventType "BOOKED | CALLED | SERVING | COMPLETED | MISSED | CANCELLED | PAUSED | RESUMED"
        Map payload
        ObjectId triggeredBy FK
    }
```

---

## 4. Connection Lifecycle & Event Routing

### 1. Connection & Handshake Authorization
* Clients establish connection passing their JWT in `auth.token`.
* The [socketAuth.js](file:///c:/Users/manoj/Downloads/smartQue1/socket/middleware/socketAuth.js) middleware validates the token, retrieves the user from the database, and attaches it (`socket.user`).
* If successful, the user joins their private room: `user:${userId}`.

### 2. Room Subscriptions
* Clients emit `joinQueue` with a `{ queueId }` payload to subscribe to live updates.
* Sockets are grouped in room `queue:${queueId}`.
* If a staff member joins, an active `QueueSession` log is created in the database.
* Sockets are removed from rooms on `leaveQueue` or on socket disconnection, dropping the database `QueueSession` automatically.

---

## 5. Sequence Flows

### 1. Token Booking Event Broadcast Sequence

```mermaid
sequenceDiagram
    autonumber
    Client ->> Express: POST /api/v1/queues/:id/tokens
    Note over Express: Auth & validations checks pass
    Express ->> TokenService: bookToken(queueId, customerDetails)
    TokenService ->> Mongoose Transaction: Execute atomic Booking
    Mongoose Transaction -->> TokenService: Return Token (e.g. Q005)
    TokenService ->> SocketService: toRoom("queue:XYZ", "queueUpdated", metrics)
    TokenService ->> SocketService: logQueueEvent(queueId, tokenId, "BOOKED")
    SocketService -->> Socket Server: Emit queueUpdated to room queue:XYZ
    Socket Server -->> Connected Clients: Socket event queueUpdated received
    TokenService -->> Express: Return 201 Response
    Express -->> Client: Return JSON payload
```

### 2. Client Status Recall & Direct Notification Flow

```mermaid
sequenceDiagram
    autonumber
    Staff ->> Express: PATCH /api/v1/tokens/:tokenId/status (CALLED)
    Express ->> TokenService: updateTokenStatus(tokenId, "CALLED")
    TokenService ->> Mongoose Transaction: Update status, set calledAt
    Mongoose Transaction -->> TokenService: Return updated token
    TokenService ->> SocketService: sendNotification(userId, { type: "TOKEN_CALLED" })
    Note over SocketService: Persists Notification document in MongoDB
    SocketService ->> Socket Server: Emit to private room user:userId
    Socket Server -->> Target Client: Push alert (vibrates device / updates UI)
    TokenService ->> SocketService: logQueueEvent(queueId, tokenId, "CALLED")
    TokenService ->> SocketService: toRoom("queue:XYZ", "queueUpdated", metrics)
    SocketService -->> Socket Server: Emit metrics to room queue:XYZ
    Socket Server -->> Connected Clients: Update monitor screens (Current serving changes)
    TokenService -->> Express: Return 200 OK
```

---

## 6. Horizontal Scaling Adapter Architecture

To scale SmartQueue horizontally (multiple instances behind a Load Balancer), the in-memory event registry is replaced with a **Redis Adapter**:

```
                  ┌──────────────┐
                  │ Load Balancer│ (NGINX / AWS ALB)
                  └──────┬───────┘
            ┌────────────┼────────────┐
            ▼            ▼            ▼
     ┌────────────┐┌────────────┐┌────────────┐
     │ Node Srv 1 ││ Node Srv 2 ││ Node Srv 3 │
     └─────┬──────┘└─────┬──────┘└─────┬──────┘
           │             │             │
           └─────────────┼─────────────┘
                         ▼
             ┌───────────────────────┐
             │ Redis Pub/Sub Adapter │
             └───────────────────────┘
```

* **Redis Adapter**: When a server triggers `io.to('queue:XYZ').emit()`, the Redis Pub/Sub adapter replicates the packet across all instances. Every node broadcasts the packet to its local active connections.
* **Sticky Sessions**: During initial fallback long polling, sticky sessions route traffic from the same Session ID (`sid`) to the same server node. If clients skip long polling (`transports: ['websocket']`), sticky sessions are not required.

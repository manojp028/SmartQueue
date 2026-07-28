# SmartQueue: Phase 4 Frontend Architecture Guide

This document details the frontend architecture, state management patterns, API integration details, and Socket.IO real-time binding mechanisms built for **SmartQueue Phase 4 (React Client Integration)**.

---

## 1. Core Architecture Overview

SmartQueue's React frontend utilizes a **Layered Context & Service Pattern** coupled with an event-driven **Socket.IO Transport Grid**:

```
┌────────────────────────────────────────────────────────┐
│                   REACT PAGES / UI                     │
│  CustomerPortal, StaffDashboard, Admin, PublicDisplay  │
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                     CONTEXT LAYER                      │
│        AuthContext   │   SocketContext   │ QueueContext│
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                   SERVICE API LAYER                    │
│        authService   │   queueService   │ tokenService │
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                    AXIOS INTERCEPTOR                   │
│      Attaches Access Token & Handles Silent Refresh    │
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                   REST BACKEND (v1)                    │
│                 http://localhost:5000                  │
└────────────────────────────────────────────────────────┘
```

---

## 2. Security & Token Lifecycle

- **Access Token (In-Memory)**: Maintained in JavaScript variable scope inside `axiosInstance.js`. It is attached as an `Authorization: Bearer <token>` header to all outgoing requests.
- **Refresh Token (HttpOnly Cookie)**: Managed by the browser. Never accessible to JavaScript, protecting against XSS attacks.
- **Silent Refresh Interceptor**: When an HTTP request returns a `401 Unauthorized` status, the response interceptor automatically pauses pending requests, calls `/api/v1/auth/refresh`, updates the Access Token, and retries the queued requests seamlessly.

---

## 3. Real-Time Socket.IO Synchronization

- **Handshake Authentication**: The socket connection passes `Authorization: Bearer <token>` during the initial HTTP handshake.
- **Room Segmentation**: Components join rooms (`queue:queueId` and `user:userId`) on mount and emit explicit `leaveQueue` on unmount.
- **Event Grid**:
  - `queueUpdated`: Re-fetches active queue list and tokens.
  - `tokenStatusChanged`: Updates token badge status (`WAITING -> CALLED -> SERVING -> COMPLETED`).
  - `notification`: Displays a floating toast notification and triggers Web Speech API voice announcements on the Public Display.

---

## 4. Frontend Component Breakdown

1. **Authentication (`LoginPage.jsx`, `RegisterPage.jsx`)**: Supports role registration (`customer`, `staff`, `manager`, `admin`).
2. **Customer Portal (`CustomerPortal.jsx`)**: Ticket booking, live position counter, estimated wait time ticker, cancellation option.
3. **Staff Dashboard (`StaffDashboard.jsx`)**: Active queue control, "Call Next Ticket", status transition controls (Start Service, Complete, Skip), Pause/Resume queue.
4. **Admin Dashboard (`AdminDashboard.jsx`)**: Queue CRUD modal, service duration, daily capacity limits, operating hours configuration.
5. **Live Display Board (`LiveDisplayPage.jsx`)**: Full-screen TV display board for public waiting rooms with Web Speech API audio announcements.

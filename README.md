# SmartQueue: Production-Grade Digital Queue Management System

SmartQueue is a production-grade, real-time digital queue management platform built with Node.js, Express, MongoDB (Mongoose), Socket.IO, and React (Vite).

---

## 🚀 Completed Phases Summary

- ✅ **Phase 1**: Backend Foundation, JWT Auth, RBAC & Refresh Token rotation *(11/11 tests passing)*
- ✅ **Phase 2**: Queue Engine, Atomic Token Generation (`Q001`), Mongoose Transactions & Wait Time Calculations *(9/9 tests passing)*
- ✅ **Phase 3**: Socket.IO WebSockets, Handshake JWT Authentication, Room Broadcasting & Queue Events *(6/6 tests passing)*
- ✅ **Phase 4**: React Frontend Application (Customer Portal, Staff Dashboard, Admin Dashboard, Public TV Display, Socket & Auth Contexts) *(Vite production build verified)*
- ✅ **Phase 5**: Advanced Analytics & Reporting (MongoDB Aggregation Pipelines, Peak Hour Detection, Staff Efficiency Scores, CSV Report Exports, React Analytics Portal) *(31/31 tests passing)*

---

## 🛠️ Architecture Overview

```
smartqueue/
├── server.js             # Express & Socket.IO HTTP server entry
├── config/               # Database & Logger setups
├── controllers/          # authController, queueController, tokenController, analyticsController
├── middleware/           # Auth, RBAC, Validation & Global Error Handler
├── models/               # User, Queue, Token, Notification, QueueSession, QueueEvent
├── repositories/         # QueueRepository, TokenRepository
├── routes/               # authRoutes, queueRoutes, tokenRoutes, analyticsRoutes
├── services/             # QueueService, TokenService, AnalyticsService
├── socket/               # Socket.IO handlers, authentication & SocketService publisher
├── utils/                # errors, exportUtils
├── tests/                # Vitest integration test suites (31/31 passing)
├── docs/                 # Phase architectural manuals & active recall quiz
└── client/               # React 18 (Vite) Frontend Application
    ├── src/
    │   ├── api/          # Axios instance with silent refresh interceptors
    │   ├── components/   # Common UI primitives, Navbar, Layouts, Protection Guards
    │   ├── contexts/     # AuthContext, SocketContext, QueueContext
    │   ├── hooks/        # useAuth, useSocket, useQueue
    │   ├── pages/        # LoginPage, RegisterPage, CustomerPortal, StaffDashboard, AdminDashboard, LiveDisplayPage, AnalyticsDashboard
    │   └── services/     # REST API integration services
    ├── index.html
    ├── vite.config.js
    └── package.json
```

---

## 🚦 Quick Start Guide

### 1. Start Backend Server
```bash
npm install
npm run dev
# Backend running on http://localhost:5000
```

### 2. Run Backend Vitest Suite
```bash
npm test
# 31/31 tests passing across 4 test suites
```

### 3. Start Frontend Client
```bash
cd client
npm install
npm run dev
# React App running on http://localhost:3000
```

### 4. Build Frontend for Production
```bash
cd client
npm run build
```

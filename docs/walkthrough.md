# SmartQueue: Phase 4 Walkthrough

This document outlines the frontend implementation details and verification results for **Phase 4: Frontend Application (React Client Integration)**.

---

## 1. Newly Created Files & Architecture

We built a modern React 18 client inside `client/` using Vite, React Router v6, Axios, Socket.IO Client, and Lucide React icons.

### **API Layer & Services**
- [client/src/api/axiosInstance.js](file:///c:/Users/manoj/Downloads/smartQue1/client/src/api/axiosInstance.js): Custom Axios instance featuring a 401 response interceptor for silent JWT refresh rotation.
- [client/src/services/authService.js](file:///c:/Users/manoj/Downloads/smartQue1/client/src/services/authService.js): REST integration for register, login, refresh token, logout, and `/me`.
- [client/src/services/queueService.js](file:///c:/Users/manoj/Downloads/smartQue1/client/src/services/queueService.js): REST integration for queue CRUD, queue tokens listing, and ticket booking.
- [client/src/services/tokenService.js](file:///c:/Users/manoj/Downloads/smartQue1/client/src/services/tokenService.js): REST integration for token status updates (`CALLED`, `SERVING`, `COMPLETED`, `MISSED`, `CANCELLED`).

### **State Management & Context Providers**
- [client/src/contexts/AuthContext.jsx](file:///c:/Users/manoj/Downloads/smartQue1/client/src/contexts/AuthContext.jsx): Manages user session, login, registration, logout, and automatic session restoration.
- [client/src/contexts/SocketContext.jsx](file:///c:/Users/manoj/Downloads/smartQue1/client/src/contexts/SocketContext.jsx): Manages Socket.IO connection lifecycle, room subscriptions (`joinQueue`, `leaveQueue`), and real-time alerts.
- [client/src/contexts/QueueContext.jsx](file:///c:/Users/manoj/Downloads/smartQue1/client/src/contexts/QueueContext.jsx): Manages queue selection, ticket booking, real-time status synchronization, and wait time updates.

### **Portals & Views**
- [client/src/pages/auth/LoginPage.jsx](file:///c:/Users/manoj/Downloads/smartQue1/client/src/pages/auth/LoginPage.jsx): User sign-in view.
- [client/src/pages/auth/RegisterPage.jsx](file:///c:/Users/manoj/Downloads/smartQue1/client/src/pages/auth/RegisterPage.jsx): Registration view supporting `customer`, `staff`, `manager`, and `admin` roles.
- [client/src/pages/customer/CustomerPortal.jsx](file:///c:/Users/manoj/Downloads/smartQue1/client/src/pages/customer/CustomerPortal.jsx): Ticket booking, live position counter, estimated wait time ticker, cancellation controls.
- [client/src/pages/staff/StaffDashboard.jsx](file:///c:/Users/manoj/Downloads/smartQue1/client/src/pages/staff/StaffDashboard.jsx): Counter operations workspace with "Call Next Ticket", Start Service, Complete, Skip, and Pause/Resume controls.
- [client/src/pages/admin/AdminDashboard.jsx](file:///c:/Users/manoj/Downloads/smartQue1/client/src/pages/admin/AdminDashboard.jsx): Queue configuration workspace, analytics cards, operating hours, capacity rules, and creation modal.
- [client/src/pages/display/LiveDisplayPage.jsx](file:///c:/Users/manoj/Downloads/smartQue1/client/src/pages/display/LiveDisplayPage.jsx): Full-screen TV display board for public waiting rooms with Web Speech API audio announcements.

---

## 2. Verification & Build Results

### Automated Production Bundle Build
- **Command**: `npm run build` in `client/`
- **Output**:
  ```text
  vite v5.4.21 building for production...
  ✓ 1596 modules transformed.
  dist/index.html                   0.81 kB │ gzip:  0.46 kB
  dist/assets/index-DDwRKkRf.css    4.73 kB │ gzip:  1.64 kB
  dist/assets/index-k9Em0Pgc.js   313.25 kB │ gzip: 96.74 kB
  ✓ built in 5.87s
  ```
- **Result**: **Clean compilation with 0 errors**.

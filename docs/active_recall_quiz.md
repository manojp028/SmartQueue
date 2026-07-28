# SmartQueue: Phase 4 Active Recall Quiz

Test your understanding of the engineering concepts implemented in Phase 4 (React Frontend Client Integration).

---

### Question 1: Access Token Security Strategy
**Q**: Why is storing JWT Access Tokens in memory (React State / JavaScript scope) safer than storing them in `localStorage` or `sessionStorage`?
<details>
<summary>Click to view Answer</summary>

**Answer**: `localStorage` is accessible by any JavaScript running on the page (including third-party scripts or malicious code injected via XSS attacks). Storing tokens in memory ensures malicious scripts cannot extract the token. Paired with a Refresh Token stored in an `HttpOnly` cookie, XSS threats cannot compromise the long-lived refresh token.
</details>

---

### Question 2: Axios Interceptor Race Conditions
**Q**: How does the Axios response interceptor prevent sending multiple simultaneous `/auth/refresh` requests when several API calls fail with `401 Unauthorized` at the same time?
<details>
<summary>Click to view Answer</summary>

**Answer**: It uses an `isRefreshing` boolean flag alongside a subscriber array (`failedQueue`). When the first 401 occurs, `isRefreshing` is set to `true`. Concurrent 401 failures return a Promise that pushes its resolve/reject callback into `failedQueue`. Once the single refresh request resolves, `failedQueue` is processed and resolved with the new access token.
</details>

---

### Question 3: Socket.IO Memory Leak Prevention
**Q**: Why is it critical to return a cleanup function in `useEffect` when joining Socket.IO rooms in React components?
<details>
<summary>Click to view Answer</summary>

**Answer**: If a component joins a room (e.g. `socket.emit('joinQueue')` or `socket.on('queueUpdated')`) without removing the listener or emitting `leaveQueue` when unmounting, the socket server will continue attempting to send messages to unmounted components. In addition, re-mounting the component will attach duplicate event handlers, leading to duplicate state updates and severe memory leaks.
</details>

---

### Question 4: Web Speech API Audio Chimes
**Q**: How does the Public Live Display page notify waiting hall customers when their ticket is called without requiring external MP3 sound files?
<details>
<summary>Click to view Answer</summary>

**Answer**: It uses the browser's native **Web Speech API** (`window.speechSynthesis`). When a `tokenStatusChanged` event with status `CALLED` is received via Socket.IO, the display creates a `SpeechSynthesisUtterance("Ticket number Q001, please proceed to counter now")` and speaks it aloud through the device audio output.
</details>

---

### Question 5: Role-Based Access Control (RBAC) in React Router
**Q**: How does `RoleGuard` prevent unauthorized users from viewing admin or staff dashboard pages?
<details>
<summary>Click to view Answer</summary>

**Answer**: `RoleGuard` reads the authenticated user's `role` property from `AuthContext`. It compares `user.role` against an array of allowed roles (`allowedRoles`). If the user's role is not included in the allowed list, it intercepts rendering and presents a `403 Forbidden` card or redirects the user away from protected routes.
</details>

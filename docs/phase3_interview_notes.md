# SmartQueue: Phase 3 Interview Preparation Notes

These preparation notes are curated to help you defend and articulate real-time architecture, WebSocket lifecycles, and horizontal scalability decisions of **Phase 3 (Socket.IO)** during backend and system design interviews.

---

## 1. WebSockets vs. HTTP (Short/Long Polling & SSE)

### The Interview Question
> *"Why did you use WebSockets/Socket.IO instead of SSE or Long Polling for real-time queue position synchronization?"*

### Answers Grid
* **Junior Answer**: *"I chose Socket.IO because it makes the app real-time. HTTP is slow because it doesn't support bi-directional messages directly, and Socket.IO lets us push events to client monitors instantly."*
* **Good Engineer Answer**: *"I chose WebSockets because they establish a persistent full-duplex TCP connection, eliminating the HTTP header overhead of polling (which requires sending headers on every single check). While SSE is lightweight and supports push, it is strictly unidirectional. Socket.IO gives us bi-directional streams and falls back to long-polling automatically if WebSockets are blocked by client network firewalls."*
* **Senior Engineer Answer (FAANG Defense)**: *"We chose Socket.IO over Server-Sent Events (SSE) and raw WebSockets due to transport adaptability and connection durability. Queue systems are accessed across varied network topologies (e.g. mobile networks with high packet drop, strict corporate firewalls in banks/hospitals). Engine.IO addresses this by executing an HTTP Long Polling handshake first to guarantee connection success, upgrading to WebSockets dynamically. WebSockets establish full-duplex TCP connections with minimal framing overhead (2-10 bytes, compared to kilobytes of HTTP headers). Bi-directional exchanges allow us to handle two-way messaging (e.g. staff calling status changes via socket events while customers receive live position pushes), and rooms isolate broadcast scopes."*

---

## 2. Horizontal Scaling of WebSockets (Redis Adapter & Sticky Sessions)

### The Interview Question
> *"How do you scale Socket.IO horizontally across multiple server instances behind a load balancer? Why are sticky sessions required?"*

### Answers Grid
* **Junior Answer**: *"We can use NGINX to distribute users. If servers don't talk to each other, we use a Redis Adapter so Node 1 sends messages to Node 2."*
* **Good Engineer Answer**: *"To scale horizontally, we configure NGINX with sticky sessions because Socket.IO starts with long polling and needs consecutive HTTP requests to hit the same server instance. We also attach a Redis Pub/Sub adapter to sync event broadcasts across nodes so clients connected to Server B receive events generated on Server A."*
* **Senior Engineer Answer (FAANG Defense)**: *"Horizontal scaling of WebSockets introduces state synchronization issues because socket sessions are bound to a specific process's TCP connections. If Client A connects to Node 1 and Client B connects to Node 2:
  1. **Broadcast Incoherence**: Emitting to a room on Node 1 will not reach Client B on Node 2. We resolve this by binding the `@socket.io/redis-adapter` into Node. When Node 1 broadcasts an event to a room, it publishes the payload to a Redis Pub/Sub channel. Nodes 2 and 3 subscribe to Redis and broadcast it locally to their active connections, yielding $O(N)$ event delivery across instances.
  2. **Sticky Session Necessity**: Socket.IO defaults to initial HTTP long-polling handshake before upgrading. Handshake IDs (`sid`) are held in the memory of the target server instance. Consecutive HTTP polling requests must land on the same node to prevent 400 Bad Handshake errors. We configure the load balancer with sticky sessions (using session cookies or IP affinity) to map long polling states. If we configure Socket.IO client to connect *only* via WebSockets transport directly (`transports: ['websocket']`), sticky sessions are no longer required because the connection upgrades immediately in one step."*

---

## 3. Real-Time Security (Handshake JWT Guard)

### The Interview Question
> *"How do you authenticate Socket.IO connections and prevent unauthorized clients from joining rooms?"*

### Answers Grid
* **Junior Answer**: *"I check the token when they connect in the connection event handler, and if it's bad I disconnect them."*
* **Good Engineer Answer**: *"I use a Socket middleware to intercept connections. We extract the JWT from the handshake auth object, verify the token, and fetch the user. If they are invalid, we reject the connection before it connects."*
* **Senior Engineer Answer (FAANG Defense)**: *"We secure Socket.IO at the handshake boundary using a connection middleware. During connection initialization, the client passes the JWT in the `auth.token` payload. The server middleware (`io.use()`) intercepts this, decrypts the token using `JWT_ACCESS_SECRET`, checks user status in the database (ensuring the account is active), and mounts the profile on the socket object (`socket.user = user`). This prevents unauthorized TCP socket handshakes from establishing. Room authorization is gated: staff joining queue rooms are verified in the event handler (checking `socket.user.role`), and we place users in private rooms (`user:userId`) to ensure target notifications can only be received by their authenticated owner."*

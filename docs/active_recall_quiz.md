# SmartQueue: Active Recall Quiz (Phase 1 & 2)

Use this quiz to check your understanding of the concepts covered in Phase 1 & 2. Try to answer these questions without referring back to the docs.

---

## 1. Authentication & Session Security (Phase 1)

1. **Why is it insecure to store long-lived tokens in localStorage, and how do HttpOnly cookies mitigate XSS?**
2. **What is the `jti` claim in JWT, and why did signature collisions occur in integration tests without it?**
3. **How does Refresh Token Rotation (RTR) identify session compromises?**

---

## 2. Queue Concurrency & Data Integrity (Phase 2)

4. **Why are Javascript-level locks (like Mutex packages) insufficient to prevent sequence number collisions in scalable production environments?**
   * *Recall*: What happens when the app scales horizontally across multiple servers?
5. **How does MongoDB's atomic `$inc` operator prevent duplicate token numbers (e.g. Q001, Q002) from being issued under high concurrency?**
   * *Recall*: At what level does MongoDB lock document writes during updates?
6. **Why did manual transaction management (`startTransaction`, `commitTransaction`, `abortTransaction`) throw exceptions during concurrent booking tests, and how did `session.withTransaction()` resolve it?**
   * *Recall*: What is a WriteConflict, and what does `withTransaction` do when one is encountered?

---

## 3. Database Indexes & Performance (Phase 2)

7. **Explain how a partial unique index on the Token model prevents double bookings while allowing users to create tickets in the future.**
   * *Recall*: Write out the filter properties used in the index definition.
8. **Why are Mongoose pre-save triggers preferred for password encryption over controller-level hashing?**
9. **Explain the benefits of MongoDB's `bulkWrite` operator when recalculating queue wait times.**
   * *Recall*: How does it affect network wire round-trip latency compared to `updateOne` in a loop?

---

## Answer Key & Explanations

<details>
<summary><b>Click to expand answers</b></summary>

### 1. Authentication & Session Security
1. LocalStorage is accessible by any script running on the page, exposing tokens to Cross-Site Scripting (XSS) theft. `HttpOnly` cookies are inaccessible to client-side scripts, blocking script-based reads.
2. The `jti` (JWT ID) claim supplies a unique nonce to the payload. Without it, rapid requests within the same second have identical IDs and creation timestamps, producing identical signatures. If token hashes must be unique in the database, this causes duplicate key conflicts.
3. In RTR, every refresh request revokes the old token hash. If the old hash is submitted again, the server detects that the token was already rotated (reuse), signaling session theft and forcing logouts.

### 2. Queue Concurrency & Data Integrity
4. JS locks only serialize execution within a single Node.js process thread. If the app scales horizontally (multiple server instances behind a load balancer), they cannot coordinate locks.
5. MongoDB's `$inc` operates atomically at the database engine level, acquiring a lock on the specific document for the duration of the write, ensuring sequence counters increment sequentially.
6. Under concurrency, updating the same document concurrently causes **WriteConflicts**. A manual transaction block aborts on WriteConflict. The `withTransaction()` helper automatically catches WriteConflicts and retries the entire callback until it succeeds.

### 3. Database Indexes & Performance
7. By configuring a `partialFilterExpression` checking `status: { $in: ['WAITING', 'SERVING'] }`, the unique constraint on `{ queueId, userId }` is only applied when the customer has active tickets, allowing them to book again once past tickets are completed or cancelled.
8. Schema hooks ensure encryption runs regardless of where a write command is initiated (controllers, admin consoles, or database seed scripts).
9. Standard updates in a loop require $O(N)$ HTTP round-trips to the database. `bulkWrite` aggregates multiple update operations into a single network packet, executing them in a single batch.
</details>

# SmartQueue: Phase 2 Interview Preparation Notes

These preparation notes are curated to help you explain and defend the architectural, data integrity, and performance optimization choices of the **Queue Management Module (Phase 2)** during technical interviews.

---

## 1. Concurrency Control: Preventing Token ID Gaps and Duplicates

### The Interview Question
> *"Under high concurrency (e.g. 5,000 requests per second booking tokens for the same queue), how does your application guarantee unique, sequential ticket numbers (Q001, Q002) without gaps or duplicate values, and without relying on a Redis lock?"*

### The Defense
* **The Race Condition Vulnerability**: In a standard implementation, checking the database for the last ticket number (e.g., `lastSequenceNumber = 5`), incrementing it in JavaScript (`lastSequenceNumber + 1 = 6`), and writing it back allows two simultaneous requests to read `5` and attempt to write `6`. This results in duplicate ticket numbers and invalid counts.
* **The Atomic operator Mitigation**: SmartQueue delegates counter increments to MongoDB using the atomic **`$inc`** operator inside a single `findOneAndUpdate` command:
  ```javascript
  QueueRepository.incrementSequenceAndWaiting(queueId, session)
  ```
  MongoDB locks the specific document write-thread atomic buffer during modifications. No two requests can fetch the same increment state.
* **Why not JavaScript-level Mutex?**: A JS-level mutex (e.g., using an async lock package) only works within a single Node.js process. In production, we run multiple Node instances behind a Load Balancer (horizontal scaling). JS-level locks cannot coordinate across multiple processes, whereas database-level atomic increments or distributed Redis locks scale universally.

---

## 2. Multi-Document Transactions: Consistency across Collections

### The Interview Question
> *"Why did you use MongoDB Transactions for token bookings and status changes? What are the trade-offs of transactions in a document database?"*

### The Defense
* **The Consistency Problem**: Booking a token involves writing to two collections: incrementing counters in the `Queue` document and inserting a new document in the `Token` collection. If the server crashes or database validation fails *after* incrementing the queue count but *before* writing the token, the queue metadata becomes permanently desynchronized.
* **The Transaction Solution**: We run these operations inside an **ACID-compliant MongoDB Session Transaction**:
  ```javascript
  const session = await mongoose.startSession();
  session.startTransaction();
  ```
  If any write fails (or a validations error is thrown), Mongoose rolls back all edits, ensuring absolute data integrity.
* **The Trade-offs**: Transactions require lock acquisitions and overhead, which increases write latency and decreases throughput. In document databases, we should structure our schemas (denormalization) to update a single document where possible. However, because `Queues` and `Tokens` represent distinct lifecycle domains with many-to-one relationships, a transaction is necessary.

---

## 3. Optimistic Concurrency & Transactions: session.withTransaction()

### The Interview Question
> *"How do you handle MongoDB WriteConflicts that occur when concurrent transactions modify the same Queue document at the same time?"*

### The Defense
* **Write Conflicts**: When concurrent requests attempt to modify the same `Queue` document within transactions, MongoDB uses optimistic concurrency control. This raises a `WriteConflict` error for the transactions that commit second.
* **The Resolution (Automatic Retries)**: Instead of manually calling `startTransaction` and catching errors, we use Mongoose/MongoDB's **`session.withTransaction()`** API:
  ```javascript
  await session.withTransaction(async () => { ... })
  ```
  The `withTransaction` helper automatically catches transient transaction errors (like `WriteConflict` or network errors during commits) and retries the entire execution block until it succeeds. This ensures data consistency without throwing 500 errors to the client under concurrent traffic spikes.

---

## 4. Index Optimization: Partial & Compound Indexing

### The Interview Question
> *"Walk me through the indexing strategy for your Queue and Token models. Why did you choose partial indexes over standard indexes?"*

### The Defense
* **Partial Indexing for Business Rules**: We defined a partial unique index on the `Token` schema:
  ```javascript
  tokenSchema.index(
    { queueId: 1, userId: 1 },
    { unique: true, partialFilterExpression: { status: { $in: ['WAITING', 'SERVING'] } } }
  )
  ```
  * *Why*: This prevents a customer from double-booking. A customer can have multiple cancelled or completed tokens, but only **one** active token. A standard unique index on `{ queueId, userId }` would block a user from booking a new ticket forever once they completed their first one. The `partialFilterExpression` only applies the unique constraint to active states, optimizing index storage size and enforcing business logic.
* **Compound Indexing for Listing**: We indexed `{ queueId: 1, status: 1 }` on `Token`. Standard queries fetch WAITING tokens for specific queues. A compound index satisfies this request in a single step, preventing an in-memory sort or index-intersection scan.

---

## 5. Bulk Write Operations: Recalculating wait times efficiently

### The Interview Question
> *"When a token leaves the queue, how do you update the estimated wait times of all remaining waiting tokens? How do you prevent this from becoming an O(N) database update query bottleneck?"*

### The Defense
* **The Problem**: If a queue has 100 waiting customers, and one cancels, 99 remaining tokens must have their position decremented and estimated wait time updated. Sending 99 separate `updateOne` queries creates massive network I/O bottlenecks.
* **The Bulk Write Solution**: We compile the updates into a list of update commands and execute them using MongoDB's atomic **`bulkWrite`** operator:
  ```javascript
  const ops = tokenUpdates.map(({ tokenId, estimatedWaitTime }) => ({
    updateOne: {
      filter: { _id: tokenId },
      update: { $set: { estimatedWaitTime } }
    }
  }));
  await Token.bulkWrite(ops, { session });
  ```
  This batches all updates into a single database wire protocol payload, reducing round-trip latency from $O(N)$ HTTP/TCP connections to $1$ bulk operations package.

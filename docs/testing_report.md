# SmartQueue: Phase 2 Testing Report

This report outlines the test coverage, execution environment, and results for the Phase 1 & 2 integration test suites.

---

## 1. Test Setup & Environment

To support multi-document MongoDB Transactions inside our integration tests, we updated our test setup to utilize **MongoDB Replica Sets**:
* **mongodb-memory-server**: Configured to boot a replica set instance using `MongoMemoryReplSet` instead of a standalone server daemon.
* **Vitest**: Runs our test suites natively.
* **Supertest**: Drives HTTP calls directly to our Express app context.

---

## 2. Phase 2 Test Coverage

Our integration suite in [tests/queue.test.js](file:///c:/Users/manoj/Downloads/smartQue1/tests/queue.test.js) verifies all Phase 2 business logic and validations:

### Queue CRUD
* **Admin Privilege Gate**: Verifies that creating, updating, or deleting queues is restricted to users with the `admin` role. Returns `403 Forbidden` if customer accounts make these requests.
* **Validation Guards**: Rejects payload calls with invalid operating hours (e.g. closing hour prior to opening hour), bad service types, or capacities below 1 with `400 Bad Request`.
* **State Check**: Assures that new queues default to `CLOSED` status.

### Token Booking Validation
* **Status Controls**: Enforces that no token bookings are allowed if the queue status is `CLOSED` or `PAUSED`. Returns `400 Bad Request` with structured error messages.
* **Capacity Limit Block**: Sets queue capacity to 1, books a token, and attempts a secondary booking, verifying it is rejected with `QueueFullError` (409).
* **Double Booking Check**: Restricts a single customer profile to having only ONE active token booking (`WAITING` or `SERVING`) per queue at a time. Attempts to book a second active token yield `DuplicateTokenError` (409) enforced via service logic and a database partial unique index.

### High-Concurrency Sequential Numbering
* **The Test**: Creates 5 customer profiles and issues 5 booking requests concurrently using `Promise.all`.
* **Verification**: Checks that all 5 requests return `201 Created` with unique token numbers sequential to one another (`Q001` through `Q005`). This confirms that our atomic `$inc` operators prevent race conditions.

### State Transitions & Wait Recalculations
* **Transition Enforcement**: Enforces the allowed state transitions:
  * `WAITING` -> `CALLED`
  * `WAITING` -> `CANCELLED`
  * `CALLED` -> `SERVING`
  * `CALLED` -> `MISSED`
  * `SERVING` -> `COMPLETED`
  * Any other transition (like directly from `WAITING` -> `COMPLETED`) is rejected with `InvalidTransitionError` (400).
* **Parent Queue Binding**: Transitioning a token to `CALLED` automatically updates the parent Queue's `currentServingNumber` property to the token's number.
* **Recalculations**: Transitioning a token to `SERVING`, `MISSED`, or `CANCELLED` removes the customer from the waiting line. The service automatically decrements the queue's `currentWaitingCount` and runs a database bulk write to update the `estimatedWaitTime` of all remaining waiting tokens (index * averageServiceTime).
* **Customer Security Constraints**: Customer tokens can only transition to `CANCELLED`, and customers can only cancel tokens they own. Attempts to call other tokens or execute staff-only transitions return `403 Forbidden`.

---

## 3. Automated Test Verification Output

After installing dependencies, the combined test suite runs successfully:

```bash
 ✓ tests/auth.test.js (11 tests) 3428ms
 ✓ tests/queue.test.js (9 tests) 3850ms

 Test Files  2 passed (2)
      Tests  20 passed (20)
```

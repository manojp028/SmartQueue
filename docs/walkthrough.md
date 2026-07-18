# SmartQueue: Phase 2 Walkthrough

This document outlines the codebase changes made during the implementation of the **Queue Management Module (Phase 2)**.

---

## 1. Newly Created Files

We implemented Clean Architecture divisions across the following new components:

* **Domain Errors**:
  * [utils/errors.js](file:///c:/Users/manoj/Downloads/smartQue1/utils/errors.js): Defines custom business-level errors (`QueueClosedError`, `QueuePausedError`, `QueueFullError`, `InvalidTransitionError`, `DuplicateTokenError`, `ResourceNotFoundError`) inheriting from a base `CustomError`.

* **Validation Rules**:
  * [middleware/validation.js](file:///c:/Users/manoj/Downloads/smartQue1/middleware/validation.js): Shared handler that checks `express-validator` outputs and returns unified `400 Bad Request` maps.
  * [validators/queueValidator.js](file:///c:/Users/manoj/Downloads/smartQue1/validators/queueValidator.js): Validation schemas for Queue CRUD parameters, operating hours, and capacities.
  * [validators/tokenValidator.js](file:///c:/Users/manoj/Downloads/smartQue1/validators/tokenValidator.js): Input schemas checking customer metadata, phone formats, and token status transitions.

* **Data Access Repositories**:
  * [repositories/QueueRepository.js](file:///c:/Users/manoj/Downloads/smartQue1/repositories/QueueRepository.js): Encapsulates Mongoose commands for the `Queue` collection, exposing atomic updates (`incrementSequenceAndWaiting` and `updateWaitingCount`).
  * [repositories/TokenRepository.js](file:///c:/Users/manoj/Downloads/smartQue1/repositories/TokenRepository.js): Encapsulates `Token` collection logic, mapping bulk updates (`bulkUpdateWaitTimes`) for recalculation.

* **Orchestrating Services**:
  * [services/QueueService.js](file:///c:/Users/manoj/Downloads/smartQue1/services/QueueService.js): Organizes Queue configurations and validates start vs end operating hours.
  * [services/TokenService.js](file:///c:/Users/manoj/Downloads/smartQue1/services/TokenService.js): Manages atomic token generation, enforces state transition rules, and triggers database bulk recalculations of estimated wait times under Mongoose transaction sessions.

* **Controllers & Routing**:
  * [controllers/queueController.js](file:///c:/Users/manoj/Downloads/smartQue1/controllers/queueController.js): Processes Queue requests and forwards outputs.
  * [controllers/tokenController.js](file:///c:/Users/manoj/Downloads/smartQue1/controllers/tokenController.js): Processes Token operations, enforcing owner-based checks for customer cancellations.
  * [routes/queueRoutes.js](file:///c:/Users/manoj/Downloads/smartQue1/routes/queueRoutes.js): Defines routes for Queue administration and Token bookings.
  * [routes/tokenRoutes.js](file:///c:/Users/manoj/Downloads/smartQue1/routes/tokenRoutes.js): Defines routes for fetching token details and changing statuses.

* **Integration Verification**:
  * [tests/queue.test.js](file:///c:/Users/manoj/Downloads/smartQue1/tests/queue.test.js): Integration test suite verifying Queue CRUD, booking limits, double bookings, status flows, and high concurrency sequence uniqueness.

---

## 2. Modified Base Files

* [server.js](file:///c:/Users/manoj/Downloads/smartQue1/server.js): Loaded and mounted the new `/api/v1/queues` and `/api/v1/tokens` routes.
* [middleware/errorHandler.js](file:///c:/Users/manoj/Downloads/smartQue1/middleware/errorHandler.js): Patched to prevent loss of custom `statusCode` attributes during destructuring errors.
* [models/Queue.js](file:///c:/Users/manoj/Downloads/smartQue1/models/Queue.js): Implemented the full schema containing indexes, operating hours, capacity limits, and counters.
* [models/Token.js](file:///c:/Users/manoj/Downloads/smartQue1/models/Token.js): Implemented the Mongoose schema including a partial unique index ensuring a single active booking per customer.
* [tests/setup.js](file:///c:/Users/manoj/Downloads/smartQue1/tests/setup.js): Swapped standard `MongoMemoryServer` for `MongoMemoryReplSet` to support replica set multi-document Mongoose Transactions during integration tests.

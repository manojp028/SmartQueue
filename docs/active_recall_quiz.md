# SmartQueue: Active Recall Quiz

Test your understanding of the engineering concepts implemented across SmartQueue phases.

---

## Phase 5: Advanced Analytics & MongoDB Aggregations

### Question 1: MongoDB `$facet` Operator Performance
**Q**: How does MongoDB's `$facet` stage optimize database latency when building analytical dashboards?
<details>
<summary>Click to view Answer</summary>

**Answer**: `$facet` enables running multiple sub-pipelines (e.g. summary KPIs, status counts, hourly arrival trends, and staff tables) on the same input dataset within a single aggregation command. This eliminates the need for 4–5 separate database network round-trips, dramatically reducing latency.
</details>

---

### Question 2: Aggregation Pipeline Index Strategy
**Q**: Why is it mandatory to place the `$match` stage at the very beginning of a MongoDB aggregation pipeline for index optimization?
<details>
<summary>Click to view Answer</summary>

**Answer**: MongoDB can only use collection indexes (IXSCAN) if `$match` and `$sort` stages appear at the beginning of the pipeline before any transformation stages (such as `$group`, `$unwind`, or `$lookup`). Placing `$match` later forces MongoDB to scan every document in memory.
</details>

---

### Question 3: Dynamic Wait Time Prediction Strategy
**Q**: How does SmartQueue calculate predictive wait times for a customer joining a line?
<details>
<summary>Click to view Answer</summary>

**Answer**: It queries the recent 20 completed tickets for that queue to compute a rolling average service duration (`completedAt - servedAt`). It then multiplies this rolling average duration by the number of active waiting tickets in line (`estimatedWait = waitingCount * avgRollingDuration`).
</details>

---

### Question 4: Preventing Division by Zero in Percentage Projections
**Q**: How does the `$project` stage prevent dividing by zero when calculating completion rates `(completed / total) * 100` on empty queues?
<details>
<summary>Click to view Answer</summary>

**Answer**: It uses conditional checks (`$cond: [{ $gt: ['$totalTokens', 0] }, { $divide: ['$completed', '$totalTokens'] }, 0]`). If `totalTokens` is 0, it evaluates directly to `0` rather than attempting division by zero, preventing `NaN` outputs.
</details>

# SmartQueue: MongoDB Aggregation Pipeline Reference Guide

A deep technical guide explaining how MongoDB Aggregation Pipelines are constructed, optimized, and executed in SmartQueue.

---

## 1. Core Stages Overview

### **`$match`**
- **Purpose**: Filters input documents based on specified criteria.
- **SmartQueue Usage**: Restricts records to a specific date range (`bookedAt` between `startDate` and `endDate`) and optional `queueId`.
- **Optimization**: Always place `$match` as the first stage to allow MongoDB to use collection indexes (`IXSCAN`).

```javascript
{
  $match: {
    bookedAt: {
      $gte: new Date('2026-01-01'),
      $lte: new Date('2026-01-31')
    },
    status: 'COMPLETED'
  }
}
```

---

### **`$facet`**
- **Purpose**: Runs multiple aggregation pipelines in parallel on the same input document set.
- **SmartQueue Usage**: Computes token status counts and wait time averages simultaneously in a single query.

```javascript
{
  $facet: {
    statusCounts: [
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ],
    waitTimes: [
      { $group: { _id: null, avgWait: { $avg: { $subtract: ['$servedAt', '$bookedAt'] } } } }
    ]
  }
}
```

---

### **`$group`**
- **Purpose**: Collapses documents sharing an `_id` key and accumulates computed fields (`$sum`, `$avg`, `$min`, `$max`).
- **SmartQueue Usage**: Groups events by `triggeredBy` (staff member ID) to measure staff performance.

```javascript
{
  $group: {
    _id: '$triggeredBy',
    completedCount: { $sum: { $cond: [{ $eq: ['$eventType', 'COMPLETED'] }, 1, 0] } },
    skippedCount: { $sum: { $cond: [{ $eq: ['$eventType', 'MISSED'] }, 1, 0] } }
  }
}
```

---

### **`$lookup`**
- **Purpose**: Performs a left-outer join to another collection in the same database.
- **SmartQueue Usage**: Joins `triggeredBy` user IDs with the `users` collection to attach staff member names and emails.

```javascript
{
  $lookup: {
    from: 'users',
    localField: '_id',
    foreignField: '_id',
    as: 'staff'
  }
}
```

---

### **`$dateToString`**
- **Purpose**: Converts Date objects into formatted strings.
- **SmartQueue Usage**: Formats `bookedAt` into hourly buckets (`%H:00`) for peak rush hour detection.

```javascript
{
  $project: {
    hourStr: { $dateToString: { format: '%H:00', date: '$bookedAt' } }
  }
}
```

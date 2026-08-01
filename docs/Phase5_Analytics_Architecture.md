# SmartQueue: Phase 5 Advanced Analytics Architecture Guide

This document details the data engineering architecture, MongoDB aggregation pipeline designs, API endpoints, export engines, and React visualization integration built for **SmartQueue Phase 5 (Advanced Analytics & Reporting)**.

---

## 1. Data Pipeline Architecture

SmartQueue's Analytics Engine computes real-time metrics directly from production MongoDB collections (`Token`, `Queue`, `QueueEvent`, `User`, `Department`) using high-performance aggregation pipelines:

```
┌────────────────────────────────────────────────────────┐
│             REACT ANALYTICS DASHBOARD                  │
│   Time-Series Filters (Today, 7D, 30D, Custom Range)   │
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                   ANALYTICS CONTROLLER                 │
│          /api/v1/analytics/summary, /export           │
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                   ANALYTICS SERVICE                    │
│   MongoDB Aggregation Pipelines ($match, $facet, $group) │
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│                  MONGODB ENGINE & INDEXES              │
│       Token.index({ createdAt: 1, status: 1 })          │
└────────────────────────────────────────────────────────┘
```

---

## 2. Key Analytical Engines

### A. Single-Query Multidimensional `$facet` Engine
Rather than triggering multiple independent database queries, the summary pipeline utilizes `$facet` to execute parallel sub-pipelines in 1 database round-trip:
- **Facet 1 (`statusCounts`)**: Groups tokens by status (`WAITING`, `CALLED`, `SERVING`, `COMPLETED`, `CANCELLED`, `MISSED`).
- **Facet 2 (`waitAndServiceTimes`)**: Calculates exact average wait duration (`servedAt - bookedAt`) and service duration (`completedAt - servedAt`).

### B. Peak Hour Detection Engine
Groups ticket booking timestamps using `$dateToString: { format: "%H:00", date: "$bookedAt" }` to identify peak rush hour windows and low-traffic periods.

### C. Counter Staff Efficiency Ranking Engine
Groups completion and skip events by `triggeredBy` (staff user ID), calculates completed counts vs skipped counts, and assigns efficiency scores:
$$\text{Efficiency Score} = \left( \frac{\text{Completed Tokens}}{\text{Total Serviced Events}} \right) \times 100$$

### D. Predictive Wait Time Engine
Computes rolling average service times over recent completed tickets and estimates remaining wait duration:
$$\text{Estimated Wait (mins)} = \text{Waiting Customer Count} \times \text{Avg Rolling Service Duration}$$

---

## 3. CSV / Data Export Engine

The export controller converts JSON aggregation payloads into standard CSV format via `exportUtils.js`, setting headers:
- `Content-Type: text/csv`
- `Content-Disposition: attachment; filename="smartqueue_analytics_report.csv"`

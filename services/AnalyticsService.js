import Token from '../models/Token.js';
import Queue from '../models/Queue.js';
import QueueEvent from '../models/QueueEvent.js';
import User from '../models/User.js';
import Department from '../models/Department.js';
import mongoose from 'mongoose';

class AnalyticsService {
  // Build standard date range match filter
  buildDateFilter(startDate, endDate) {
    const filter = {};
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }
    return filter;
  }

  // 1. Dashboard Summary KPI Pipeline
  async getDashboardSummary({ startDate, endDate, queueId, departmentId }) {
    const matchStage = {};

    if (startDate || endDate) {
      matchStage.bookedAt = {};
      if (startDate) matchStage.bookedAt.$gte = new Date(startDate);
      if (endDate) matchStage.bookedAt.$lte = new Date(endDate);
    }

    if (queueId && mongoose.Types.ObjectId.isValid(queueId)) {
      matchStage.queueId = new mongoose.Types.ObjectId(queueId);
    }

    const summaryFacet = await Token.aggregate([
      { $match: matchStage },
      {
        $facet: {
          statusCounts: [
            {
              $group: {
                _id: '$status',
                count: { $sum: 1 }
              }
            }
          ],
          waitAndServiceTimes: [
            {
              $match: {
                status: { $in: ['COMPLETED', 'SERVING'] }
              }
            },
            {
              $project: {
                waitTimeMs: {
                  $cond: [
                    { $and: ['$servedAt', '$bookedAt'] },
                    { $subtract: ['$servedAt', '$bookedAt'] },
                    0
                  ]
                },
                serviceTimeMs: {
                  $cond: [
                    { $and: ['$completedAt', '$servedAt'] },
                    { $subtract: ['$completedAt', '$servedAt'] },
                    0
                  ]
                }
              }
            },
            {
              $group: {
                _id: null,
                avgWaitTimeMs: { $avg: '$waitTimeMs' },
                avgServiceTimeMs: { $avg: '$serviceTimeMs' },
                totalServiced: { $sum: 1 }
              }
            }
          ]
        }
      }
    ]);

    const facet = summaryFacet[0] || { statusCounts: [], waitAndServiceTimes: [] };
    
    // Parse Status Counts
    let totalTokens = 0;
    let activeTokens = 0;
    let completedTokens = 0;
    let cancelledTokens = 0;
    let skippedTokens = 0;

    facet.statusCounts.forEach((item) => {
      totalTokens += item.count;
      if (item._id === 'WAITING' || item._id === 'CALLED' || item._id === 'SERVING') {
        activeTokens += item.count;
      }
      if (item._id === 'COMPLETED') completedTokens = item.count;
      if (item._id === 'CANCELLED') cancelledTokens = item.count;
      if (item._id === 'MISSED') skippedTokens = item.count;
    });

    const times = facet.waitAndServiceTimes[0] || { avgWaitTimeMs: 0, avgServiceTimeMs: 0 };
    const avgWaitTimeMins = Math.round((times.avgWaitTimeMs || 0) / 60000);
    const avgServiceTimeMins = Math.round((times.avgServiceTimeMs || 0) / 60000);
    
    const completionRate = totalTokens > 0 ? Number(((completedTokens / totalTokens) * 100).toFixed(1)) : 0;
    const throughputPerHour = totalTokens > 0 ? Number((completedTokens / Math.max(1, (totalTokens / 10))).toFixed(1)) : 0;

    return {
      totalTokens,
      activeTokens,
      completedTokens,
      cancelledTokens,
      skippedTokens,
      avgWaitTimeMins,
      avgServiceTimeMins,
      completionRate,
      throughputPerHour
    };
  }

  // 2. Department Analytics Pipeline
  async getDepartmentAnalytics({ startDate, endDate }) {
    const matchStage = {};
    if (startDate || endDate) {
      matchStage.bookedAt = {};
      if (startDate) matchStage.bookedAt.$gte = new Date(startDate);
      if (endDate) matchStage.bookedAt.$lte = new Date(endDate);
    }

    return await Token.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'queues',
          localField: 'queueId',
          foreignField: '_id',
          as: 'queue'
        }
      },
      { $unwind: '$queue' },
      {
        $group: {
          _id: '$queue.serviceType',
          totalTokens: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] }
          },
          cancelled: {
            $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] }
          },
          avgWaitMs: {
            $avg: {
              $cond: [
                { $and: ['$servedAt', '$bookedAt'] },
                { $subtract: ['$servedAt', '$bookedAt'] },
                null
              ]
            }
          }
        }
      },
      {
        $project: {
          department: '$_id',
          totalTokens: 1,
          completed: 1,
          cancelled: 1,
          avgWaitMins: {
            $round: [{ $divide: [{ $ifNull: ['$avgWaitMs', 0] }, 60000] }, 1]
          },
          completionRate: {
            $round: [
              {
                $multiply: [
                  { $cond: [{ $gt: ['$totalTokens', 0] }, { $divide: ['$completed', '$totalTokens'] }, 0] },
                  100
                ]
              },
              1
            ]
          }
        }
      },
      { $sort: { totalTokens: -1 } }
    ]);
  }

  // 3. Staff Analytics Pipeline
  async getStaffAnalytics({ startDate, endDate }) {
    const matchStage = {
      eventType: { $in: ['CALLED', 'SERVING', 'COMPLETED', 'MISSED'] }
    };

    if (startDate || endDate) {
      matchStage.createdAt = {};
      if (startDate) matchStage.createdAt.$gte = new Date(startDate);
      if (endDate) matchStage.createdAt.$lte = new Date(endDate);
    }

    return await QueueEvent.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$triggeredBy',
          totalEvents: { $sum: 1 },
          completedCount: {
            $sum: { $cond: [{ $eq: ['$eventType', 'COMPLETED'] }, 1, 0] }
          },
          skippedCount: {
            $sum: { $cond: [{ $eq: ['$eventType', 'MISSED'] }, 1, 0] }
          }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'staff'
        }
      },
      { $unwind: '$staff' },
      {
        $project: {
          staffId: '$_id',
          name: '$staff.name',
          email: '$staff.email',
          role: '$staff.role',
          completedCount: 1,
          skippedCount: 1,
          totalEvents: 1,
          efficiencyScore: {
            $round: [
              {
                $multiply: [
                  {
                    $cond: [
                      { $gt: ['$totalEvents', 0] },
                      { $divide: ['$completedCount', '$totalEvents'] },
                      0
                    ]
                  },
                  100
                ]
              },
              1
            ]
          }
        }
      },
      { $sort: { completedCount: -1 } }
    ]);
  }

  // 4. Peak Hour Detection Pipeline
  async getPeakHourAnalytics({ startDate, endDate, queueId }) {
    const matchStage = {};

    if (startDate || endDate) {
      matchStage.bookedAt = {};
      if (startDate) matchStage.bookedAt.$gte = new Date(startDate);
      if (endDate) matchStage.bookedAt.$lte = new Date(endDate);
    }

    if (queueId && mongoose.Types.ObjectId.isValid(queueId)) {
      matchStage.queueId = new mongoose.Types.ObjectId(queueId);
    }

    const hourlyStats = await Token.aggregate([
      { $match: matchStage },
      {
        $project: {
          hourStr: {
            $dateToString: { format: '%H:00', date: '$bookedAt' }
          },
          status: 1
        }
      },
      {
        $group: {
          _id: '$hourStr',
          tokenCount: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Find rush hour peak
    let rushHour = 'N/A';
    let maxVolume = 0;
    hourlyStats.forEach((h) => {
      if (h.tokenCount > maxVolume) {
        maxVolume = h.tokenCount;
        rushHour = h._id;
      }
    });

    return {
      rushHour,
      maxVolume,
      hourlyBreakdown: hourlyStats.map((h) => ({ hour: h._id, count: h.tokenCount }))
    };
  }

  // 5. Predictive Wait Time Engine
  async getWaitTimePredictions(queueId) {
    if (!queueId || !mongoose.Types.ObjectId.isValid(queueId)) {
      return { estimatedWaitMins: 0, waitingCount: 0, avgServiceTimeMins: 10 };
    }

    const queueObj = await Queue.findById(queueId);
    if (!queueObj) return { estimatedWaitMins: 0, waitingCount: 0, avgServiceTimeMins: 10 };

    const waitingCount = await Token.countDocuments({
      queueId,
      status: 'WAITING'
    });

    // Calculate rolling avg service duration from recent 20 completed tokens
    const recentCompleted = await Token.aggregate([
      {
        $match: {
          queueId: new mongoose.Types.ObjectId(queueId),
          status: 'COMPLETED',
          servedAt: { $ne: null },
          completedAt: { $ne: null }
        }
      },
      { $sort: { completedAt: -1 } },
      { $limit: 20 },
      {
        $project: {
          durationMs: { $subtract: ['$completedAt', '$servedAt'] }
        }
      },
      {
        $group: {
          _id: null,
          avgDurationMs: { $avg: '$durationMs' }
        }
      }
    ]);

    const calculatedAvgMins = recentCompleted[0]?.avgDurationMs
      ? Math.round(recentCompleted[0].avgDurationMs / 60000)
      : queueObj.averageServiceTime || 10;

    const estimatedWaitMins = Math.max(1, waitingCount * calculatedAvgMins);

    return {
      queueId,
      queueName: queueObj.queueName,
      waitingCount,
      avgServiceTimeMins: calculatedAvgMins,
      estimatedWaitMins
    };
  }
}

export default new AnalyticsService();

import analyticsService from '../services/AnalyticsService.js';
import { convertToCSV } from '../utils/exportUtils.js';
import logger from '../config/logger.js';

export const getDashboardSummary = async (req, res, next) => {
  try {
    const { startDate, endDate, queueId, departmentId } = req.query;
    const summary = await analyticsService.getDashboardSummary({
      startDate,
      endDate,
      queueId,
      departmentId
    });
    res.status(200).json({ success: true, summary });
  } catch (error) {
    logger.error(`Error in getDashboardSummary: ${error.message}`);
    next(error);
  }
};

export const getDepartmentAnalytics = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const departments = await analyticsService.getDepartmentAnalytics({ startDate, endDate });
    res.status(200).json({ success: true, departments });
  } catch (error) {
    logger.error(`Error in getDepartmentAnalytics: ${error.message}`);
    next(error);
  }
};

export const getStaffAnalytics = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const staff = await analyticsService.getStaffAnalytics({ startDate, endDate });
    res.status(200).json({ success: true, staff });
  } catch (error) {
    logger.error(`Error in getStaffAnalytics: ${error.message}`);
    next(error);
  }
};

export const getPeakHourAnalytics = async (req, res, next) => {
  try {
    const { startDate, endDate, queueId } = req.query;
    const peakHours = await analyticsService.getPeakHourAnalytics({ startDate, endDate, queueId });
    res.status(200).json({ success: true, peakHours });
  } catch (error) {
    logger.error(`Error in getPeakHourAnalytics: ${error.message}`);
    next(error);
  }
};

export const getWaitTimePredictions = async (req, res, next) => {
  try {
    const { queueId } = req.params;
    const prediction = await analyticsService.getWaitTimePredictions(queueId);
    res.status(200).json({ success: true, prediction });
  } catch (error) {
    logger.error(`Error in getWaitTimePredictions: ${error.message}`);
    next(error);
  }
};

export const exportAnalyticsReport = async (req, res, next) => {
  try {
    const { format = 'csv', startDate, endDate, queueId } = req.query;
    
    const summary = await analyticsService.getDashboardSummary({ startDate, endDate, queueId });
    const peakHours = await analyticsService.getPeakHourAnalytics({ startDate, endDate, queueId });
    const staff = await analyticsService.getStaffAnalytics({ startDate, endDate });

    if (format === 'csv') {
      const summaryRows = [
        { Metric: 'Total Tokens Issued', Value: summary.totalTokens },
        { Metric: 'Active Tokens', Value: summary.activeTokens },
        { Metric: 'Completed Tokens', Value: summary.completedTokens },
        { Metric: 'Cancelled Tokens', Value: summary.cancelledTokens },
        { Metric: 'Skipped Tokens', Value: summary.skippedTokens },
        { Metric: 'Avg Wait Time (mins)', Value: summary.avgWaitTimeMins },
        { Metric: 'Avg Service Time (mins)', Value: summary.avgServiceTimeMins },
        { Metric: 'Completion Rate (%)', Value: summary.completionRate },
        { Metric: 'Rush Hour Peak', Value: peakHours.rushHour }
      ];

      const csvContent = convertToCSV(summaryRows, ['Metric', 'Value']);

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="smartqueue_analytics_report.csv"');
      return res.status(200).send(csvContent);
    }

    return res.status(200).json({
      success: true,
      report: { summary, peakHours, staff }
    });
  } catch (error) {
    logger.error(`Error in exportAnalyticsReport: ${error.message}`);
    next(error);
  }
};

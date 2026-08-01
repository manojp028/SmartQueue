import express from 'express';
import {
  getDashboardSummary,
  getDepartmentAnalytics,
  getStaffAnalytics,
  getPeakHourAnalytics,
  getWaitTimePredictions,
  exportAnalyticsReport
} from '../controllers/analyticsController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

// Guard all analytics routes with JWT Authentication & RBAC (staff, manager, admin)
router.use(protect);
router.use(authorize('staff', 'manager', 'admin'));

router.get('/summary', getDashboardSummary);
router.get('/departments', getDepartmentAnalytics);
router.get('/staff', getStaffAnalytics);
router.get('/peak-hours', getPeakHourAnalytics);
router.get('/predictions/:queueId', getWaitTimePredictions);
router.get('/export', exportAnalyticsReport);

export default router;

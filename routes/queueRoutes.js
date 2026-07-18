import express from 'express';
import {
  createQueue,
  getQueues,
  getQueueById,
  updateQueue,
  deleteQueue
} from '../controllers/queueController.js';
import { bookToken, getTokensByQueueId } from '../controllers/tokenController.js';
import { protect, authorize } from '../middleware/auth.js';
import {
  validateCreateQueue,
  validateUpdateQueue,
  validateQueueId
} from '../validators/queueValidator.js';
import { validateBookToken } from '../validators/tokenValidator.js';

const router = express.Router();

// Queue CRUD Endpoints
router.post('/', protect, authorize('admin'), validateCreateQueue, createQueue);
router.get('/', protect, getQueues);
router.get('/:id', protect, validateQueueId, getQueueById);
router.patch('/:id', protect, authorize('admin'), validateUpdateQueue, updateQueue);
router.delete('/:id', protect, authorize('admin'), validateQueueId, deleteQueue);

// Tokens under specific Queue
router.post('/:id/tokens', protect, authorize('customer', 'admin'), validateBookToken, bookToken);
router.get('/:id/tokens', protect, validateQueueId, getTokensByQueueId);

export default router;

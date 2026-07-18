import express from 'express';
import { getTokenById, updateTokenStatus } from '../controllers/tokenController.js';
import { protect } from '../middleware/auth.js';
import { validateTokenId, validateTokenStatusUpdate } from '../validators/tokenValidator.js';

const router = express.Router();

// Retrieve specific token info
router.get('/:id', protect, validateTokenId, getTokenById);

// Update status (called, serving, completed, missed, cancelled)
router.patch('/:id/status', protect, validateTokenStatusUpdate, updateTokenStatus);

export default router;

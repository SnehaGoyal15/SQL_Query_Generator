import { Router } from 'express';
import { getHistory, createHistoryEntry, getHistoryItem, patchHistoryEntry } from '../controllers/historyController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', requireAuth, getHistory);
router.post('/', requireAuth, createHistoryEntry);
router.get('/:id', requireAuth, getHistoryItem);
router.patch('/:id', requireAuth, patchHistoryEntry);

export default router;

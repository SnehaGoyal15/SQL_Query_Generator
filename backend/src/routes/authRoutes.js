import { Router } from 'express';
import { registerUser, loginUser, verifyOtp, getCurrentUser } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/verify-otp', verifyOtp);
router.get('/me', requireAuth, getCurrentUser);

export default router;


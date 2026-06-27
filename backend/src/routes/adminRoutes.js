import { Router } from 'express';
import { 
  getAdminStats, 
  listUsers, 
  updateUserRole,
  getUserById,
  updateSchema 
} from '../controllers/adminController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/rbacMiddleware.js';
import { roles } from '../config/permissions.js';

const router = Router();

// All admin routes require authentication and admin role
router.use(requireAuth);
router.use(requireRoles(roles.admin, roles.superAdmin));

// Admin stats
router.get('/stats', getAdminStats);

// User management
router.get('/users', listUsers);
router.get('/users/:id', getUserById);
router.put('/users/:id/role', updateUserRole);

// Schema management
router.post('/schema', updateSchema);

export default router;
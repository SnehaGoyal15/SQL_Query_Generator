import { Router } from 'express';
import { getAdminStats, listUsers, updateUserRole, updateSchema } from '../controllers/adminController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/rbacMiddleware.js';
import { roles } from '../config/permissions.js';

const router = Router();

router.get('/stats', requireAuth, requireRoles(roles.admin, roles.superAdmin), getAdminStats);
router.get('/users', requireAuth, requireRoles(roles.admin, roles.superAdmin), listUsers);
router.put('/users/:id/role', requireAuth, requireRoles(roles.admin, roles.superAdmin), updateUserRole);
router.post('/schema', requireAuth, requireRoles(roles.admin, roles.superAdmin), updateSchema);

export default router;


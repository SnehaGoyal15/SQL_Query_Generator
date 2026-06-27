import { Router } from 'express';
import { generateSql, explainSql, validateSql, generateAlternativesController, executeSql } from '../controllers/sqlController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';
import { inspectSqlRequest, rateLimitSqlRequests } from '../middleware/securityMiddleware.js';

const router = Router();

router.post('/generate', optionalAuth, rateLimitSqlRequests, inspectSqlRequest, generateSql);
router.post('/explain', optionalAuth, rateLimitSqlRequests, explainSql);
router.post('/validate', optionalAuth, rateLimitSqlRequests, validateSql);
router.post('/alternatives', optionalAuth, rateLimitSqlRequests, generateAlternativesController);
router.post('/execute', requireAuth, rateLimitSqlRequests, inspectSqlRequest, executeSql);

export default router;

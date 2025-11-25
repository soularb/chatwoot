import express from 'express';
import {
  createTenant,
  listTenants,
  getTenant,
  updateTenant,
  suspendTenant,
  reactivateTenant,
  deleteTenant,
  getGlobalStats,
  listPlans,
  createPlan,
  updatePlan,
  deletePlan,
  getActivityLogs
} from '../controllers/admin.controller.js';
import { authenticate, requireSuperAdmin } from '../middlewares/auth.js';

const router = express.Router();

// Todas las rutas requieren autenticación y ser super admin
router.use(authenticate, requireSuperAdmin);

// Stats
router.get('/stats', getGlobalStats);

// Tenants
router.post('/tenants', createTenant);
router.get('/tenants', listTenants);
router.get('/tenants/:tenantId', getTenant);
router.patch('/tenants/:tenantId', updateTenant);
router.post('/tenants/:tenantId/suspend', suspendTenant);
router.post('/tenants/:tenantId/reactivate', reactivateTenant);
router.delete('/tenants/:tenantId', deleteTenant);

// Plans
router.get('/plans', listPlans);
router.post('/plans', createPlan);
router.patch('/plans/:planId', updatePlan);
router.delete('/plans/:planId', deletePlan);

// Activity logs
router.get('/logs', getActivityLogs);

export default router;

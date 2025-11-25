import { asyncHandler } from '../middlewares/errorHandler.js';
import tenantService from '../services/tenant/tenant.service.js';
import prisma from '../config/prisma.js';

/**
 * Crear nuevo tenant
 */
export const createTenant = asyncHandler(async (req, res) => {
  const result = await tenantService.createTenant(req.body);

  res.status(201).json({
    message: 'Tenant created successfully',
    ...result
  });
});

/**
 * Listar tenants
 */
export const listTenants = asyncHandler(async (req, res) => {
  const { status, planId, search, page, limit } = req.query;

  const result = await tenantService.listTenants({
    status,
    planId,
    search,
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 20
  });

  res.json(result);
});

/**
 * Obtener tenant por ID
 */
export const getTenant = asyncHandler(async (req, res) => {
  const tenant = await tenantService.getTenant(req.params.tenantId);

  res.json({ tenant });
});

/**
 * Actualizar tenant
 */
export const updateTenant = asyncHandler(async (req, res) => {
  const tenant = await tenantService.updateTenant(req.params.tenantId, req.body);

  res.json({
    message: 'Tenant updated successfully',
    tenant
  });
});

/**
 * Suspender tenant
 */
export const suspendTenant = asyncHandler(async (req, res) => {
  const { reason } = req.body;

  const tenant = await tenantService.suspendTenant(req.params.tenantId, reason);

  res.json({
    message: 'Tenant suspended successfully',
    tenant
  });
});

/**
 * Reactivar tenant
 */
export const reactivateTenant = asyncHandler(async (req, res) => {
  const tenant = await tenantService.reactivateTenant(req.params.tenantId);

  res.json({
    message: 'Tenant reactivated successfully',
    tenant
  });
});

/**
 * Eliminar tenant
 */
export const deleteTenant = asyncHandler(async (req, res) => {
  await tenantService.deleteTenant(req.params.tenantId);

  res.json({
    message: 'Tenant deleted successfully'
  });
});

/**
 * Obtener estadísticas globales
 */
export const getGlobalStats = asyncHandler(async (req, res) => {
  const [
    totalTenants,
    activeTenants,
    suspendedTenants,
    trialTenants,
    totalUsers,
    recentTenants
  ] = await Promise.all([
    prisma.tenant.count(),
    prisma.tenant.count({ where: { status: 'ACTIVE' } }),
    prisma.tenant.count({ where: { status: 'SUSPENDED' } }),
    prisma.tenant.count({ where: { status: 'TRIAL' } }),
    prisma.user.count(),
    prisma.tenant.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        plan: true,
        _count: {
          select: { users: true }
        }
      }
    })
  ]);

  res.json({
    stats: {
      totalTenants,
      activeTenants,
      suspendedTenants,
      trialTenants,
      totalUsers
    },
    recentTenants
  });
});

/**
 * Gestión de planes
 */
export const listPlans = asyncHandler(async (req, res) => {
  const plans = await prisma.plan.findMany({
    where: { isActive: true },
    orderBy: { priority: 'asc' }
  });

  res.json({ plans });
});

export const createPlan = asyncHandler(async (req, res) => {
  const plan = await prisma.plan.create({
    data: req.body
  });

  res.status(201).json({
    message: 'Plan created successfully',
    plan
  });
});

export const updatePlan = asyncHandler(async (req, res) => {
  const plan = await prisma.plan.update({
    where: { id: req.params.planId },
    data: req.body
  });

  res.json({
    message: 'Plan updated successfully',
    plan
  });
});

export const deletePlan = asyncHandler(async (req, res) => {
  await prisma.plan.delete({
    where: { id: req.params.planId }
  });

  res.json({
    message: 'Plan deleted successfully'
  });
});

/**
 * Activity logs
 */
export const getActivityLogs = asyncHandler(async (req, res) => {
  const { tenantId, userId, action, page = 1, limit = 50 } = req.query;

  const where = {};
  if (tenantId) where.tenantId = tenantId;
  if (userId) where.userId = userId;
  if (action) where.action = { contains: action };

  const [logs, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      include: {
        user: {
          select: {
            email: true,
            name: true
          }
        },
        tenant: {
          select: {
            companyName: true,
            subdomain: true
          }
        }
      },
      skip: (page - 1) * limit,
      take: parseInt(limit),
      orderBy: { createdAt: 'desc' }
    }),
    prisma.activityLog.count({ where })
  ]);

  res.json({
    logs,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

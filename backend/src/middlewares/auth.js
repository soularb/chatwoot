import jwt from 'jsonwebtoken';
import { AppError } from './errorHandler.js';
import prisma from '../config/prisma.js';

/**
 * Middleware para verificar JWT token
 */
export const authenticate = async (req, res, next) => {
  try {
    // Obtener token del header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('No token provided', 401);
    }

    const token = authHeader.substring(7);

    // Verificar token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Buscar usuario
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        tenant: {
          include: {
            plan: true
          }
        }
      }
    });

    if (!user) {
      throw new AppError('User not found', 401);
    }

    if (user.status !== 'ACTIVE') {
      throw new AppError('User account is not active', 403);
    }

    // Si el usuario pertenece a un tenant, verificar que esté activo
    if (user.tenantId && user.tenant) {
      if (user.tenant.status === 'SUSPENDED') {
        throw new AppError('Tenant account is suspended', 403);
      }
      if (user.tenant.status === 'INACTIVE') {
        throw new AppError('Tenant account is inactive', 403);
      }
    }

    // Agregar usuario al request
    req.user = user;
    req.userId = user.id;
    req.userRole = user.role;

    if (user.tenantId) {
      req.tenantId = user.tenantId;
    }

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      next(new AppError('Invalid token', 401));
    } else if (error.name === 'TokenExpiredError') {
      next(new AppError('Token expired', 401));
    } else {
      next(error);
    }
  }
};

/**
 * Middleware para verificar roles
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Not authenticated', 401));
    }

    if (!roles.includes(req.user.role)) {
      return next(new AppError('Not authorized to access this resource', 403));
    }

    next();
  };
};

/**
 * Middleware para verificar que el usuario sea super admin
 */
export const requireSuperAdmin = authorize('SUPER_ADMIN');

/**
 * Middleware para verificar que el usuario sea admin (de tenant o super)
 */
export const requireAdmin = authorize('SUPER_ADMIN', 'ADMIN');

/**
 * Middleware para verificar que el usuario pertenezca al tenant de la ruta
 */
export const requireTenantAccess = async (req, res, next) => {
  try {
    const tenantId = req.params.tenantId || req.tenant?.id;

    if (!tenantId) {
      throw new AppError('Tenant ID not provided', 400);
    }

    // Super admins tienen acceso a todos los tenants
    if (req.user.role === 'SUPER_ADMIN') {
      return next();
    }

    // Verificar que el usuario pertenezca al tenant
    if (req.user.tenantId !== tenantId) {
      throw new AppError('Not authorized to access this tenant', 403);
    }

    next();
  } catch (error) {
    next(error);
  }
};

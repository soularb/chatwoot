import prisma from '../config/prisma.js';
import { logger } from '../config/logger.js';

/**
 * Middleware para identificar el tenant basado en el subdomain
 */
export const subdomainMiddleware = async (req, res, next) => {
  try {
    // Obtener el hostname completo
    const hostname = req.hostname || req.headers.host?.split(':')[0];

    if (!hostname) {
      return next();
    }

    // Extraer subdomain
    const parts = hostname.split('.');

    // En desarrollo local (localhost)
    if (hostname.includes('localhost')) {
      const subdomain = parts[0];

      if (subdomain === 'admin' || subdomain === process.env.ADMIN_SUBDOMAIN) {
        req.isAdmin = true;
        logger.debug('Admin subdomain detected (localhost)');
        return next();
      }

      if (subdomain !== 'localhost' && parts.length > 1) {
        // Es un subdominio de tenant en localhost (ej: tenant1.localhost)
        req.subdomain = subdomain;
      }
    } else {
      // En producción (ej: tenant1.tuapp.com)
      if (parts.length >= 3) {
        const subdomain = parts[0];

        if (subdomain === 'admin' || subdomain === process.env.ADMIN_SUBDOMAIN) {
          req.isAdmin = true;
          logger.debug('Admin subdomain detected (production)');
          return next();
        }

        req.subdomain = subdomain;
      }
    }

    // Si hay subdomain, buscar el tenant
    if (req.subdomain) {
      const tenant = await prisma.tenant.findUnique({
        where: { subdomain: req.subdomain },
        include: {
          plan: true,
          subscriptions: {
            where: { status: 'ACTIVE' },
            orderBy: { createdAt: 'desc' },
            take: 1
          }
        }
      });

      if (!tenant) {
        return res.status(404).json({
          error: 'Tenant not found',
          message: 'No tenant exists for this subdomain'
        });
      }

      if (tenant.status === 'SUSPENDED') {
        return res.status(403).json({
          error: 'Account suspended',
          message: 'This account has been suspended. Please contact support.'
        });
      }

      if (tenant.status === 'INACTIVE') {
        return res.status(403).json({
          error: 'Account inactive',
          message: 'This account is inactive. Please contact support.'
        });
      }

      req.tenant = tenant;
      logger.debug(`Tenant identified: ${tenant.companyName} (${tenant.subdomain})`);
    }

    next();
  } catch (error) {
    logger.error('Error in subdomain middleware:', error);
    next(error);
  }
};

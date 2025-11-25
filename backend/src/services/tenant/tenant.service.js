import prisma from '../../config/prisma.js';
import chatwootService from '../chatwoot/chatwoot.service.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middlewares/errorHandler.js';
import bcrypt from 'bcryptjs';
import { generateRandomPassword } from '../../utils/helpers.js';

class TenantService {
  /**
   * Crear un nuevo tenant con cuenta de Chatwoot
   * Este es el flujo de onboarding automático
   */
  async createTenant(data) {
    const {
      companyName,
      subdomain,
      planId,
      adminEmail,
      adminName,
      adminPassword,
      customDomain,
      timezone,
      billingEmail
    } = data;

    logger.info(`Starting tenant creation for: ${companyName}`);

    try {
      // 1. Verificar que el subdomain no exista
      const existingTenant = await prisma.tenant.findUnique({
        where: { subdomain }
      });

      if (existingTenant) {
        throw new AppError('Subdomain already exists', 409);
      }

      // 2. Verificar que el plan existe
      const plan = await prisma.plan.findUnique({
        where: { id: planId }
      });

      if (!plan) {
        throw new AppError('Plan not found', 404);
      }

      // 3. Crear Account en Chatwoot
      logger.info(`Creating Chatwoot account for: ${companyName}`);
      const chatwootAccount = await chatwootService.createAccount({
        name: companyName
      });

      // 4. Generar password si no se proporciona
      const password = adminPassword || generateRandomPassword();
      const hashedPassword = await bcrypt.hash(password, 10);

      // 5. Crear usuario admin en Chatwoot
      logger.info(`Creating Chatwoot admin user: ${adminEmail}`);
      const chatwootUser = await chatwootService.createUser(chatwootAccount.id, {
        name: adminName,
        email: adminEmail,
        password: password,
        role: 'administrator'
      });

      // 6. Crear inbox inicial (Web Widget)
      logger.info(`Creating initial inbox for account ${chatwootAccount.id}`);
      const inbox = await chatwootService.createInbox(chatwootAccount.id, {
        name: 'Chat Web',
        channel: {
          type: 'web_widget',
          website_url: customDomain || `https://${subdomain}.tuapp.com`,
          welcome_title: `Bienvenido a ${companyName}`,
          welcome_tagline: '¿En qué podemos ayudarte?',
          widget_color: '#1f93ff'
        }
      });

      // 7. Configurar webhook para recibir eventos
      const webhookUrl = `${process.env.APP_URL}/webhooks/chatwoot/${chatwootAccount.id}`;
      try {
        await chatwootService.createWebhook(chatwootAccount.id, {
          url: webhookUrl,
          subscriptions: [
            'conversation_created',
            'conversation_updated',
            'message_created',
            'message_updated'
          ]
        });
        logger.info(`Webhook configured for account ${chatwootAccount.id}`);
      } catch (webhookError) {
        logger.warn(`Failed to create webhook: ${webhookError.message}`);
        // No bloqueamos la creación si falla el webhook
      }

      // 8. Calcular fecha de fin del trial
      const trialEndDate = new Date();
      trialEndDate.setDate(trialEndDate.getDate() + plan.trialDays);

      // 9. Crear tenant en nuestra DB
      const tenant = await prisma.tenant.create({
        data: {
          companyName,
          subdomain,
          chatwootAccountId: chatwootAccount.id,
          planId,
          customDomain,
          timezone: timezone || 'UTC',
          billingEmail: billingEmail || adminEmail,
          status: 'TRIAL',
          settings: {
            inboxId: inbox.id,
            widgetToken: inbox.web_widget?.website_token
          },
          users: {
            create: {
              email: adminEmail,
              name: adminName,
              password: hashedPassword,
              role: 'ADMIN',
              chatwootUserId: chatwootUser.id,
              status: 'ACTIVE',
              emailVerified: true,
              emailVerifiedAt: new Date()
            }
          },
          subscriptions: {
            create: {
              planId,
              status: 'TRIAL',
              startDate: new Date(),
              trialEndDate,
              autoRenew: true
            }
          }
        },
        include: {
          plan: true,
          users: true,
          subscriptions: true
        }
      });

      logger.info(`Tenant created successfully: ${tenant.id} - ${companyName}`);

      return {
        tenant,
        credentials: {
          email: adminEmail,
          password: adminPassword ? null : password, // Solo devolver si fue autogenerado
          subdomain,
          loginUrl: `https://${subdomain}.tuapp.com/login`
        }
      };
    } catch (error) {
      logger.error('Error creating tenant:', error);

      // Si ya se creó la cuenta en Chatwoot pero falló después, intentar limpiar
      if (error.chatwootAccountId) {
        try {
          await chatwootService.deleteAccount(error.chatwootAccountId);
          logger.info(`Cleaned up Chatwoot account: ${error.chatwootAccountId}`);
        } catch (cleanupError) {
          logger.error('Error cleaning up Chatwoot account:', cleanupError);
        }
      }

      throw error;
    }
  }

  /**
   * Obtener tenant por ID
   */
  async getTenant(tenantId) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        plan: true,
        users: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            status: true,
            createdAt: true
          }
        },
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    });

    if (!tenant) {
      throw new AppError('Tenant not found', 404);
    }

    return tenant;
  }

  /**
   * Listar todos los tenants (para admin)
   */
  async listTenants(filters = {}) {
    const { status, planId, search, page = 1, limit = 20 } = filters;

    const where = {};

    if (status) {
      where.status = status;
    }

    if (planId) {
      where.planId = planId;
    }

    if (search) {
      where.OR = [
        { companyName: { contains: search, mode: 'insensitive' } },
        { subdomain: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [tenants, total] = await Promise.all([
      prisma.tenant.findMany({
        where,
        include: {
          plan: true,
          subscriptions: {
            where: { status: 'ACTIVE' },
            take: 1
          },
          _count: {
            select: {
              users: true
            }
          }
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.tenant.count({ where })
    ]);

    return {
      data: tenants,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Actualizar tenant
   */
  async updateTenant(tenantId, data) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId }
    });

    if (!tenant) {
      throw new AppError('Tenant not found', 404);
    }

    // Si se actualiza el nombre, también actualizar en Chatwoot
    if (data.companyName && data.companyName !== tenant.companyName) {
      await chatwootService.updateAccount(tenant.chatwootAccountId, {
        name: data.companyName
      });
    }

    const updated = await prisma.tenant.update({
      where: { id: tenantId },
      data,
      include: {
        plan: true,
        users: true
      }
    });

    logger.info(`Tenant updated: ${tenantId}`);
    return updated;
  }

  /**
   * Suspender tenant
   */
  async suspendTenant(tenantId, reason) {
    const tenant = await this.getTenant(tenantId);

    const updated = await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        status: 'SUSPENDED'
      }
    });

    // Log de actividad
    await prisma.activityLog.create({
      data: {
        tenantId,
        action: 'tenant.suspended',
        entity: 'tenant',
        entityId: tenantId,
        metadata: { reason }
      }
    });

    logger.info(`Tenant suspended: ${tenantId} - Reason: ${reason}`);
    return updated;
  }

  /**
   * Reactivar tenant
   */
  async reactivateTenant(tenantId) {
    const updated = await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        status: 'ACTIVE'
      }
    });

    await prisma.activityLog.create({
      data: {
        tenantId,
        action: 'tenant.reactivated',
        entity: 'tenant',
        entityId: tenantId
      }
    });

    logger.info(`Tenant reactivated: ${tenantId}`);
    return updated;
  }

  /**
   * Eliminar tenant (soft delete)
   */
  async deleteTenant(tenantId) {
    const tenant = await this.getTenant(tenantId);

    // Eliminar cuenta de Chatwoot
    try {
      await chatwootService.deleteAccount(tenant.chatwootAccountId);
      logger.info(`Chatwoot account deleted: ${tenant.chatwootAccountId}`);
    } catch (error) {
      logger.error(`Error deleting Chatwoot account: ${error.message}`);
      // Continuamos con la eliminación en nuestra DB
    }

    // Eliminar de nuestra DB
    await prisma.tenant.delete({
      where: { id: tenantId }
    });

    logger.info(`Tenant deleted: ${tenantId}`);
    return { success: true };
  }

  /**
   * Obtener estadísticas del tenant
   */
  async getTenantStats(tenantId) {
    const tenant = await this.getTenant(tenantId);

    // Obtener stats de Chatwoot
    const [conversations, contacts, reports] = await Promise.all([
      chatwootService.getConversations(tenant.chatwootAccountId, {
        status: 'open'
      }),
      chatwootService.getContacts(tenant.chatwootAccountId),
      chatwootService.getReportsSummary(tenant.chatwootAccountId, {
        since: Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60 // Last 30 days
      })
    ]);

    return {
      openConversations: conversations?.length || 0,
      totalContacts: contacts?.length || 0,
      reports: reports || {}
    };
  }
}

export default new TenantService();

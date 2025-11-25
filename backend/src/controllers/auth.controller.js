import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../config/prisma.js';
import { AppError, asyncHandler } from '../middlewares/errorHandler.js';
import { logger } from '../config/logger.js';
import { omitSensitiveFields } from '../utils/helpers.js';

/**
 * Login
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Validar campos
  if (!email || !password) {
    throw new AppError('Email and password are required', 400);
  }

  // Buscar usuario
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      tenant: {
        include: {
          plan: true
        }
      }
    }
  });

  if (!user) {
    throw new AppError('Invalid credentials', 401);
  }

  // Verificar password
  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    throw new AppError('Invalid credentials', 401);
  }

  // Verificar estado del usuario
  if (user.status !== 'ACTIVE') {
    throw new AppError('User account is not active', 403);
  }

  // Si el usuario pertenece a un tenant, verificar que esté activo
  if (user.tenantId && user.tenant) {
    if (user.tenant.status === 'SUSPENDED') {
      throw new AppError('Account suspended. Please contact support.', 403);
    }
    if (user.tenant.status === 'INACTIVE') {
      throw new AppError('Account inactive. Please contact support.', 403);
    }
  }

  // Generar JWT
  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      chatwootAccountId: user.tenant?.chatwootAccountId
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  // Actualizar último login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLogin: new Date() }
  });

  // Log de actividad
  await prisma.activityLog.create({
    data: {
      userId: user.id,
      tenantId: user.tenantId,
      action: 'user.login',
      entity: 'user',
      entityId: user.id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    }
  });

  logger.info(`User logged in: ${user.email}`);

  res.json({
    message: 'Login successful',
    token,
    user: omitSensitiveFields(user, ['password'])
  });
});

/**
 * Register (solo para super admins)
 */
export const register = asyncHandler(async (req, res) => {
  const { email, password, name, role = 'USER' } = req.body;

  // Validar campos
  if (!email || !password || !name) {
    throw new AppError('Email, password, and name are required', 400);
  }

  // Verificar si el usuario ya existe
  const existingUser = await prisma.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    throw new AppError('User already exists', 409);
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Crear usuario
  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
      role,
      status: 'ACTIVE'
    }
  });

  logger.info(`User registered: ${user.email}`);

  res.status(201).json({
    message: 'User registered successfully',
    user: omitSensitiveFields(user, ['password'])
  });
});

/**
 * Get current user
 */
export const me = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    include: {
      tenant: {
        include: {
          plan: true,
          subscriptions: {
            where: { status: 'ACTIVE' },
            take: 1
          }
        }
      }
    }
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  res.json({
    user: omitSensitiveFields(user, ['password'])
  });
});

/**
 * Update profile
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, avatar } = req.body;

  const user = await prisma.user.update({
    where: { id: req.userId },
    data: {
      ...(name && { name }),
      ...(phone && { phone }),
      ...(avatar && { avatar })
    }
  });

  logger.info(`User profile updated: ${user.email}`);

  res.json({
    message: 'Profile updated successfully',
    user: omitSensitiveFields(user, ['password'])
  });
});

/**
 * Change password
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new AppError('Current password and new password are required', 400);
  }

  // Buscar usuario
  const user = await prisma.user.findUnique({
    where: { id: req.userId }
  });

  // Verificar password actual
  const isPasswordValid = await bcrypt.compare(currentPassword, user.password);

  if (!isPasswordValid) {
    throw new AppError('Current password is incorrect', 401);
  }

  // Hash nuevo password
  const hashedPassword = await bcrypt.hash(newPassword, 10);

  // Actualizar
  await prisma.user.update({
    where: { id: req.userId },
    data: { password: hashedPassword }
  });

  logger.info(`Password changed for user: ${user.email}`);

  res.json({
    message: 'Password changed successfully'
  });
});

/**
 * Logout (para invalidar el token del lado del cliente)
 */
export const logout = asyncHandler(async (req, res) => {
  // Log de actividad
  await prisma.activityLog.create({
    data: {
      userId: req.userId,
      tenantId: req.tenantId,
      action: 'user.logout',
      entity: 'user',
      entityId: req.userId,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    }
  });

  logger.info(`User logged out: ${req.user.email}`);

  res.json({
    message: 'Logout successful'
  });
});

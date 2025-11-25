import express from 'express';
import {
  login,
  register,
  me,
  updateProfile,
  changePassword,
  logout
} from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { authLimiter } from '../config/rateLimiter.js';

const router = express.Router();

// Public routes
router.post('/login', authLimiter, login);
router.post('/register', authLimiter, register);

// Protected routes
router.use(authenticate);
router.get('/me', me);
router.patch('/profile', updateProfile);
router.post('/change-password', changePassword);
router.post('/logout', logout);

export default router;

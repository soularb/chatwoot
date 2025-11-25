import crypto from 'crypto';

/**
 * Generar password aleatorio
 */
export const generateRandomPassword = (length = 16) => {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';

  for (let i = 0; i < length; i++) {
    const randomIndex = crypto.randomInt(0, charset.length);
    password += charset[randomIndex];
  }

  return password;
};

/**
 * Generar API key
 */
export const generateApiKey = () => {
  return `sk_${crypto.randomBytes(32).toString('hex')}`;
};

/**
 * Validar subdomain
 */
export const isValidSubdomain = (subdomain) => {
  const regex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  return regex.test(subdomain) && subdomain.length >= 3 && subdomain.length <= 63;
};

/**
 * Sanitizar subdomain
 */
export const sanitizeSubdomain = (subdomain) => {
  return subdomain
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/--+/g, '-')
    .replace(/^-|-$/g, '');
};

/**
 * Formatear fecha
 */
export const formatDate = (date, format = 'YYYY-MM-DD') => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');

  return format
    .replace('YYYY', year)
    .replace('MM', month)
    .replace('DD', day);
};

/**
 * Generar invoice number
 */
export const generateInvoiceNumber = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const random = crypto.randomInt(1000, 9999);

  return `INV-${year}${month}-${random}`;
};

/**
 * Calcular próxima fecha de facturación
 */
export const calculateNextBillingDate = (startDate, billingCycle) => {
  const date = new Date(startDate);

  switch (billingCycle) {
    case 'MONTHLY':
      date.setMonth(date.getMonth() + 1);
      break;
    case 'QUARTERLY':
      date.setMonth(date.getMonth() + 3);
      break;
    case 'YEARLY':
      date.setFullYear(date.getFullYear() + 1);
      break;
    default:
      date.setMonth(date.getMonth() + 1);
  }

  return date;
};

/**
 * Validar email
 */
export const isValidEmail = (email) => {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email);
};

/**
 * Omitir campos sensibles de objetos
 */
export const omitSensitiveFields = (obj, fields = ['password', 'accessToken']) => {
  const result = { ...obj };
  fields.forEach(field => delete result[field]);
  return result;
};

/**
 * Paginar resultados
 */
export const paginate = (page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  return { skip, take: limit };
};

/**
 * Calcular metadata de paginación
 */
export const getPaginationMeta = (total, page, limit) => {
  return {
    total,
    page: parseInt(page),
    limit: parseInt(limit),
    pages: Math.ceil(total / limit),
    hasNext: page * limit < total,
    hasPrev: page > 1
  };
};

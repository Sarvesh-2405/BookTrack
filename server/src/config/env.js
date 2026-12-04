require('dotenv').config();

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || 'booktrack-dev-secret-change-in-production';

if (
  nodeEnv === 'production' &&
  (!process.env.JWT_SECRET ||
    jwtSecret === 'booktrack-dev-secret-change-in-production' ||
    jwtSecret.includes('replace-with-a-strong'))
) {
  throw new Error('JWT_SECRET must be set to a strong unique secret in production.');
}

const rawClientUrls = process.env.CLIENT_URL || 'http://localhost:5173';
const allowedOrigins = rawClientUrls
  .split(',')
  .map((u) => u.trim())
  .filter(Boolean);

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  clientUrl: rawClientUrls,
  allowedOrigins,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB) || 5,
};

module.exports = env;

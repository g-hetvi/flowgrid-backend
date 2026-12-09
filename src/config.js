import 'dotenv/config';
export const config = {
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT || 8080),
  mongoUrl: process.env.MONGO_URL || 'mongodb://localhost:27017/flowgrid',
  mongoDb: process.env.MONGO_DB || 'flowgrid',
  rabbitUrl: process.env.RABBIT_URL,
  rabbitManagement: process.env.RABBIT_MANAGEMENT_URL || 'http://127.0.0.1:15672',
  rabbitUser: process.env.RABBIT_USER,
  rabbitPassword: process.env.RABBIT_PASSWORD,
  corsOrigins: [...(process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174').split(',').map(s => s.trim()), ...(! (process.env.NODE_ENV === 'production') ? [`http://localhost:${process.env.PORT || 8080}`, `http://127.0.0.1:${process.env.PORT || 8080}`] : [])],
  sessionHours: Number(process.env.SESSION_HOURS || 12),
  production: process.env.NODE_ENV === 'production',
  resetUrl: process.env.RESET_URL || 'http://localhost:5173/reset-password',
};

import { registerAs } from '@nestjs/config';

const parsePositiveInt = (
  raw: string | undefined,
  fallback: number,
): number => {
  const parsed = Number.parseInt(raw || '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseNonNegativeInt = (
  raw: string | undefined,
  fallback: number,
): number => {
  const parsed = Number.parseInt(raw || '', 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

export default registerAs('redis', () => ({
  host: process.env.REDIS_HOST || 'localhost',
  port: parsePositiveInt(process.env.REDIS_PORT, 6379),
  password: process.env.REDIS_PASSWORD || '',
  db: parseNonNegativeInt(process.env.REDIS_DB, 0),
  keyPrefix: process.env.REDIS_KEY_PREFIX || 'fitmate:',

  // OTP 관련 설정
  otp: {
    ttl: parsePositiveInt(process.env.OTP_TTL, 300), // 5분
    prefix: 'otp:',
    rateLimitPrefix: 'rate_limit:',
    rateLimitWindow: parsePositiveInt(process.env.RATE_LIMIT_WINDOW, 3600000), // 1시간
    maxAttempts: parsePositiveInt(process.env.MAX_OTP_ATTEMPTS, 5), // 1시간에 최대 5회
  },
}));

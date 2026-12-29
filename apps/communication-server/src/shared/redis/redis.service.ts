import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private redis: Redis;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    const redisConfig = this.configService.get('redis');

    this.redis = new Redis({
      host: redisConfig.host,
      port: redisConfig.port,
      password: redisConfig.password || undefined,
      db: redisConfig.db,
      keyPrefix: redisConfig.keyPrefix,
      maxRetriesPerRequest: 3,
    });

    this.redis.on('error', (error) => {
      this.logger.error('Redis connection error.', error);
    });

    this.redis.on('connect', () => {
      this.logger.log('Redis connected successfully.');
    });

    this.redis.on('ready', () => {
      this.logger.log('Redis ready for commands.');
    });
  }

  async onModuleDestroy() {
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        this.redis.disconnect();
      }
    }
  }

  getClient(): Redis {
    return this.redis;
  }

  // OTP 저장
  async setOtp(phone: string, code: string, ttl: number = 300): Promise<void> {
    const otpConfig = this.configService.get('redis.otp');
    const key = `${otpConfig.prefix}${phone}`;
    await this.redis.setex(key, ttl, code);
  }

  // OTP 조회
  async getOtp(phone: string): Promise<string | null> {
    const otpConfig = this.configService.get('redis.otp');
    const key = `${otpConfig.prefix}${phone}`;
    return await this.redis.get(key);
  }

  // OTP 삭제 (삭제된 키 수 반환: 원자적 일회성 검증용)
  async deleteOtp(phone: string): Promise<number> {
    const otpConfig = this.configService.get('redis.otp');
    const key = `${otpConfig.prefix}${phone}`;
    return await this.redis.del(key);
  }

  // 원자적 레이트 리밋 소비 (INCR 우선으로 TOCTOU 레이스 방지)
  async consumeRateLimit(
    phone: string,
    windowMs: number = 3600000,
  ): Promise<{ allowed: boolean; remainingTime?: number }> {
    const otpConfig = this.configService.get('redis.otp');
    const rateLimitKey = `${otpConfig.rateLimitPrefix}${phone}`;
    const windowSeconds = Math.ceil(windowMs / 1000);

    const count = await this.redis.incr(rateLimitKey);
    let ttl = await this.redis.ttl(rateLimitKey);
    if (count === 1 || ttl === -1) {
      await this.redis.expire(rateLimitKey, windowSeconds);
      ttl = windowSeconds;
    }

    if (count > otpConfig.maxAttempts) {
      return { allowed: false, remainingTime: Math.max(1, ttl) };
    }

    return { allowed: true };
  }

  // 레이트 리밋 체크
  async checkRateLimit(
    phone: string,
  ): Promise<{ allowed: boolean; remainingTime?: number }> {
    const otpConfig = this.configService.get('redis.otp');
    const rateLimitKey = `${otpConfig.rateLimitPrefix}${phone}`;

    const attempts = await this.redis.get(rateLimitKey);
    if (!attempts) {
      return { allowed: true };
    }

    const attemptCount = parseInt(attempts);
    if (attemptCount >= otpConfig.maxAttempts) {
      const ttl = await this.redis.ttl(rateLimitKey);
      return { allowed: false, remainingTime: ttl };
    }

    return { allowed: true };
  }

  // OTP 검증 실패 횟수 증가
  async incrementOtpVerifyFailures(
    phone: string,
    ttlSeconds: number = 300,
  ): Promise<number> {
    const key = `otp_verify_fail:${phone}`;
    const count = await this.redis.incr(key);
    const ttl = await this.redis.ttl(key);
    if (count === 1 || ttl === -1) {
      await this.redis.expire(key, ttlSeconds);
    }
    return count;
  }

  // OTP 검증 실패 횟수 초기화
  async clearOtpVerifyFailures(phone: string): Promise<void> {
    await this.redis.del(`otp_verify_fail:${phone}`);
  }

  // 레이트 리밋 증가 (고정 윈도우, 누락된 TTL 자가 복구)
  async incrementRateLimit(
    phone: string,
    windowMs: number = 3600000,
  ): Promise<void> {
    const otpConfig = this.configService.get('redis.otp');
    const rateLimitKey = `${otpConfig.rateLimitPrefix}${phone}`;

    const count = await this.redis.incr(rateLimitKey);
    const ttl = await this.redis.ttl(rateLimitKey);
    if (count === 1 || ttl === -1) {
      await this.redis.expire(rateLimitKey, Math.ceil(windowMs / 1000));
    }
  }

  // 만료된 키 정리 (비블로킹 SCAN 사용, keyPrefix 중복 적용 방지)
  async cleanupExpiredKeys(): Promise<number> {
    const redisConfig = this.configService.get('redis');
    const keyPrefix = redisConfig?.keyPrefix || '';
    const otpPrefix = redisConfig?.otp?.prefix || 'otp:';
    const matchPattern = `${keyPrefix}${otpPrefix}*`;

    let cursor = '0';
    let deletedCount = 0;

    do {
      const [nextCursor, rawKeys] = await this.redis.scan(
        cursor,
        'MATCH',
        matchPattern,
        'COUNT',
        100,
      );
      cursor = nextCursor;

      const expiredKeys: string[] = [];
      for (const rawKey of rawKeys) {
        const key =
          keyPrefix && rawKey.startsWith(keyPrefix)
            ? rawKey.slice(keyPrefix.length)
            : rawKey;
        const ttl = await this.redis.ttl(key);
        if (ttl <= 0) {
          expiredKeys.push(key);
        }
      }

      if (expiredKeys.length > 0) {
        await this.redis.del(...expiredKeys);
        deletedCount += expiredKeys.length;
      }
    } while (cursor !== '0');

    return deletedCount;
  }
}

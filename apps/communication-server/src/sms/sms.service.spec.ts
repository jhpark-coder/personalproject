import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { RedisService } from '../shared/redis/redis.service';
import { SmsService } from './sms.service';

describe('SmsService', () => {
  let service: SmsService;
  let redisService: {
    checkRateLimit: jest.Mock;
    setOtp: jest.Mock;
    getOtp: jest.Mock;
    deleteOtp: jest.Mock;
    incrementRateLimit: jest.Mock;
    incrementOtpVerifyFailures: jest.Mock;
    clearOtpVerifyFailures: jest.Mock;
  };

  beforeEach(async () => {
    redisService = {
      checkRateLimit: jest.fn(),
      setOtp: jest.fn(),
      getOtp: jest.fn(),
      deleteOtp: jest.fn(),
      incrementRateLimit: jest.fn(),
      incrementOtpVerifyFailures: jest.fn(),
      clearOtpVerifyFailures: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmsService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'redis.otp') {
                return { ttl: 300, rateLimitWindow: 3600000 };
              }
              return undefined;
            }),
          },
        },
        {
          provide: RedisService,
          useValue: redisService,
        },
      ],
    }).compile();

    service = module.get<SmsService>(SmsService);
  });

  it('returns rateLimited=true when OTP request exceeds rate limit', async () => {
    redisService.checkRateLimit.mockResolvedValue({
      allowed: false,
      remainingTime: 120,
    });

    const result = await service.requestOtp('+821012345678');

    expect(result.success).toBe(false);
    expect(result.rateLimited).toBe(true);
    expect(redisService.setOtp).not.toHaveBeenCalled();
  });

  it('verifies valid OTP and clears failure counter', async () => {
    redisService.getOtp.mockResolvedValue('654321');

    const result = await service.verifyOtp('+821012345678', '654321');

    expect(result.success).toBe(true);
    expect(redisService.deleteOtp).toHaveBeenCalledWith('+821012345678');
    expect(redisService.clearOtpVerifyFailures).toHaveBeenCalledWith(
      '+821012345678',
    );
  });

  it('locks and deletes OTP after 5 failed verification attempts', async () => {
    redisService.getOtp.mockResolvedValue('654321');
    redisService.incrementOtpVerifyFailures.mockResolvedValue(5);

    const result = await service.verifyOtp('+821012345678', '000000');

    expect(result.success).toBe(false);
    expect(result.locked).toBe(true);
    expect(redisService.deleteOtp).toHaveBeenCalledWith('+821012345678');
    expect(redisService.clearOtpVerifyFailures).toHaveBeenCalledWith(
      '+821012345678',
    );
  });
});

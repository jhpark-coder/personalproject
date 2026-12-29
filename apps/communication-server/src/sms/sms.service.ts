import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomInt, timingSafeEqual } from 'node:crypto';
import * as twilio from 'twilio';
import { RedisService } from '../shared/redis/redis.service';

const MAX_OTP_VERIFY_ATTEMPTS = 5;

@Injectable()
export class SmsService implements OnModuleInit {
  private readonly logger = new Logger(SmsService.name);
  private client?: twilio.Twilio;

  constructor(
    private configService: ConfigService,
    private redisService: RedisService,
  ) {}

  async onModuleInit() {
    this.initializeTwilioClient();
  }

  private initializeTwilioClient() {
    try {
      const accountSid =
        this.configService.get<string>('TWILIO_ACCOUNT_SID') ||
        this.configService.get<string>('development.twilio.accountSid');
      const authToken =
        this.configService.get<string>('TWILIO_AUTH_TOKEN') ||
        this.configService.get<string>('development.twilio.authToken');
      const phoneNumber =
        this.configService.get<string>('TWILIO_PHONE_NUMBER') ||
        this.configService.get<string>('development.twilio.phoneNumber');

      this.logger.log(
        `Twilio configuration: accountSid=${Boolean(accountSid)}, authToken=${Boolean(authToken)}, phoneNumber=${Boolean(phoneNumber)}`,
      );

      if (!accountSid || !authToken) {
        this.logger.warn('Twilio credentials are not configured.');
        return;
      }

      this.client = twilio(accountSid, authToken);
      this.logger.log('Twilio client initialized.');
    } catch (error) {
      this.logger.error(
        'Failed to initialize Twilio client.',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  async sendSms(to: string, message: string): Promise<boolean> {
    try {
      if (!this.client) {
        this.logger.error('Twilio client is not initialized.');
        return false;
      }

      const from =
        this.configService.get<string>('TWILIO_PHONE_NUMBER') ||
        this.configService.get<string>('development.twilio.phoneNumber');

      if (!from) {
        this.logger.error('Twilio phone number is not configured.');
        return false;
      }

      this.logger.log(
        `Sending SMS: to=${this.maskPhone(to)}, from=${this.maskPhone(from)}, messageLength=${message.length}`,
      );

      const result = await this.client.messages.create({
        body: message,
        from,
        to,
      });

      this.logger.log(
        `SMS sent successfully: sidReceived=${Boolean(result.sid)}`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        'SMS sending failed.',
        error instanceof Error ? error.stack : undefined,
      );
      return false;
    }
  }

  async sendWorkoutRecommendation(
    to: string,
    workout: string,
  ): Promise<boolean> {
    const message = `[FitMate] Today workout recommendation: ${workout}`;
    return this.sendSms(to, message);
  }

  async sendCustomMessage(to: string, message: string): Promise<boolean> {
    const formattedMessage = `[FitMate] ${message}`;
    return this.sendSms(to, formattedMessage);
  }

  private generateOtp(): string {
    return randomInt(100000, 1000000).toString();
  }

  private safeCompareOtp(expected: string, actual: string): boolean {
    const expectedBuf = Buffer.from(expected, 'utf8');
    const actualBuf = Buffer.from(actual, 'utf8');
    if (expectedBuf.length !== actualBuf.length) {
      return false;
    }
    return timingSafeEqual(expectedBuf, actualBuf);
  }

  private normalizePhoneKey(phone: string): string {
    return String(phone)
      .trim()
      .replace(/[\s\-().]/g, '');
  }

  private isValidE164(phone: string): boolean {
    return /^\+[1-9]\d{7,14}$/.test(phone);
  }

  async requestOtp(phone: string): Promise<{
    success: boolean;
    message?: string;
    rateLimited?: boolean;
    invalidPhone?: boolean;
  }> {
    try {
      const normalizedPhone = this.normalizePhoneKey(phone);
      if (!this.isValidE164(normalizedPhone)) {
        return {
          success: false,
          invalidPhone: true,
          message:
            'Invalid phone number format. Use E.164 format (e.g. +821012345678).',
        };
      }

      const otpConfig = this.configService.get<{
        ttl: number;
        rateLimitWindow: number;
      }>('redis.otp') ?? { ttl: 300, rateLimitWindow: 3600000 };

      const rateLimitCheck = await this.redisService.consumeRateLimit(
        normalizedPhone,
        otpConfig.rateLimitWindow,
      );
      if (!rateLimitCheck.allowed) {
        const remainingMinutes = Math.max(
          1,
          Math.ceil((rateLimitCheck.remainingTime || 0) / 60),
        );
        return {
          success: false,
          rateLimited: true,
          message: `Too many requests. Try again in ${remainingMinutes} minutes.`,
        };
      }

      const otp = this.generateOtp();

      await this.redisService.setOtp(normalizedPhone, otp, otpConfig.ttl);
      await this.redisService.clearOtpVerifyFailures(normalizedPhone);

      const smsResult = await this.sendSms(
        normalizedPhone,
        `[FitMate] Verification code: ${otp}`,
      );

      if (smsResult) {
        this.logger.log(`OTP sent: phone=${this.maskPhone(normalizedPhone)}`);
        return { success: true, message: 'Verification code sent.' };
      }

      await this.redisService.deleteOtp(normalizedPhone);
      return { success: false, message: 'SMS sending failed.' };
    } catch (error) {
      this.logger.error(
        'OTP request failed.',
        error instanceof Error ? error.stack : undefined,
      );
      return {
        success: false,
        message: 'Failed to send verification code.',
      };
    }
  }

  async verifyOtp(
    phone: string,
    code: string,
  ): Promise<{ success: boolean; message?: string; locked?: boolean }> {
    try {
      const normalizedPhone = this.normalizePhoneKey(phone);
      const storedOtp = await this.redisService.getOtp(normalizedPhone);

      if (!storedOtp) {
        return {
          success: false,
          message: 'Verification code expired. Request a new code.',
        };
      }

      if (!this.safeCompareOtp(storedOtp, String(code))) {
        const failures = await this.redisService.incrementOtpVerifyFailures(
          normalizedPhone,
          300,
        );
        if (failures >= MAX_OTP_VERIFY_ATTEMPTS) {
          await this.redisService.deleteOtp(normalizedPhone);
          await this.redisService.clearOtpVerifyFailures(normalizedPhone);
          this.logger.warn(
            `OTP locked after too many failures: phone=${this.maskPhone(phone)}`,
          );
          return {
            success: false,
            locked: true,
            message: 'Too many failed attempts. Please request a new code.',
          };
        }
        return { success: false, message: 'Invalid verification code.' };
      }

      const deleted = await this.redisService.deleteOtp(normalizedPhone);
      await this.redisService.clearOtpVerifyFailures(normalizedPhone);
      if (deleted !== 1) {
        return {
          success: false,
          message: 'Verification code already used or expired.',
        };
      }

      this.logger.log(`OTP verified: phone=${this.maskPhone(normalizedPhone)}`);
      return { success: true, message: 'Verification completed.' };
    } catch (error) {
      this.logger.error(
        'OTP verification failed.',
        error instanceof Error ? error.stack : undefined,
      );
      return {
        success: false,
        message: 'Failed to verify code.',
      };
    }
  }

  async cleanupExpiredOtps(): Promise<number> {
    return this.redisService.cleanupExpiredKeys();
  }

  private maskPhone(phone: string): string {
    const digits = String(phone || '').replace(/\D/g, '');
    if (digits.length <= 4) {
      return '***';
    }
    return `***${digits.slice(-4)}`;
  }
}

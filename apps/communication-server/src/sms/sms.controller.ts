import {
  Controller,
  Get,
  Post,
  Body,
  Headers,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { SmsService } from './sms.service';
import { JwtAuthService } from '../shared/auth/jwt-auth.service';

@Controller('sms')
export class SmsController {
  constructor(
    private readonly smsService: SmsService,
    private readonly jwtAuthService: JwtAuthService,
  ) {}

  /**
   * 기본 SMS 발송
   */
  @Post('send')
  async sendSms(
    @Body() body: { to: string; message: string },
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    this.jwtAuthService.requireAdmin(authorization, cookie);
    try {
      const to = body?.to;
      const message = body?.message;

      if (
        typeof to !== 'string' ||
        !to.trim() ||
        typeof message !== 'string' ||
        !message.trim()
      ) {
        throw new HttpException(
          '전화번호와 메시지가 필요합니다.',
          HttpStatus.BAD_REQUEST,
        );
      }

      const result = await this.smsService.sendSms(to, message);

      if (result) {
        return { success: true, message: 'SMS가 성공적으로 발송되었습니다.' };
      } else {
        throw new HttpException(
          'SMS 발송에 실패했습니다.',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        'SMS 발송 중 오류가 발생했습니다.',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 운동 추천 SMS 발송
   */
  @Post('workout-recommendation')
  async sendWorkoutRecommendation(
    @Body() body: { to?: unknown; workout?: unknown },
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    this.jwtAuthService.requireAdmin(authorization, cookie);
    try {
      const to = body?.to;
      const workout = body?.workout;

      if (
        typeof to !== 'string' ||
        !to.trim() ||
        typeof workout !== 'string' ||
        !workout.trim()
      ) {
        throw new HttpException(
          '전화번호와 운동 정보가 필요합니다.',
          HttpStatus.BAD_REQUEST,
        );
      }

      const result = await this.smsService.sendWorkoutRecommendation(
        to,
        workout,
      );

      if (result) {
        return {
          success: true,
          message: '운동 추천 SMS가 성공적으로 발송되었습니다.',
        };
      } else {
        throw new HttpException(
          '운동 추천 SMS 발송에 실패했습니다.',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        '운동 추천 SMS 발송 중 오류가 발생했습니다.',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * 맞춤형 메시지 발송
   */
  @Post('custom')
  async sendCustomMessage(
    @Body() body: { to?: unknown; message?: unknown },
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    this.jwtAuthService.requireAdmin(authorization, cookie);
    try {
      const to = body?.to;
      const message = body?.message;

      if (
        typeof to !== 'string' ||
        !to.trim() ||
        typeof message !== 'string' ||
        !message.trim()
      ) {
        throw new HttpException(
          '전화번호와 메시지가 필요합니다.',
          HttpStatus.BAD_REQUEST,
        );
      }

      const result = await this.smsService.sendCustomMessage(to, message);

      if (result) {
        return {
          success: true,
          message: '맞춤형 SMS가 성공적으로 발송되었습니다.',
        };
      } else {
        throw new HttpException(
          '맞춤형 SMS 발송에 실패했습니다.',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        '맞춤형 SMS 발송 중 오류가 발생했습니다.',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * SMS 서비스 상태 확인
   */
  @Get('health')
  @Post('health')
  async healthCheck() {
    return {
      success: true,
      message: 'SMS 서비스가 정상적으로 작동 중입니다.',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * OTP 인증 코드 요청
   */
  @Post('request-otp')
  async requestOtp(@Body() body: { phone?: unknown }) {
    try {
      const phone = body?.phone;

      if (typeof phone !== 'string' || !phone.trim()) {
        throw new HttpException(
          '전화번호가 필요합니다.',
          HttpStatus.BAD_REQUEST,
        );
      }

      const result = await this.smsService.requestOtp(phone);

      if (result.success) {
        return {
          success: true,
          message: '인증 코드가 발송되었습니다.',
          expiresIn: 300, // 5분
        };
      } else if (result.invalidPhone) {
        throw new HttpException(
          result.message || '올바른 전화번호 형식이 아닙니다.',
          HttpStatus.BAD_REQUEST,
        );
      } else if (result.rateLimited) {
        throw new HttpException(
          result.message ||
            '요청 횟수를 초과했습니다. 잠시 후 다시 시도해주세요.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      } else {
        throw new HttpException(
          result.message || '인증 코드 발송에 실패했습니다.',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        '인증 코드 발송 중 오류가 발생했습니다.',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * OTP 인증 코드 확인
   */
  @Post('verify-otp')
  async verifyOtp(@Body() body: { phone?: unknown; code?: unknown }) {
    try {
      const phone = body?.phone;
      const code = body?.code;

      if (
        typeof phone !== 'string' ||
        !phone.trim() ||
        (typeof code !== 'string' && typeof code !== 'number') ||
        !String(code).trim()
      ) {
        throw new HttpException(
          '전화번호와 인증 코드가 필요합니다.',
          HttpStatus.BAD_REQUEST,
        );
      }

      const result = await this.smsService.verifyOtp(phone, String(code));

      if (result.success) {
        return {
          success: true,
          message: '인증이 완료되었습니다.',
          verified: true,
        };
      } else if (result.locked) {
        throw new HttpException(
          result.message ||
            '인증 실패 횟수를 초과했습니다. 새 코드를 요청해주세요.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      } else {
        throw new HttpException(
          result.message || '인증 코드가 올바르지 않습니다.',
          HttpStatus.BAD_REQUEST,
        );
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        '인증 코드 확인 중 오류가 발생했습니다.',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}

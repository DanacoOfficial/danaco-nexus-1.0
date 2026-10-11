import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserTokenGuard } from '../service-auth.js';
import { type CaptchaSettings, CaptchaService } from './captcha.service.js';

/** Whether creating a mailbox needs a captcha token, and the public key of the widget (ADR-0094). */
@ApiTags('me')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/captcha')
export class MyCaptchaController {
  constructor(private readonly captcha: CaptchaService) {}

  @Get()
  settings(): CaptchaSettings {
    return this.captcha.settings();
  }
}

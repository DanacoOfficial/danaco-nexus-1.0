import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ServiceTokenGuard } from '../service-auth.js';
import { type MonitoringSnapshot, MonitoringService } from './monitoring.service.js';

@ApiTags('monitoring')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1/monitoring')
export class MonitoringController {
  constructor(private readonly monitoring: MonitoringService) {}

  @Get()
  snapshot(): Promise<MonitoringSnapshot> {
    return this.monitoring.snapshot();
  }
}

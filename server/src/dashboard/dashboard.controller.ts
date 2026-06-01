import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  summary(@CurrentUser() user?: JwtPayload) {
    return this.dashboardService.summary(user);
  }

  @Get('recent-records')
  recentRecords(@CurrentUser() user?: JwtPayload) {
    return this.dashboardService.recentRecords(user);
  }
}

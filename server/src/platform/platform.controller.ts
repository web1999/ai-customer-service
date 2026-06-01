import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import { PlatformService } from './platform.service';

@Controller('platform')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('tenants')
  listTenants(@Query() query: { page?: number; pageSize?: number; keyword?: string; status?: number }) {
    return this.platformService.listTenants(query);
  }

  @Get('tenants/:id')
  tenantDetail(@Param('id') id: string) {
    return this.platformService.tenantDetail(id);
  }

  @Post('tenants')
  createTenant(@Body() dto: any) {
    return this.platformService.createTenant(dto);
  }

  @Patch('tenants/:id')
  updateTenant(@Param('id') id: string, @Body() dto: any) {
    return this.platformService.updateTenant(id, dto);
  }

  @Get('tenants/:id/chat-records/summary')
  tenantChatRecordSummary(@Param('id') id: string) {
    return this.platformService.tenantChatRecordSummary(id);
  }

  @Get('plans')
  listPlans() {
    return this.platformService.listPlans();
  }

  @Patch('plans/:id')
  updatePlan(@Param('id') id: string, @Body() dto: any) {
    return this.platformService.updatePlan(id, dto);
  }
}

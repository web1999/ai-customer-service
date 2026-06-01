import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { SettingsService } from './settings.service';

@Controller('settings')
@UseGuards(JwtAuthGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  detail(@CurrentUser() user?: JwtPayload) {
    return this.settingsService.detail(user);
  }

  @Patch()
  update(@Body() dto: UpdateSettingsDto, @CurrentUser() user?: JwtPayload) {
    return this.settingsService.update(dto, user);
  }
}

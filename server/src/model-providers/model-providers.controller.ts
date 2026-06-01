import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { CreateModelConfigDto } from './dto/create-model-config.dto';
import { QueryModelConfigDto } from './dto/query-model-config.dto';
import { UpdateModelConfigDto } from './dto/update-model-config.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { ModelProvidersService } from './model-providers.service';

@Controller('model-configs')
@UseGuards(JwtAuthGuard)
export class ModelProvidersController {
  constructor(private readonly modelProvidersService: ModelProvidersService) {}

  @Get()
  list(@Query() query: QueryModelConfigDto, @CurrentUser() user?: JwtPayload) {
    return this.modelProvidersService.list(query, user);
  }

  @Get(':id')
  detail(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.modelProvidersService.detail(id, user);
  }

  @Post()
  create(@Body() dto: CreateModelConfigDto, @CurrentUser() user?: JwtPayload) {
    return this.modelProvidersService.create(dto, user);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateModelConfigDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.modelProvidersService.update(id, dto, user);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateStatusDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.modelProvidersService.updateStatus(id, dto.status, user);
  }

  @Patch(':id/default')
  setDefault(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.modelProvidersService.setDefault(id, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.modelProvidersService.remove(id, user);
  }
}

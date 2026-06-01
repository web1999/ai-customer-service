import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { JwtPayload } from '../common/types/jwt-payload.type';
import { CreateKnowledgeBaseDto } from './dto/create-knowledge-base.dto';
import { CreateKnowledgeCategoryDto } from './dto/create-knowledge-category.dto';
import { CreateKnowledgeFaqDto } from './dto/create-knowledge-faq.dto';
import { QueryKnowledgeBaseDto } from './dto/query-knowledge-base.dto';
import { QueryKnowledgeFaqDto } from './dto/query-knowledge-faq.dto';
import { UpdateKnowledgeBaseDto } from './dto/update-knowledge-base.dto';
import { UpdateKnowledgeCategoryDto } from './dto/update-knowledge-category.dto';
import { UpdateKnowledgeFaqDto } from './dto/update-knowledge-faq.dto';
import { UpdateKnowledgeStatusDto } from './dto/update-knowledge-status.dto';
import { KnowledgeService } from './knowledge.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class KnowledgeController {
  constructor(private readonly knowledgeService: KnowledgeService) {}

  @Get('knowledge-bases')
  listBases(@Query() query: QueryKnowledgeBaseDto, @CurrentUser() user?: JwtPayload) {
    return this.knowledgeService.listBases(query, user);
  }

  @Get('knowledge-bases/:id')
  detailBase(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.knowledgeService.detailBase(id, user);
  }

  @Post('knowledge-bases')
  createBase(@Body() dto: CreateKnowledgeBaseDto, @CurrentUser() user?: JwtPayload) {
    return this.knowledgeService.createBase(dto, user);
  }

  @Patch('knowledge-bases/:id')
  updateBase(
    @Param('id') id: string,
    @Body() dto: UpdateKnowledgeBaseDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.knowledgeService.updateBase(id, dto, user);
  }

  @Patch('knowledge-bases/:id/status')
  updateBaseStatus(
    @Param('id') id: string,
    @Body() dto: UpdateKnowledgeStatusDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.knowledgeService.updateBaseStatus(id, dto.status, user);
  }

  @Delete('knowledge-bases/:id')
  removeBase(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.knowledgeService.removeBase(id, user);
  }

  @Get('knowledge-bases/:baseId/categories')
  listCategories(@Param('baseId') baseId: string, @CurrentUser() user?: JwtPayload) {
    return this.knowledgeService.listCategories(baseId, user);
  }

  @Post('knowledge-bases/:baseId/categories')
  createCategory(
    @Param('baseId') baseId: string,
    @Body() dto: CreateKnowledgeCategoryDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.knowledgeService.createCategory(baseId, dto, user);
  }

  @Patch('knowledge-categories/:id')
  updateCategory(
    @Param('id') id: string,
    @Body() dto: UpdateKnowledgeCategoryDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.knowledgeService.updateCategory(id, dto, user);
  }

  @Patch('knowledge-categories/:id/status')
  updateCategoryStatus(
    @Param('id') id: string,
    @Body() dto: UpdateKnowledgeStatusDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.knowledgeService.updateCategoryStatus(id, dto.status, user);
  }

  @Delete('knowledge-categories/:id')
  removeCategory(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.knowledgeService.removeCategory(id, user);
  }

  @Get('knowledge-bases/:baseId/faqs')
  listFaqs(
    @Param('baseId') baseId: string,
    @Query() query: QueryKnowledgeFaqDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.knowledgeService.listFaqs(baseId, query, user);
  }

  @Post('knowledge-bases/:baseId/faqs/embeddings/rebuild')
  rebuildFaqEmbeddings(@Param('baseId') baseId: string, @CurrentUser() user?: JwtPayload) {
    return this.knowledgeService.rebuildFaqEmbeddings(baseId, user);
  }

  @Post('knowledge-bases/:baseId/faqs')
  createFaq(
    @Param('baseId') baseId: string,
    @Body() dto: CreateKnowledgeFaqDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.knowledgeService.createFaq(baseId, dto, user);
  }

  @Patch('knowledge-faqs/:id')
  updateFaq(
    @Param('id') id: string,
    @Body() dto: UpdateKnowledgeFaqDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.knowledgeService.updateFaq(id, dto, user);
  }

  @Patch('knowledge-faqs/:id/status')
  updateFaqStatus(
    @Param('id') id: string,
    @Body() dto: UpdateKnowledgeStatusDto,
    @CurrentUser() user?: JwtPayload
  ) {
    return this.knowledgeService.updateFaqStatus(id, dto.status, user);
  }

  @Delete('knowledge-faqs/:id')
  removeFaq(@Param('id') id: string, @CurrentUser() user?: JwtPayload) {
    return this.knowledgeService.removeFaq(id, user);
  }
}

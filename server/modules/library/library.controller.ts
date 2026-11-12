import { WorkspaceService } from './workspace.service';
import { SettingsDto, CollectionDto, BatchDto, BatchDeleteDto, ActivityQueryDto } from './library.dto';
import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post,
  Put, Query, Req, UnauthorizedException,
} from '@nestjs/common';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';
import type { Request } from 'express';
import {
  AiReviewDto, AssetBatchDto, AssetDto, AssetEditDto, DiscardUploadsDto,
  ErpImportDto, CoverDto, ImageAnalysisDto, ListDto, StyleDto,
} from './library.dto';
import { LibraryService } from './library.service';
import { ImageAnalysisService } from './image-analysis.service';

@Controller('api/library')
@NeedLogin()
export class LibraryController {
  constructor(
    private readonly library: LibraryService,
    private readonly workspace: WorkspaceService,
    private readonly imageAnalysis: ImageAnalysisService,
  ) {}

  private user(req: Request): string {
    const userId: string | undefined = req.userContext.userId;
    if (!userId) throw new UnauthorizedException('请登录后使用服装资料库');
    return userId;
  }

  @Get('overview')
  overview(@Req() req: Request) {return this.workspace.overview(this.user(req));}
  @Put('settings')
  settings(@Req() req: Request,@Body() body:SettingsDto){return this.workspace.saveSettings(this.user(req),body);}
  @Post('collections')
  addCollection(@Req() req:Request,@Body() body:CollectionDto){return this.workspace.saveCollection(this.user(req),undefined,body);}
  @Put('collections/:id')
  editCollection(@Req() req:Request,@Param('id',ParseUUIDPipe) id:string,@Body() body:CollectionDto){return this.workspace.saveCollection(this.user(req),id,body);}
  @Get('activities')
  activities(@Req() req:Request,@Query() query:ActivityQueryDto){return this.workspace.activities(this.user(req),query);}
  @Post('batch')
  batch(@Req() req:Request,@Body() body:BatchDto){return this.library.batch(this.user(req),body);}
  @Post('batch-delete')
  @HttpCode(200)
  batchDelete(@Req() req:Request,@Body() body:BatchDeleteDto){return this.library.deleteStyles(this.user(req),body.ids);}

  @Get('config')
  config(@Req() req: Request) { return this.library.config(this.user(req)); }

  @Get('facets')
  facets(@Req() req: Request) { return this.library.facets(this.user(req)); }

  @Get('ai-analysis/:sourceSha256')
  getImageAnalysis(
    @Req() req: Request,
    @Param('sourceSha256') sourceSha256: string,
  ) {
    this.user(req);
    return this.imageAnalysis.find(sourceSha256);
  }

  @Post('ai-analysis')
  @HttpCode(200)
  saveImageAnalysis(
    @Req() req: Request,
    @Body() body: ImageAnalysisDto,
  ) {
    return this.imageAnalysis.save(this.user(req), body);
  }

  @Post('import')
  importErp(@Req() req: Request, @Body() body: ErpImportDto) { return this.library.importErp(this.user(req), body); }

  @Get('stats')
  stats(@Req() req: Request) { return this.library.stats(this.user(req)); }

  @Post('uploads/discard')
  @HttpCode(200)
  discardUploads(@Req() req: Request, @Body() body: DiscardUploadsDto) {
    return this.library.discardUploads(this.user(req), body.filePaths);
  }

  @Get('styles')
  list(@Req() req: Request, @Query() query: ListDto) {
    return this.library.list(this.user(req), query);
  }

  @Post('styles')
  create(@Req() req: Request, @Body() body: StyleDto) {
    return this.library.create(this.user(req), body);
  }

  @Get('styles/:id')
  detail(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.library.detail(this.user(req), id);
  }

  @Get('styles/:id/assets/:assetId/prj-preview')
  prjPreview(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assetId', ParseUUIDPipe) assetId: string,
  ) {
    return this.library.prjPreview(this.user(req), id, assetId);
  }

  @Put('styles/:id')
  update(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string, @Body() body: StyleDto) {
    return this.library.update(this.user(req), id, body);
  }

  @Post('styles/:id/assets')
  attach(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string, @Body() body: AssetDto) {
    return this.library.attach(this.user(req), id, body);
  }

  @Post('styles/:id/assets/batch')
  attachBatch(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AssetBatchDto,
  ) {
    return this.library.attachBatch(this.user(req), id, body);
  }

  @Put('styles/:id/assets/:assetId')
  editAsset(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string,
    @Param('assetId', ParseUUIDPipe) assetId: string, @Body() body: AssetEditDto) {
    return this.library.editAsset(this.user(req), id, assetId, body);
  }

  @Delete('styles/:id/assets/:assetId')
  deleteAsset(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assetId', ParseUUIDPipe) assetId: string,
  ) {
    return this.library.deleteAsset(this.user(req), id, assetId);
  }

  @Delete('styles/:id')
  deleteStyle(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.library.deleteStyle(this.user(req), id);
  }

  @Put('styles/:id/assets/:assetId/ai-review')
  reviewAssetAi(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Body() body: AiReviewDto,
  ) {
    return this.library.reviewAssetAi(
      this.user(req),
      id,
      assetId,
      body,
    );
  }

  @Patch('styles/:id/cover')
  cover(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string, @Body() body: CoverDto) {
    return this.library.cover(this.user(req), id, body.assetId);
  }
}

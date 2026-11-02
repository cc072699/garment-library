import { WorkspaceService } from './workspace.service';
import { Module } from '@nestjs/common';
import { LibraryController } from './library.controller';
import { LibraryService } from './library.service';
import { ImageAnalysisService } from './image-analysis.service';
import { AssetUrlService } from './asset-url.service';

@Module({
  controllers: [LibraryController],
  providers: [
    LibraryService,
    WorkspaceService,
    ImageAnalysisService,
    AssetUrlService,
  ],
})
export class LibraryModule {}

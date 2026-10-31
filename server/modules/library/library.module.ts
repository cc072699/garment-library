import { WorkspaceService } from './workspace.service';
import { Module } from '@nestjs/common';
import { LibraryController } from './library.controller';
import { LibraryService } from './library.service';
import { ImageAnalysisService } from './image-analysis.service';

@Module({
  controllers: [LibraryController],
  providers: [LibraryService, WorkspaceService, ImageAnalysisService],
})
export class LibraryModule {}

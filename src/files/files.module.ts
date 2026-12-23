import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FilesService } from './files.service';
import { FilesController } from './files.controller';
import { UploadedFileRecord } from './entities/uploaded-file.entity';

@Module({
  imports: [TypeOrmModule.forFeature([UploadedFileRecord])],
  controllers: [FilesController],
  providers: [FilesService],
  exports: [FilesService],
})
export class FilesModule {}

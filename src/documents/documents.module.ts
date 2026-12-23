import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Certification } from 'src/users/entities/certification.entity';
import { Education } from 'src/users/entities/education.entity';
import { WorkExperience } from 'src/users/entities/work-experience.entity';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { CredentialDocument } from './entities/credential-document.entity';
import { UserDocument } from './entities/user-document.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserDocument,
      CredentialDocument,
      Education,
      WorkExperience,
      Certification,
    ]),
  ],
  controllers: [DocumentsController],
  providers: [DocumentsService],
})
export class DocumentsModule {}

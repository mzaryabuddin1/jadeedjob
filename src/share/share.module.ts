import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Page } from 'src/pages/entities/page.entity';
import { User } from 'src/users/entities/user.entity';
import { ShareController } from './share.controller';

@Module({
  imports: [TypeOrmModule.forFeature([User, Page])],
  controllers: [ShareController],
})
export class ShareModule {}

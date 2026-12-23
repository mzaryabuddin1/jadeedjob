import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/users/entities/user.entity';
import { Page } from 'src/pages/entities/page.entity';
import { Job } from 'src/job/entities/job.entity';
import { Post } from 'src/posts/entities/post.entity';
import { PostComment } from 'src/posts/entities/post-engagement.entities';
import { Conversation } from 'src/chat/entities/conversation.entity';
import { ConversationMember } from 'src/chat/entities/conversation-member.entity';
import { ConversationMessage } from 'src/chat/entities/conversation-message.entity';
import { UserBlock } from 'src/chat/entities/user-block.entity';
import { FollowModule } from 'src/follow/follow.module';
import { ProfileBlock } from './entities/profile-block.entity';
import { ContentReport } from './entities/content-report.entity';
import { SafetyController } from './safety.controller';
import { SafetyService } from './safety.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProfileBlock,
      ContentReport,
      UserBlock,
      User,
      Page,
      Job,
      Post,
      PostComment,
      Conversation,
      ConversationMember,
      ConversationMessage,
    ]),
    FollowModule,
  ],
  controllers: [SafetyController],
  providers: [SafetyService],
  exports: [SafetyService],
})
export class SafetyModule {}

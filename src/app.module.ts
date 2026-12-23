import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';

// Env
import { ConfigModule } from '@nestjs/config';

// App Modules
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { OtpService } from './otp/otp.service';
import { OtpModule } from './otp/otp.module';
import { TwilioModule } from './twilio/twilio.module';
import { CountryModule } from './country/country.module';
import { LanguageModule } from './language/language.module';
import { CityModule } from './city/city.module';

// Throttling
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlerGuard } from './common/guards/app-throttler.guard';
import { APP_GUARD } from '@nestjs/core';
import { FilterModule } from './filter/filter.module';
import { JobModule } from './job/job.module';
import { JobApplicationModule } from './job-application/job-application.module';
import { FilesModule } from './files/files.module';
import { PagesModule } from './pages/pages.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { migrateLegacyJobFilterColumn } from './job/migrate-legacy-filter-column';
import { migrateCompanyToPageNaming } from './pages/migrate-company-to-page';
import { FirebaseModule } from './firebase/firebase.module';
import { ChatModule } from './chat/chat.module';
import { RealtimeModule } from './chat/realtime.module';
import { RatingModule } from './rating/rating.module';
import { DebugModule } from './debug/debug.module';
import { FollowModule } from './follow/follow.module';
import { ProfileModule } from './profile/profile.module';
import { DiscoverModule } from './discover/discover.module';
import { MediaModule } from './media/media.module';
import { PostsModule } from './posts/posts.module';
import { ShareModule } from './share/share.module';
import { SessionModule } from './auth/session.module';
import { DocumentsModule } from './documents/documents.module';
import { SupportModule } from './support/support.module';
import { AccountModule } from './account/account.module';
import { SafetyModule } from './safety/safety.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    // MongooseModule.forRoot(process.env.MONGODB_URI),
    TypeOrmModule.forRootAsync({
      useFactory: async () => {
        // Must run before synchronize drops jobs.filterId (app + seed commands)
        await migrateLegacyJobFilterColumn();
        await migrateCompanyToPageNaming();

        return {
          type: 'mysql',
          host: process.env.DB_HOST,
          port: parseInt(process.env.DB_PORT),
          username: process.env.DB_USERNAME,
          password: process.env.DB_PASSWORD,
          database: process.env.DB_DATABASE,
          autoLoadEntities: true,
          synchronize: true,
          legacySpatialSupport: false,
        };
      },
    }),
    // Application Modules
    AuthModule,
    UsersModule,
    OtpModule,
    TwilioModule,
    CountryModule,
    LanguageModule,
    CityModule,
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 60000,
          // A phone opens several screens at once. 10 requests / 30s made
          // normal status, rating, and notification calls return 429.
          limit: 300,
        },
      ],
    }),
    FilterModule,
    JobModule,
    JobApplicationModule,
    FilesModule,
    PagesModule,
    FirebaseModule,
    ChatModule,
    RealtimeModule,
    RatingModule,
    DebugModule,
    FollowModule,
    ProfileModule,
    DiscoverModule,
    MediaModule,
    PostsModule,
    ShareModule,
    SessionModule,
    DocumentsModule,
    SupportModule,
    AccountModule,
    SafetyModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    OtpService,
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
  ],
})
export class AppModule {}

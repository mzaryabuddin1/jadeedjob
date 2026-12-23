"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const app_controller_1 = require("./app.controller");
const app_service_1 = require("./app.service");
const config_1 = require("@nestjs/config");
const auth_module_1 = require("./auth/auth.module");
const users_module_1 = require("./users/users.module");
const otp_service_1 = require("./otp/otp.service");
const otp_module_1 = require("./otp/otp.module");
const twilio_module_1 = require("./twilio/twilio.module");
const country_module_1 = require("./country/country.module");
const language_module_1 = require("./language/language.module");
const city_module_1 = require("./city/city.module");
const throttler_1 = require("@nestjs/throttler");
const app_throttler_guard_1 = require("./common/guards/app-throttler.guard");
const core_1 = require("@nestjs/core");
const filter_module_1 = require("./filter/filter.module");
const job_module_1 = require("./job/job.module");
const job_application_module_1 = require("./job-application/job-application.module");
const files_module_1 = require("./files/files.module");
const pages_module_1 = require("./pages/pages.module");
const typeorm_1 = require("@nestjs/typeorm");
const migrate_legacy_filter_column_1 = require("./job/migrate-legacy-filter-column");
const migrate_company_to_page_1 = require("./pages/migrate-company-to-page");
const firebase_module_1 = require("./firebase/firebase.module");
const chat_module_1 = require("./chat/chat.module");
const realtime_module_1 = require("./chat/realtime.module");
const rating_module_1 = require("./rating/rating.module");
const debug_module_1 = require("./debug/debug.module");
const follow_module_1 = require("./follow/follow.module");
const profile_module_1 = require("./profile/profile.module");
const discover_module_1 = require("./discover/discover.module");
const media_module_1 = require("./media/media.module");
const posts_module_1 = require("./posts/posts.module");
const share_module_1 = require("./share/share.module");
const session_module_1 = require("./auth/session.module");
const documents_module_1 = require("./documents/documents.module");
const support_module_1 = require("./support/support.module");
const account_module_1 = require("./account/account.module");
const safety_module_1 = require("./safety/safety.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({
                isGlobal: true,
                envFilePath: '.env',
            }),
            typeorm_1.TypeOrmModule.forRootAsync({
                useFactory: async () => {
                    await (0, migrate_legacy_filter_column_1.migrateLegacyJobFilterColumn)();
                    await (0, migrate_company_to_page_1.migrateCompanyToPageNaming)();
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
            auth_module_1.AuthModule,
            users_module_1.UsersModule,
            otp_module_1.OtpModule,
            twilio_module_1.TwilioModule,
            country_module_1.CountryModule,
            language_module_1.LanguageModule,
            city_module_1.CityModule,
            throttler_1.ThrottlerModule.forRoot({
                throttlers: [
                    {
                        ttl: 60000,
                        limit: 300,
                    },
                ],
            }),
            filter_module_1.FilterModule,
            job_module_1.JobModule,
            job_application_module_1.JobApplicationModule,
            files_module_1.FilesModule,
            pages_module_1.PagesModule,
            firebase_module_1.FirebaseModule,
            chat_module_1.ChatModule,
            realtime_module_1.RealtimeModule,
            rating_module_1.RatingModule,
            debug_module_1.DebugModule,
            follow_module_1.FollowModule,
            profile_module_1.ProfileModule,
            discover_module_1.DiscoverModule,
            media_module_1.MediaModule,
            posts_module_1.PostsModule,
            share_module_1.ShareModule,
            session_module_1.SessionModule,
            documents_module_1.DocumentsModule,
            support_module_1.SupportModule,
            account_module_1.AccountModule,
            safety_module_1.SafetyModule,
        ],
        controllers: [app_controller_1.AppController],
        providers: [
            app_service_1.AppService,
            otp_service_1.OtpService,
            {
                provide: core_1.APP_GUARD,
                useClass: app_throttler_guard_1.AppThrottlerGuard,
            },
        ],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map
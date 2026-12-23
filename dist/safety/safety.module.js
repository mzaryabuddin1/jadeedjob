"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SafetyModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const user_entity_1 = require("../users/entities/user.entity");
const page_entity_1 = require("../pages/entities/page.entity");
const job_entity_1 = require("../job/entities/job.entity");
const post_entity_1 = require("../posts/entities/post.entity");
const post_engagement_entities_1 = require("../posts/entities/post-engagement.entities");
const conversation_entity_1 = require("../chat/entities/conversation.entity");
const conversation_member_entity_1 = require("../chat/entities/conversation-member.entity");
const conversation_message_entity_1 = require("../chat/entities/conversation-message.entity");
const user_block_entity_1 = require("../chat/entities/user-block.entity");
const follow_module_1 = require("../follow/follow.module");
const profile_block_entity_1 = require("./entities/profile-block.entity");
const content_report_entity_1 = require("./entities/content-report.entity");
const safety_controller_1 = require("./safety.controller");
const safety_service_1 = require("./safety.service");
let SafetyModule = class SafetyModule {
};
exports.SafetyModule = SafetyModule;
exports.SafetyModule = SafetyModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([
                profile_block_entity_1.ProfileBlock,
                content_report_entity_1.ContentReport,
                user_block_entity_1.UserBlock,
                user_entity_1.User,
                page_entity_1.Page,
                job_entity_1.Job,
                post_entity_1.Post,
                post_engagement_entities_1.PostComment,
                conversation_entity_1.Conversation,
                conversation_member_entity_1.ConversationMember,
                conversation_message_entity_1.ConversationMessage,
            ]),
            follow_module_1.FollowModule,
        ],
        controllers: [safety_controller_1.SafetyController],
        providers: [safety_service_1.SafetyService],
        exports: [safety_service_1.SafetyService],
    })
], SafetyModule);
//# sourceMappingURL=safety.module.js.map
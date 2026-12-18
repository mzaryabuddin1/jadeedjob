"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const user_entity_1 = require("./entities/user.entity");
const user_auth_identity_entity_1 = require("./entities/user-auth-identity.entity");
const work_experience_entity_1 = require("./entities/work-experience.entity");
const education_entity_1 = require("./entities/education.entity");
const certification_entity_1 = require("./entities/certification.entity");
const users_service_1 = require("./users.service");
const users_controller_1 = require("./users.controller");
const auth_module_1 = require("../auth/auth.module");
const firebase_module_1 = require("../firebase/firebase.module");
const pages_module_1 = require("../pages/pages.module");
const otp_module_1 = require("../otp/otp.module");
let UsersModule = class UsersModule {
};
exports.UsersModule = UsersModule;
exports.UsersModule = UsersModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([
                user_entity_1.User,
                user_auth_identity_entity_1.UserAuthIdentity,
                work_experience_entity_1.WorkExperience,
                education_entity_1.Education,
                certification_entity_1.Certification,
            ]),
            (0, common_1.forwardRef)(() => auth_module_1.AuthModule),
            firebase_module_1.FirebaseModule,
            pages_module_1.PagesModule,
            otp_module_1.OtpModule,
        ],
        controllers: [users_controller_1.UsersController],
        providers: [users_service_1.UsersService],
        exports: [users_service_1.UsersService, typeorm_1.TypeOrmModule],
    })
], UsersModule);
//# sourceMappingURL=users.module.js.map
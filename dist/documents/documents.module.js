"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentsModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const certification_entity_1 = require("../users/entities/certification.entity");
const education_entity_1 = require("../users/entities/education.entity");
const work_experience_entity_1 = require("../users/entities/work-experience.entity");
const documents_controller_1 = require("./documents.controller");
const documents_service_1 = require("./documents.service");
const credential_document_entity_1 = require("./entities/credential-document.entity");
const user_document_entity_1 = require("./entities/user-document.entity");
let DocumentsModule = class DocumentsModule {
};
exports.DocumentsModule = DocumentsModule;
exports.DocumentsModule = DocumentsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([
                user_document_entity_1.UserDocument,
                credential_document_entity_1.CredentialDocument,
                education_entity_1.Education,
                work_experience_entity_1.WorkExperience,
                certification_entity_1.Certification,
            ]),
        ],
        controllers: [documents_controller_1.DocumentsController],
        providers: [documents_service_1.DocumentsService],
    })
], DocumentsModule);
//# sourceMappingURL=documents.module.js.map
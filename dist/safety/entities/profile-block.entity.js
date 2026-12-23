"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProfileBlock = void 0;
const typeorm_1 = require("typeorm");
let ProfileBlock = class ProfileBlock {
};
exports.ProfileBlock = ProfileBlock;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)(),
    __metadata("design:type", Number)
], ProfileBlock.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", Number)
], ProfileBlock.prototype, "blockerId", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 8 }),
    __metadata("design:type", String)
], ProfileBlock.prototype, "targetType", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", Number)
], ProfileBlock.prototype, "targetId", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], ProfileBlock.prototype, "createdAt", void 0);
exports.ProfileBlock = ProfileBlock = __decorate([
    (0, typeorm_1.Entity)('profile_blocks'),
    (0, typeorm_1.Unique)('UQ_profile_block', ['blockerId', 'targetType', 'targetId']),
    (0, typeorm_1.Index)('IDX_profile_block_target', ['targetType', 'targetId'])
], ProfileBlock);
//# sourceMappingURL=profile-block.entity.js.map
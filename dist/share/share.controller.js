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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShareController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const share_url_1 = require("../common/share-url");
const page_entity_1 = require("../pages/entities/page.entity");
const user_entity_1 = require("../users/entities/user.entity");
const esc = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
function preview(opts) {
    const title = esc(opts.title);
    const description = esc(opts.description);
    const canonical = esc(opts.canonical);
    const image = opts.image ? esc(opts.image) : '';
    const body = opts.unavailable
        ? `<main><h1>This profile is unavailable</h1><p>It may have been deleted.</p></main>`
        : `<main>
        ${image ? `<img src="${image}" alt="">` : ''}
        <h1>${title}</h1>
        <p>${description}</p>
        <a class="open" href="${esc(opts.appUrl)}">Open in the JobsLoot app</a>
        <p class="fallback">If the app is not installed, you can keep using this page. The permanent link is <a href="${canonical}">${canonical}</a>.</p>
      </main>`;
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="canonical" href="${canonical}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:type" content="profile">
  ${image ? `<meta property="og:image" content="${image}">` : ''}
  <meta name="twitter:card" content="summary">
  <style>
    body { font-family: sans-serif; margin: 0; background: #f6f7f8; color: #1c1e21; }
    main { max-width: 32rem; margin: 2rem auto; padding: 1.5rem; background: #fff; border-radius: 12px; }
    img { width: 96px; height: 96px; object-fit: cover; border-radius: 12px; }
    a.open { display: inline-block; margin-top: 1rem; background: #0b6b4f; color: #fff; text-decoration: none; padding: 0.7rem 1rem; border-radius: 8px; }
    .fallback { color: #5c6570; font-size: 0.9rem; }
  </style>
</head>
<body>
  ${body}
</body>
</html>`;
}
let ShareController = class ShareController {
    constructor(users, pages) {
        this.users = users;
        this.pages = pages;
    }
    async user(id, res) {
        const user = await this.users.findOne({ where: { id } });
        const hidden = !user || user.isBanned || !!user.deletionRequestedAt;
        const name = hidden
            ? 'JobsLoot'
            : [user.firstName, user.lastName].filter(Boolean).join(' ') || 'JobsLoot';
        res.send(preview({
            title: name,
            description: hidden
                ? 'This profile is unavailable.'
                : user.headline || user.professional_summary || 'Profile on JobsLoot',
            image: hidden ? null : user.profile_photo,
            canonical: (0, share_url_1.userShareUrl)(id),
            appUrl: `jobsloot://users/${id}`,
            unavailable: hidden,
        }));
    }
    async page(id, res) {
        const page = await this.pages.findOne({ where: { id } });
        res.send(preview({
            title: page?.page_name || 'JobsLoot',
            description: page?.page_description || 'Business page on JobsLoot',
            image: page?.page_logo ?? null,
            canonical: (0, share_url_1.pageShareUrl)(id),
            appUrl: `jobsloot://pages/${id}`,
            unavailable: !page,
        }));
    }
};
exports.ShareController = ShareController;
__decorate([
    (0, common_1.Get)('users/:id'),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    (0, swagger_1.ApiOperation)({
        summary: 'Browser preview for a user profile',
        description: 'Permanent link: `https://jobsloot.com/users/{id}` (also `shareUrl` on the profile JSON). That https URL is what should open the app. This HTML page is the fallback when the app is not installed, and it supplies the Open Graph tags for a link preview. It never includes contact details, bank details, grades, or documents.',
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", Promise)
], ShareController.prototype, "user", null);
__decorate([
    (0, common_1.Get)('pages/:id'),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    (0, swagger_1.ApiOperation)({
        summary: 'Browser preview for a business page',
        description: 'Permanent link: `https://jobsloot.com/pages/{id}` (also `shareUrl` on the page JSON). The https URL opens the app when it is installed. This page is the browser fallback and the link preview. It does not include tax identifiers, representative details, or verification documents.',
    }),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", Promise)
], ShareController.prototype, "page", null);
exports.ShareController = ShareController = __decorate([
    (0, swagger_1.ApiTags)('Sharing'),
    (0, common_1.Controller)('share'),
    __param(0, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(1, (0, typeorm_1.InjectRepository)(page_entity_1.Page)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository])
], ShareController);
//# sourceMappingURL=share.controller.js.map
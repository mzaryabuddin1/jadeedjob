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
exports.MuxWebhookController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const media_service_1 = require("./media.service");
const mux_service_1 = require("./mux.service");
let MuxWebhookController = class MuxWebhookController {
    constructor(mux, media) {
        this.mux = mux;
        this.media = media;
    }
    async receive(req, signature, body) {
        if (!this.mux.verifyWebhook(req.rawBody, signature)) {
            throw new common_1.UnauthorizedException('Invalid webhook signature');
        }
        await this.media.handleMuxEvent(body);
        return { received: true };
    }
};
exports.MuxWebhookController = MuxWebhookController;
__decorate([
    (0, common_1.Post)('mux'),
    (0, common_1.HttpCode)(200),
    (0, swagger_1.ApiOperation)({
        summary: 'Mux webhook (video ready / failed). Called by Mux only',
        description: 'Set this URL in the Mux dashboard (Settings > Webhooks) to `https://api.jobsloot.com/webhooks/mux` and put the signing secret in `MUX_WEBHOOK_SECRET`. Requests without a valid `Mux-Signature` get 401.',
    }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Headers)('mux-signature')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], MuxWebhookController.prototype, "receive", null);
exports.MuxWebhookController = MuxWebhookController = __decorate([
    (0, swagger_1.ApiTags)('Webhooks'),
    (0, throttler_1.SkipThrottle)(),
    (0, common_1.Controller)('webhooks'),
    __metadata("design:paramtypes", [mux_service_1.MuxService,
        media_service_1.MediaService])
], MuxWebhookController);
//# sourceMappingURL=mux-webhook.controller.js.map
"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
const express = __importStar(require("express"));
const path_1 = require("path");
const swagger_setup_1 = require("./swagger/swagger.setup");
const all_exceptions_filter_1 = require("./common/filters/all-exceptions.filter");
const public_upload_url_interceptor_1 = require("./common/interceptors/public-upload-url.interceptor");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, { rawBody: true });
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
    app.useGlobalFilters(new all_exceptions_filter_1.AllExceptionsFilter());
    app.useGlobalInterceptors(new public_upload_url_interceptor_1.PublicUploadUrlInterceptor());
    app.enableCors();
    app.use('/uploads', express.static((0, path_1.join)(__dirname, '..', 'uploads')));
    app.use(express.static((0, path_1.join)(__dirname, '..', 'public')));
    (0, swagger_setup_1.setupSwagger)(app);
    await app.listen(3000, '0.0.0.0');
    console.log(`API running on http://localhost:3000`);
    console.log(`Swagger docs: http://localhost:3000/docs`);
    console.log(`Google login test: http://localhost:3000/google-login.html`);
}
bootstrap();
//# sourceMappingURL=main.js.map
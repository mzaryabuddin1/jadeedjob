"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRIVATE_ROOT = void 0;
exports.ensurePrivateDir = ensurePrivateDir;
exports.assertPrivateUpload = assertPrivateUpload;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
exports.PRIVATE_ROOT = './private-uploads';
const ALLOWED = {
    'application/pdf': '.pdf',
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};
function ensurePrivateDir(folder) {
    const dir = (0, path_1.join)(exports.PRIVATE_ROOT, folder);
    if (!(0, fs_1.existsSync)(dir))
        (0, fs_1.mkdirSync)(dir, { recursive: true });
    return dir;
}
function assertPrivateUpload(file) {
    if (!file)
        throw new common_1.BadRequestException('A file is required');
    const ext = ALLOWED[file.mimetype];
    if (!ext) {
        throw new common_1.BadRequestException('Upload a PDF, JPG, PNG, or WEBP file');
    }
    if (file.size > 10 * 1024 * 1024) {
        throw new common_1.BadRequestException('A document can be at most 10 MB');
    }
    return {
        storedName: `${(0, crypto_1.randomUUID)()}${ext || (0, path_1.extname)(file.originalname)}`,
        originalName: file.originalname.slice(0, 180),
        mimeType: file.mimetype,
        size: file.size,
    };
}
//# sourceMappingURL=private-file.js.map
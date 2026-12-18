"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validationFailed = validationFailed;
const common_1 = require("@nestjs/common");
function validationFailed(errors) {
    throw new common_1.BadRequestException({
        message: 'Validation failed',
        errors,
    });
}
//# sourceMappingURL=field-error.js.map
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paginationMeta = exports.notFoundError = exports.forbiddenError = exports.unauthorizedError = exports.validationError = void 0;
exports.validationError = {
    status: 400,
    description: 'Validation failed. `errors` names each bad field.',
    schema: {
        example: {
            statusCode: 400,
            error: 'Bad Request',
            message: 'Validation failed',
            errors: [{ field: 'email', message: 'email must be a valid email' }],
            path: '/example',
            timestamp: '2026-12-23T09:00:00.000Z',
        },
    },
};
exports.unauthorizedError = {
    status: 401,
    description: 'Missing, invalid, or logged-out token.',
    schema: {
        example: {
            statusCode: 401,
            error: 'Unauthorized',
            message: 'Missing or invalid Authorization header',
            path: '/example',
            timestamp: '2026-12-23T09:00:00.000Z',
        },
    },
};
exports.forbiddenError = {
    status: 403,
    description: 'Signed in, but this role or ownership cannot do that.',
    schema: {
        example: {
            statusCode: 403,
            error: 'Forbidden',
            message: 'Your role on this page cannot edit this page',
            path: '/example',
            timestamp: '2026-12-23T09:00:00.000Z',
        },
    },
};
exports.notFoundError = {
    status: 404,
    description: 'No matching record, or the path does not exist.',
    schema: {
        example: {
            statusCode: 404,
            error: 'Not Found',
            message: 'Not found',
            path: '/example',
            timestamp: '2026-12-23T09:00:00.000Z',
        },
    },
};
exports.paginationMeta = {
    total: { type: 'number', example: 42 },
    totalPages: { type: 'number', example: 3 },
    currentPage: { type: 'number', example: 1 },
};
//# sourceMappingURL=swagger-errors.js.map
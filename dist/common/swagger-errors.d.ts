export declare const validationError: {
    status: number;
    description: string;
    schema: {
        example: {
            statusCode: number;
            error: string;
            message: string;
            errors: {
                field: string;
                message: string;
            }[];
            path: string;
            timestamp: string;
        };
    };
};
export declare const unauthorizedError: {
    status: number;
    description: string;
    schema: {
        example: {
            statusCode: number;
            error: string;
            message: string;
            path: string;
            timestamp: string;
        };
    };
};
export declare const forbiddenError: {
    status: number;
    description: string;
    schema: {
        example: {
            statusCode: number;
            error: string;
            message: string;
            path: string;
            timestamp: string;
        };
    };
};
export declare const notFoundError: {
    status: number;
    description: string;
    schema: {
        example: {
            statusCode: number;
            error: string;
            message: string;
            path: string;
            timestamp: string;
        };
    };
};
export declare const paginationMeta: {
    total: {
        type: string;
        example: number;
    };
    totalPages: {
        type: string;
        example: number;
    };
    currentPage: {
        type: string;
        example: number;
    };
};

export type FieldError = {
    field: string;
    message: string;
};
export declare function validationFailed(errors: FieldError[]): never;

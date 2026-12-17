export declare const PUBLIC_API_ORIGIN = "https://api.jobsloot.com";
export declare function publicOrigin(): string;
export declare function publicUploadUrl(value: string): string;
export declare function rewritePublicUploads<T>(value: T, seen?: WeakSet<object>): T;

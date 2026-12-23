export declare const PRIVATE_ROOT = "./private-uploads";
export declare function ensurePrivateDir(folder: string): string;
export declare function assertPrivateUpload(file?: Express.Multer.File): {
    storedName: string;
    originalName: string;
    mimeType: string;
    size: number;
};

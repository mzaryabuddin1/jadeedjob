import { MediaService } from './media.service';
export declare class MediaController {
    private readonly media;
    constructor(media: MediaService);
    upload(file: Express.Multer.File, req: any): Promise<{
        id: number;
        kind: import("./media-file.entity").MediaKind;
        url: string;
        mimeType: string;
        size: number;
        provider: "local" | "mux";
        status: "ready" | "processing" | "errored";
        durationMs: number;
        thumbnailUrl: string;
        errorMessage: string;
    }>;
    createVideoUpload(req: any): Promise<{
        uploadUrl: string;
        id: number;
        kind: import("./media-file.entity").MediaKind;
        url: string;
        mimeType: string;
        size: number;
        provider: "local" | "mux";
        status: "ready" | "processing" | "errored";
        durationMs: number;
        thumbnailUrl: string;
        errorMessage: string;
    }>;
    getOne(id: number, req: any): Promise<{
        id: number;
        kind: import("./media-file.entity").MediaKind;
        url: string;
        mimeType: string;
        size: number;
        provider: "local" | "mux";
        status: "ready" | "processing" | "errored";
        durationMs: number;
        thumbnailUrl: string;
        errorMessage: string;
    }>;
    remove(id: number, req: any): Promise<{
        message: string;
    }>;
}

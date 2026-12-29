import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { MediaFile, MediaKind } from './media-file.entity';
import { Post, PostMedia } from 'src/posts/entities/post.entity';
import { MuxService } from './mux.service';
export declare const MEDIA_DIR = "./uploads/media";
export declare const allowedMimeTypes: () => string[];
export declare const extensionFor: (mime: string) => string;
export declare const maxImageBytes: () => number;
export declare const maxVideoBytes: () => number;
export declare const MULTER_HARD_LIMIT: number;
export declare class MediaService implements OnModuleInit, OnModuleDestroy {
    private readonly repo;
    private readonly postRepo;
    private readonly mux;
    private readonly logger;
    private timer;
    constructor(repo: Repository<MediaFile>, postRepo: Repository<Post>, mux: MuxService);
    publicUrl(filename: string): string;
    register(userId: number, file: Express.Multer.File): Promise<{
        id: number;
        kind: MediaKind;
        url: string;
        mimeType: string;
        size: number;
        provider: "local" | "mux";
        status: "ready" | "processing" | "errored";
        durationMs: number;
        thumbnailUrl: string;
        errorMessage: string;
    }>;
    view(m: MediaFile): {
        id: number;
        kind: MediaKind;
        url: string;
        mimeType: string;
        size: number;
        provider: "local" | "mux";
        status: "ready" | "processing" | "errored";
        durationMs: number;
        thumbnailUrl: string;
        errorMessage: string;
    };
    toPostMedia(f: MediaFile, thumb: MediaFile | null): PostMedia;
    createVideoUpload(userId: number): Promise<{
        uploadUrl: string;
        id: number;
        kind: MediaKind;
        url: string;
        mimeType: string;
        size: number;
        provider: "local" | "mux";
        status: "ready" | "processing" | "errored";
        durationMs: number;
        thumbnailUrl: string;
        errorMessage: string;
    }>;
    getMine(userId: number, id: number): Promise<{
        id: number;
        kind: MediaKind;
        url: string;
        mimeType: string;
        size: number;
        provider: "local" | "mux";
        status: "ready" | "processing" | "errored";
        durationMs: number;
        thumbnailUrl: string;
        errorMessage: string;
    }>;
    private refreshFromMux;
    private applyAsset;
    handleMuxEvent(event: {
        type?: string;
        data?: any;
    }): Promise<void>;
    claim(userId: number, ids: number[], manager?: EntityManager): Promise<MediaFile[]>;
    release(ids: number[], urls?: string[]): Promise<void>;
    private usedByLivePost;
    deleteUnused(userId: number, id: number): Promise<{
        message: string;
    }>;
    onModuleInit(): void;
    onModuleDestroy(): void;
    cleanup(): Promise<void>;
    private discard;
    private unlink;
}

export type MuxUpload = {
    id: string;
    url: string;
    status: string;
    asset_id?: string;
};
export type MuxAsset = {
    id: string;
    status: 'preparing' | 'ready' | 'errored';
    duration?: number;
    aspect_ratio?: string;
    passthrough?: string;
    playback_ids?: {
        id: string;
        policy: string;
    }[];
    errors?: {
        type?: string;
        messages?: string[];
    };
};
export declare class MuxService {
    private readonly logger;
    isConfigured(): boolean;
    private get base();
    private call;
    createDirectUpload(passthrough: string): Promise<MuxUpload>;
    getUpload(id: string): Promise<MuxUpload>;
    getAsset(id: string): Promise<MuxAsset>;
    deleteAsset(id: string): Promise<void>;
    cancelUpload(id: string): Promise<void>;
    hlsUrl(playbackId: string): string;
    thumbnailUrl(playbackId: string): string;
    verifyWebhook(rawBody: Buffer | undefined, header: string | undefined): boolean;
}

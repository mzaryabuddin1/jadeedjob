export type MediaKind = 'image' | 'video';
export declare class MediaFile {
    id: number;
    userId: number;
    kind: MediaKind;
    mimeType: string;
    size: number;
    filename: string;
    url: string;
    provider: 'local' | 'mux';
    status: 'processing' | 'ready' | 'errored';
    providerUploadId: string | null;
    providerAssetId: string | null;
    playbackId: string | null;
    durationMs: number | null;
    errorMessage: string | null;
    usedAt: Date | null;
    createdAt: Date;
}

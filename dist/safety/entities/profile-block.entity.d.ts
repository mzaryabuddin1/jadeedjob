export type BlockTargetType = 'user' | 'page';
export declare class ProfileBlock {
    id: number;
    blockerId: number;
    targetType: BlockTargetType;
    targetId: number;
    createdAt: Date;
}

import { FilesService } from './files.service';
export declare class FilesController {
    private readonly filesService;
    constructor(filesService: FilesService);
    uploadFile(file: Express.Multer.File, req: any): Promise<{
        message: string;
        fileName: string;
        fileUrl: string;
    }>;
}

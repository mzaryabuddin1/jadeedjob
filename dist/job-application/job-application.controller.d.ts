import { JobApplicationService } from './job-application.service';
export declare class JobApplicationController {
    private readonly jobAppService;
    constructor(jobAppService: JobApplicationService);
    apply(body: any, req: any): Promise<import("./entities/job-application.entity").JobApplication>;
    getMyApplications(req: any, page?: number, limit?: number): Promise<{
        data: import("./entities/job-application.entity").JobApplication[];
        total: number;
        totalPages: number;
        currentPage: number;
    }>;
    getByJob(jobId: number, req: any, page?: number, limit?: number, status?: string, sortBy?: string, sortOrder?: string): Promise<{
        data: import("./entities/job-application.entity").JobApplication[];
        total: number;
        totalPages: number;
        currentPage: number;
        counts: {
            all: number;
            pending: number;
            accepted: number;
            rejected: number;
        };
    }>;
    updateStatus(id: number, body: {
        status: 'accepted' | 'rejected';
    }, req: any): Promise<import("./entities/job-application.entity").JobApplication>;
}

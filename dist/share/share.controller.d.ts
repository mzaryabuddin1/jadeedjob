import { Response } from 'express';
import { Repository } from 'typeorm';
import { Page } from 'src/pages/entities/page.entity';
import { User } from 'src/users/entities/user.entity';
export declare class ShareController {
    private readonly users;
    private readonly pages;
    constructor(users: Repository<User>, pages: Repository<Page>);
    user(id: number, res: Response): Promise<void>;
    page(id: number, res: Response): Promise<void>;
}

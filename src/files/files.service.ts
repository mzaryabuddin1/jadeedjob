import { Injectable, NotFoundException } from '@nestjs/common';
import { existsSync, unlinkSync } from 'fs';
import { join } from 'path';
import { publicOrigin } from 'src/common/public-url';

@Injectable()
export class FilesService {
  // Public file. Phones load this from the live API, never from localhost.
  getFileUrl(fileName: string): string {
    return `${publicOrigin()}/uploads/${fileName}`;
  }

  // Delete a file if needed (for re-uploads or cleanup)
  deleteFile(fileName: string): void {
    const filePath = join(__dirname, '../../uploads', fileName);
    if (existsSync(filePath)) {
      unlinkSync(filePath);
    } else {
      throw new NotFoundException('File not found');
    }
  }
}

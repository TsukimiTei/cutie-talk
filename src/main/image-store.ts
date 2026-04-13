import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export class ImageStore {
  private basePath: string;

  constructor(basePath: string) {
    this.basePath = basePath;
    fs.mkdirSync(basePath, { recursive: true });
  }

  save(agentId: string, imageData: Buffer | string, ext: string): string {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const dir = path.join(this.basePath, agentId, yearMonth);
    fs.mkdirSync(dir, { recursive: true });

    const buffer = typeof imageData === 'string' ? Buffer.from(imageData, 'base64') : imageData;
    const hash = crypto.createHash('md5').update(buffer).digest('hex').slice(0, 8);
    const timestamp = now.getTime();
    const filename = `${timestamp}_${hash}.${ext.replace(/^\./, '')}`;

    const fullPath = path.join(dir, filename);
    fs.writeFileSync(fullPath, buffer);

    // Return relative path for DB storage
    return path.join(agentId, yearMonth, filename);
  }

  getAbsolutePath(relativePath: string): string {
    return path.join(this.basePath, relativePath);
  }

  getTotalSize(): number {
    return this.getDirSize(this.basePath);
  }

  private getDirSize(dirPath: string): number {
    let size = 0;
    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          size += this.getDirSize(fullPath);
        } else {
          size += fs.statSync(fullPath).size;
        }
      }
    } catch {
      // directory may not exist yet
    }
    return size;
  }
}

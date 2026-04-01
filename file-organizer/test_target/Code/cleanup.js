import { EventEmitter } from 'events';
import fs from 'fs/promises';
import path from 'path';

function formatSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  } else if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  } else {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
}

function drawProgressBar(current, total, width = 20) {
  const percentage = current / total;
  const filled = Math.round(percentage * width);
  const bar = '█'.repeat(filled) + '░'.repeat(width - filled);
  return `${bar} ${current}/${total}`;
}

export class Cleanup extends EventEmitter {
  async cleanup(directory, days, confirm) {
    try {
      this.emit('cleanup-start', { directory, days });

      const files = [];
      const items = await fs.readdir(directory, { recursive: true, withFileTypes: true });

      for (const item of items) {
        if (item.isFile()) {
          const filePath = path.join(item.path, item.name);
          const stats = await fs.stat(filePath);
          const fileAge = Date.now() - stats.mtime.getTime();
          const daysOld = fileAge / (1000 * 60 * 60 * 24);
          if (daysOld > days) {
            files.push({
              path: filePath,
              size: stats.size,
              mtime: stats.mtime,
              daysOld: Math.floor(daysOld)
            });
          }
        }
      }

      const totalSize = files.reduce((sum, f) => sum + f.size, 0);
      const fileList = files.map(f => ({
        name: path.basename(f.path),
        sizeFormatted: formatSize(f.size),
        daysOld: f.daysOld,
        date: f.mtime.toISOString().split('T')[0]
      }));

      this.emit('files-found', {
        files: fileList,
        totalSize,
        totalSizeFormatted: formatSize(totalSize),
        confirm
      });

      if (confirm && files.length > 0) {
        let deleted = 0;
        for (const file of files) {
          try {
            await fs.unlink(file.path);
            deleted++;
            this.emit('file-deleted', { current: deleted, total: files.length });
            process.stdout.write(`\rDeleting... ${drawProgressBar(deleted, files.length)}`);
          } catch (error) {
            // Skip errors
          }
        }
        process.stdout.write('\n');
      }

      this.emit('cleanup-complete', {
        confirm,
        deletedCount: confirm ? files.length : 0,
        totalSizeFormatted: formatSize(totalSize)
      });

    } catch (error) {
      if (error.code === 'ENOENT') {
        console.error(`❌ Error: Directory not found: ${directory}`);
      } else if (error.code === 'EACCES') {
        console.error(`❌ Error: Permission denied: ${directory}`);
      } else {
        console.error(`❌ Unexpected error: ${error.message}`);
      }
      process.exit(1);
    }
  }
}
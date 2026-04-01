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

export class Scanner extends EventEmitter {
  async scan(directory) {
    try {
      this.emit('scan-start', { directory });

      const files = [];
      const items = await fs.readdir(directory, { recursive: true, withFileTypes: true });

      let processed = 0;
      const total = items.filter(item => item.isFile()).length;

      for (const item of items) {
        if (item.isFile()) {
          const filePath = path.join(item.path, item.name);
          const stats = await fs.stat(filePath);
          const fileData = {
            path: filePath,
            size: stats.size,
            mtime: stats.mtime
          };
          files.push(fileData);
          processed++;
          this.emit('file-found', { current: processed, total });
          process.stdout.write(`\rProcessing... ${drawProgressBar(processed, total)}`);
        }
      }
      process.stdout.write('\n');

      // Calculate statistics
      const totalFiles = files.length;
      const totalSize = files.reduce((sum, f) => sum + f.size, 0);

      // By type
      const byType = new Map();
      files.forEach(file => {
        const ext = path.extname(file.path).toLowerCase() || '(other)';
        if (!byType.has(ext)) {
          byType.set(ext, { count: 0, totalSize: 0 });
        }
        byType.get(ext).count++;
        byType.get(ext).totalSize += file.size;
      });

      // Age stats
      const now = Date.now();
      const ageStats = { last7: 0, last30: 0, older90: 0 };
      files.forEach(file => {
        const daysOld = (now - file.mtime.getTime()) / (1000 * 60 * 60 * 24);
        if (daysOld <= 7) ageStats.last7++;
        else if (daysOld <= 30) ageStats.last30++;
        else if (daysOld > 90) ageStats.older90++;
      });

      // Largest files
      const largestFiles = files
        .sort((a, b) => b.size - a.size)
        .slice(0, 3)
        .map(f => ({
          name: path.basename(f.path),
          sizeFormatted: formatSize(f.size)
        }));

      // Oldest file
      const oldestFile = files.reduce((oldest, current) =>
        current.mtime < oldest.mtime ? current : oldest
      );
      const oldestDaysAgo = Math.floor((now - oldestFile.mtime.getTime()) / (1000 * 60 * 60 * 24));

      this.emit('scan-complete', {
        totalFiles,
        totalSizeFormatted: formatSize(totalSize),
        byType: Array.from(byType.entries()).map(([ext, stats]) => [ext, { ...stats, sizeFormatted: formatSize(stats.totalSize) }]).sort((a, b) => b[1].count - a[1].count),
        ageStats,
        largestFiles,
        oldestFile: {
          name: path.basename(oldestFile.path),
          daysAgo: oldestDaysAgo
        }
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
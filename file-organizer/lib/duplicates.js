import { EventEmitter } from 'events';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import crypto from 'crypto';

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

async function calculateHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fsSync.createReadStream(filePath);

    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

export class DuplicateFinder extends EventEmitter {
  async find(directory) {
    try {
      this.emit('hash-start', { directory });

      const files = [];
      const items = await fs.readdir(directory, { recursive: true, withFileTypes: true });

      for (const item of items) {
        if (item.isFile()) {
          const filePath = path.join(item.path, item.name);
          files.push(filePath);
        }
      }

      const hashMap = new Map();
      let processed = 0;
      const total = files.length;

      for (const file of files) {
        try {
          const hash = await calculateHash(file);
          if (!hashMap.has(hash)) {
            hashMap.set(hash, []);
          }
          hashMap.get(hash).push(file);
          processed++;
          this.emit('file-processed', { current: processed, total });
          process.stdout.write(`\rCalculating hashes... ${drawProgressBar(processed, total)}`);
        } catch (error) {
          // Skip files that can't be read
          processed++;
        }
      }
      process.stdout.write('\n');

      // Find duplicates
      const groups = [];
      let totalWasted = 0;

      for (const [hash, fileList] of hashMap) {
        if (fileList.length > 1) {
          const stats = await fs.stat(fileList[0]);
          const size = stats.size;
          const wasted = size * (fileList.length - 1);
          totalWasted += wasted;
          groups.push({
            hash,
            files: fileList,
            count: fileList.length,
            size,
            sizeFormatted: formatSize(size),
            wasted,
            wastedFormatted: formatSize(wasted)
          });
        }
      }

      groups.sort((a, b) => b.wasted - a.wasted);

      this.emit('duplicates-found', {
        groups,
        totalWasted,
        totalWastedFormatted: formatSize(totalWasted)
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
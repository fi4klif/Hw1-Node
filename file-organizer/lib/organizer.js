import { EventEmitter } from 'events';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';

const categories = {
  Documents: ['.pdf', '.docx', '.doc', '.txt', '.md', '.xlsx', '.pptx'],
  Images: ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.bmp'],
  Archives: ['.zip', '.rar', '.tar', '.gz', '.7z'],
  Code: ['.js', '.py', '.java', '.cpp', '.html', '.css', '.json'],
  Videos: ['.mp4', '.avi', '.mkv', '.mov', '.webm'],
  Other: []
};

function getCategory(ext) {
  for (const [cat, exts] of Object.entries(categories)) {
    if (exts.includes(ext)) {
      return cat;
    }
  }
  return 'Other';
}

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

async function copyFile(source, target) {
  const stats = await fs.stat(source);
  if (stats.size >= 10 * 1024 * 1024) {
    // Large file, use streams
    await pipeline(
      fsSync.createReadStream(source),
      fsSync.createWriteStream(target)
    );
  } else {
    await fs.copyFile(source, target);
  }
}

async function getUniqueName(dir, baseName) {
  let name = baseName;
  let counter = 1;
  while (await fs.access(path.join(dir, name)).then(() => true).catch(() => false)) {
    const ext = path.extname(baseName);
    const nameWithoutExt = path.basename(baseName, ext);
    name = `${nameWithoutExt}(${counter})${ext}`;
    counter++;
  }
  return name;
}

export class Organizer extends EventEmitter {
  async organize(source, target) {
    try {
      // Create category folders
      const categoryNames = Object.keys(categories);
      for (const cat of categoryNames) {
        await fs.mkdir(path.join(target, cat), { recursive: true });
      }

      this.emit('organize-start', { source, target, categories: categoryNames });

      // Scan files
      const files = [];
      const items = await fs.readdir(source, { recursive: true, withFileTypes: true });

      for (const item of items) {
        if (item.isFile()) {
          const filePath = path.join(item.path, item.name);
          files.push(filePath);
        }
      }

      this.emit('copy-start');

      const summary = new Map(categoryNames.map(cat => [cat, 0]));
      let totalSize = 0;
      let processed = 0;
      const total = files.length;

      for (const file of files) {
        try {
          const ext = path.extname(file).toLowerCase();
          const cat = getCategory(ext);
          const catDir = path.join(target, cat);
          const baseName = path.basename(file);
          const uniqueName = await getUniqueName(catDir, baseName);
          const targetPath = path.join(catDir, uniqueName);

          await copyFile(file, targetPath);

          summary.set(cat, summary.get(cat) + 1);
          const stats = await fs.stat(file);
          totalSize += stats.size;
          processed++;
          process.stdout.write(`\rCopying files... ${drawProgressBar(processed, total)}`);
        } catch (error) {
          this.emit('copy-error', { file, error: error.message });
          processed++;
        }
      }
      process.stdout.write('\n');

      this.emit('copy-complete', {
        summary: Array.from(summary.entries()),
        totalFiles: files.length,
        totalSizeFormatted: formatSize(totalSize),
        target
      });

    } catch (error) {
      if (error.code === 'ENOENT') {
        console.error(`❌ Error: Directory not found: ${source} or ${target}`);
      } else if (error.code === 'EACCES') {
        console.error(`❌ Error: Permission denied`);
      } else {
        console.error(`❌ Unexpected error: ${error.message}`);
      }
      process.exit(1);
    }
  }
}
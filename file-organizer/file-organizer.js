import { Scanner } from './lib/scanner.js';
import { DuplicateFinder } from './lib/duplicates.js';
import { Organizer } from './lib/organizer.js';
import { Cleanup } from './lib/cleanup.js';

const args = process.argv.slice(2);
const command = args[0];

if (!command) {
  console.error('❌ Usage: node file-organizer.js <command> [options]');
  console.error('Commands: scan, duplicates, organize, cleanup');
  process.exit(1);
}

try {
  switch (command) {
    case 'scan':
      if (args.length < 2) {
        console.error('❌ Usage: node file-organizer.js scan <directory>');
        process.exit(1);
      }
      const scanner = new Scanner();
      scanner.on('scan-start', (data) => {
        console.log(`📂 Scanning: ${data.directory}`);
        console.log('Processing...');
      });
      scanner.on('file-found', (data) => {
        // Progress bar will be handled inside Scanner
      });
      scanner.on('scan-complete', (data) => {
        console.log('\n📊 Scan Results:');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`Total files: ${data.totalFiles}`);
        console.log(`Total size: ${data.totalSizeFormatted}`);

        console.log('\nBy File Type:');
        for (const [ext, stats] of data.byType) {
          console.log(`  ${ext.padEnd(6)} ${stats.count.toString().padStart(3)} files   ${stats.sizeFormatted}`);
        }

        console.log('\nFile Age:');
        console.log(`  Last 7 days:    ${data.ageStats.last7} files`);
        console.log(`  Last 30 days:   ${data.ageStats.last30} files`);
        console.log(`  Older than 90:  ${data.ageStats.older90} files`);

        console.log('\nLargest files:');
        data.largestFiles.forEach((file, index) => {
          console.log(`  ${index + 1}. ${file.name}    ${file.sizeFormatted}`);
        });

        console.log(`\nOldest file: ${data.oldestFile.name} (modified ${data.oldestFile.daysAgo} days ago)`);
      });
      await scanner.scan(args[1]);
      break;

    case 'duplicates':
      if (args.length < 2) {
        console.error('❌ Usage: node file-organizer.js duplicates <directory>');
        process.exit(1);
      }
      const finder = new DuplicateFinder();
      finder.on('hash-start', (data) => {
        console.log(`🔍 Searching for duplicates in: ${data.directory}`);
        console.log('Calculating hashes...');
      });
      finder.on('file-processed', (data) => {
        // Progress bar inside
      });
      finder.on('duplicates-found', (data) => {
        if (data.groups.length === 0) {
          console.log('\n✅ No duplicates found.');
          return;
        }
        console.log(`\nFound ${data.groups.length} duplicate groups (${data.totalWastedFormatted} wasted):`);
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        data.groups.forEach((group, index) => {
          console.log(`Group ${index + 1} (${group.count} copies, ${group.sizeFormatted} each):`);
          console.log(`  SHA-256: ${group.hash.slice(0, 16)}...`);
          console.log('');
          group.files.forEach(file => console.log(`  📄 ${file}`));
          console.log(`\n  Wasted space: ${group.wastedFormatted}`);
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        });
        console.log(`💾 Total wasted space: ${data.totalWastedFormatted}`);
      });
      await finder.find(args[1]);
      break;

    case 'organize':
      const outputIndex = args.indexOf('--output');
      if (args.length < 4 || outputIndex === -1 || outputIndex === args.length - 1) {
        console.error('❌ Usage: node file-organizer.js organize <source> --output <target>');
        process.exit(1);
      }
      const source = args[1];
      const target = args[outputIndex + 1];
      const organizer = new Organizer();
      organizer.on('organize-start', (data) => {
        console.log(`📦 Organizing: ${data.source}`);
        console.log(`Target: ${data.target}`);
        console.log('\nCreating folders...');
        data.categories.forEach(cat => console.log(`  ✓ ${cat}/`));
      });
      organizer.on('copy-start', () => {
        console.log('\nCopying files...');
      });
      organizer.on('copy-complete', (data) => {
        console.log('\n✅ Organization complete!');
        console.log('\nSummary:');
        for (const [cat, count] of data.summary) {
          console.log(`  ${cat.padEnd(10)}: ${count.toString().padStart(3)} files → ${data.target}/${cat}/`);
        }
        console.log(`\nTotal copied: ${data.totalFiles} files (${data.totalSizeFormatted})`);
      });
      organizer.on('copy-error', (data) => {
        console.error(`❌ Error copying ${data.file}: ${data.error}`);
      });
      await organizer.organize(source, target);
      break;

    case 'cleanup':
      const olderThanIndex = args.indexOf('--older-than');
      const confirm = args.includes('--confirm');
      if (args.length < 4 || olderThanIndex === -1 || olderThanIndex === args.length - 1) {
        console.error('❌ Usage: node file-organizer.js cleanup <directory> --older-than <days> [--confirm]');
        process.exit(1);
      }
      const dir = args[1];
      const days = parseInt(args[olderThanIndex + 1]);
      if (isNaN(days)) {
        console.error('❌ --older-than must be a number');
        process.exit(1);
      }
      const cleanup = new Cleanup();
      cleanup.on('cleanup-start', (data) => {
        console.log(`🧹 Cleanup: ${data.directory}`);
        console.log(`Looking for files older than ${data.days} days...`);
      });
      cleanup.on('files-found', (data) => {
        if (data.files.length === 0) {
          console.log('\n✅ No files to delete.');
          return;
        }
        console.log(`\nFound ${data.files.length} files to delete:`);
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        data.files.forEach(file => {
          console.log(`${file.name}`);
          console.log(`  Size: ${file.sizeFormatted}`);
          console.log(`  Modified: ${file.daysOld} days ago (${file.date})`);
          console.log('');
        });
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`\nTotal: ${data.files.length} files (${data.totalSizeFormatted})`);
        if (!data.confirm) {
          console.log('\n⚠️  DRY RUN MODE: No files were deleted.');
          console.log('To actually delete these files, run with --confirm flag.');
        } else {
          console.log(`\n⚠️  DELETING ${data.files.length} files (${data.totalSizeFormatted}). This action cannot be undone!`);
          console.log('\nDeleting...');
        }
      });
      cleanup.on('file-deleted', (data) => {
        // Progress inside
      });
      cleanup.on('cleanup-complete', (data) => {
        if (data.confirm) {
          console.log('\n✅ Cleanup complete!');
          console.log(`Deleted: ${data.deletedCount} files (${data.totalSizeFormatted} freed)`);
        }
      });
      await cleanup.cleanup(dir, days, confirm);
      break;

    default:
      console.error(`❌ Unknown command: ${command}`);
      console.error('Available commands: scan, duplicates, organize, cleanup');
      process.exit(1);
  }
} catch (error) {
  console.error(`❌ Unexpected error: ${error.message}`);
  process.exit(1);
}
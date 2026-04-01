# File Organizer CLI Tool

A Node.js CLI tool to help organize and manage files in directories. It provides commands to scan directories, find duplicates, organize files by categories, and clean up old files.

## Installation

1. Clone or download the project.
2. Navigate to the `file-organizer` directory.
3. Run `npm install` (though no dependencies are needed beyond Node.js built-ins).

## Usage

### Scan Command

Scans a directory recursively and provides detailed statistics about files.

```bash
node file-organizer.js scan /path/to/directory
# or
npm run scan -- /path/to/directory
```

Example output:

```
📂 Scanning: /Users/student/Downloads
Processing... ████████████████████ 247/247 files

📊 Scan Results:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Total files: 247
Total size: 1.2 GB

By File Type:
  .pdf    89 files   456 MB
  .zip    23 files   234 MB
  .png    67 files   187 MB
  .docx   45 files   123 MB
  .js     12 files    15 MB
  (other) 11 files    50 MB

File Age:
  Last 7 days:    45 files
  Last 30 days:   89 files
  Older than 90:  56 files

Largest files:
  1. video_lecture.mp4    450 MB
  2. archive_backup.zip   156 MB
  3. presentation.pptx     89 MB

Oldest file: old_report.pdf (modified 365 days ago)
```

### Duplicates Command

Finds files with identical content using SHA-256 hashes.

```bash
node file-organizer.js duplicates /path/to/directory
# or
npm run duplicates -- /path/to/directory
```

Example output:

```
🔍 Searching for duplicates in: /Users/student/Downloads
Calculating hashes... ████████████████████ 247/247 files

Found 3 duplicate groups (8.7 MB wasted):

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Group 1 (3 copies, 3.2 MB each):
  SHA-256: a3f2e1b8c4d5...

  📄 Downloads/lecture.pdf
  📄 Downloads/lecture(1).pdf
  📄 Downloads/backup/lecture_copy.pdf

  Wasted space: 6.4 MB

... (more groups)

💾 Total wasted space: 8.7 MB
```

### Organize Command

Copies files from source directory to target directory, organizing them by categories.

```bash
node file-organizer.js organize /source/directory --output /target/directory
# or
npm run organize -- /source/directory --output /target/directory
```

Categories:

- Documents: .pdf, .docx, .doc, .txt, .md, .xlsx, .pptx
- Images: .png, .jpg, .jpeg, .gif, .svg, .webp, .bmp
- Archives: .zip, .rar, .tar, .gz, .7z
- Code: .js, .py, .java, .cpp, .html, .css, .json
- Videos: .mp4, .avi, .mkv, .mov, .webm
- Other: everything else

Example output:

```
📦 Organizing: /Users/student/Downloads
Target: /Users/student/Organized

Creating folders...
  ✓ Documents/
  ✓ Images/
  ✓ Archives/
  ✓ Code/
  ✓ Videos/
  ✓ Other/

Copying files... ████████████████████ 247/247

✅ Organization complete!

Summary:
  Documents: 134 files → Organized/Documents/
  Images:     67 files → Organized/Images/
  ...
Total copied: 247 files (1.2 GB)
```

### Cleanup Command

Finds and optionally deletes files older than specified days.

Dry run (shows what would be deleted):

```bash
node file-organizer.js cleanup /path/to/directory --older-than 90
# or
npm run cleanup -- /path/to/directory --older-than 90
```

Delete with confirmation:

```bash
node file-organizer.js cleanup /path/to/directory --older-than 90 --confirm
# or
npm run cleanup -- /path/to/directory --older-than 90 --confirm
```

Example output (dry run):

```
🧹 Cleanup: /Users/student/Downloads
Looking for files older than 90 days...

Found 45 files to delete:
... (list of files)

Total: 45 files (156 MB)

⚠️  DRY RUN MODE: No files were deleted.
To actually delete these files, run with --confirm flag.
```

## Project Structure

```
file-organizer/
├── package.json          # Project configuration
├── .gitignore           # Git ignore rules
├── README.md            # This documentation
├── file-organizer.js    # Main entry point
└── lib/
    ├── scanner.js       # Scan command implementation
    ├── duplicates.js    # Duplicates command implementation
    ├── organizer.js     # Organize command implementation
    └── cleanup.js       # Cleanup command implementation
```

## Architecture

Each command is implemented as a class extending EventEmitter, allowing for modular code and real-time progress updates. The tool uses streams for efficient handling of large files and includes comprehensive error handling with specific messages for different error codes.

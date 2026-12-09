import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const TARGET_DIR = 'public';
const BACKUP_DIR = 'originals-backup'; // lives outside /public so it is never shipped
const CODE_DIRS = ['src'];
const EXTRA_CODE_FILES = ['index.html'];
const MAX_DIMENSION = 2560;

// Files to skip (social share cards & browser icons need PNG/JPG)
const IGNORE_PATTERNS = ['favicon', 'apple-touch-icon', 'og-image', 'opengraph', 'twitter-image'];

const PHOTO_WEBP_OPTIONS = { quality: 92, smartSubsample: false, effort: 6 };
const GRAPHIC_WEBP_OPTIONS = { lossless: true, effort: 6 };

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const CODE_EXTS = new Set(['.astro', '.md', '.mdx', '.tsx', '.jsx', '.ts', '.js', '.json', '.css', '.html']);

const exists = (p) => fs.access(p).then(() => true, () => false);
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function getFiles(dir, allowedExts) {
  let results = [];
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results = results.concat(await getFiles(fullPath, allowedExts));
      } else if (allowedExts.has(path.extname(entry.name).toLowerCase())) {
        results.push(fullPath);
      }
    }
  } catch (err) {
    if (err.code !== 'ENOENT') console.error(`Error reading ${dir}:`, err);
  }
  return results;
}

// Copy the original into BACKUP_DIR, mirroring its path. Never overwrites an existing backup.
async function backupOriginal(file) {
  const dest = path.join(BACKUP_DIR, file);
  if (await exists(dest)) return;
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.copyFile(file, dest);
}

async function processPublicImages() {
  console.log(`Optimizing images in /${TARGET_DIR} (max ${MAX_DIMENSION}px)...`);
  console.log(`Originals are backed up to /${BACKUP_DIR}\n`);
  const files = await getFiles(TARGET_DIR, IMAGE_EXTS);
  const renamedFiles = [];

  for (const file of files) {
    try {
      const parsed = path.parse(file);
      const lowerName = parsed.name.toLowerCase();

      if (IGNORE_PATTERNS.some((pattern) => lowerName.includes(pattern))) {
        console.log(`⏭️  Skipped protected asset: ${file}`);
        continue;
      }

      const ext = parsed.ext.toLowerCase();
      const isAlreadyWebp = ext === '.webp';
      const isPng = ext === '.png';
      const outputFile = path.join(parsed.dir, `${parsed.name}.webp`);

      // Don't clobber a different image that already has the target .webp name (e.g. logo.png + logo.webp)
      if (!isAlreadyWebp && (await exists(outputFile))) {
        console.warn(`⚠️  Skipped ${file}: ${parsed.name}.webp already exists`);
        continue;
      }

      const metadata = await sharp(file).metadata();
      const needsResize = metadata.width > MAX_DIMENSION || metadata.height > MAX_DIMENSION;

      if (isAlreadyWebp && !needsResize) continue;

      // .rotate() applies EXIF orientation first, since WebP output drops that metadata
      let pipeline = sharp(file).rotate();
      if (needsResize) {
        pipeline = pipeline.resize({
          width: MAX_DIMENSION,
          height: MAX_DIMENSION,
          fit: 'inside', // keeps aspect ratio
          withoutEnlargement: true,
          kernel: sharp.kernel.lanczos3,
        });
      }

      const buffer = await pipeline
        .webp(isPng ? GRAPHIC_WEBP_OPTIONS : PHOTO_WEBP_OPTIONS)
        .toBuffer();

      await backupOriginal(file);
      await fs.writeFile(outputFile, buffer);

      if (!isAlreadyWebp) {
        await fs.unlink(file);
        renamedFiles.push({ oldName: parsed.base, newName: `${parsed.name}.webp` });
        console.log(`🔄 Converted (${isPng ? 'Lossless' : 'Q92'}): ${file} -> ${parsed.name}.webp`);
      } else {
        console.log(`✅ Resized WebP: ${file} (max ${MAX_DIMENSION}px)`);
      }
    } catch (err) {
      console.error(`❌ Failed to process ${file}:`, err.message);
    }
  }

  return renamedFiles;
}

async function updateCodeReferences(renamedFiles) {
  if (renamedFiles.length === 0) return;

  console.log(`\nUpdating image paths in ${[...CODE_DIRS, ...EXTRA_CODE_FILES].join(', ')}...`);
  let updatedFilesCount = 0;

  // Match the whole filename only: "logo.png" must not match inside "dark-logo.png" or "logo.png.bak"
  const replacers = renamedFiles.map(({ oldName, newName }) => ({
    regex: new RegExp(`(?<![\\w.\\-])${escapeRegExp(oldName)}(?![\\w\\-])`, 'g'),
    newName,
  }));

  const codeFiles = [];
  for (const dir of CODE_DIRS) codeFiles.push(...(await getFiles(dir, CODE_EXTS)));
  for (const f of EXTRA_CODE_FILES) if (await exists(f)) codeFiles.push(f);

  for (const codeFile of codeFiles) {
    const original = await fs.readFile(codeFile, 'utf8');
    let content = original;
    for (const { regex, newName } of replacers) content = content.replace(regex, newName);

    if (content !== original) {
      await fs.writeFile(codeFile, content, 'utf8');
      console.log(`📝 Updated paths in: ${codeFile}`);
      updatedFilesCount++;
    }
  }

  console.log(`\nDone! Updated ${updatedFilesCount} code file(s).`);
}

async function run() {
  const renamedFiles = await processPublicImages();
  await updateCodeReferences(renamedFiles);
}

run();
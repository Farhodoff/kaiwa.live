import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const sourceDir = path.join(root, 'src/data/vocab');
const outputDir = path.join(root, 'public/data/vocab/chunks');
const chunkSize = 250;
const levels = ['N5', 'N4', 'N3', 'N2', 'N1'];

fs.mkdirSync(outputDir, { recursive: true });

for (const level of levels) {
  const sourcePath = path.join(sourceDir, `jlptVocab${level}.json`);
  const items = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  const levelDir = path.join(outputDir, level.toLowerCase());
  fs.rmSync(levelDir, { recursive: true, force: true });
  fs.mkdirSync(levelDir, { recursive: true });

  const chunks = [];
  for (let offset = 0; offset < items.length; offset += chunkSize) {
    const chunk = items.slice(offset, offset + chunkSize);
    const file = `page-${chunks.length + 1}.json`;
    fs.writeFileSync(path.join(levelDir, file), `${JSON.stringify(chunk)}\n`);
    chunks.push({ file, count: chunk.length });
  }

  fs.writeFileSync(
    path.join(levelDir, 'manifest.json'),
    `${JSON.stringify({ level, total: items.length, chunkSize, chunks }, null, 2)}\n`,
  );
}

console.log(`Generated vocabulary chunks (${chunkSize} items per file).`);

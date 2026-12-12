import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const sourceDir = resolve('src/data/decks');
const targetDir = resolve('public/data/decks');
mkdirSync(targetDir, { recursive: true });

const files = readdirSync(sourceDir).filter((file) => /^jlpt_n[1-5]\.json$/.test(file));
for (const file of files) {
  copyFileSync(resolve(sourceDir, file), resolve(targetDir, file));
}

console.log(`Synced ${files.length} JLPT decks to public/data/decks.`);

const curriculumFiles = {
  n1: 'japaneseLessons.json',
  n2: 'japaneseLessons.json',
  n3: 'japaneseLessons.json',
  n4: 'minnaLessons.json',
  n5: 'minnaLessons.json',
};

for (const [level, file] of Object.entries(curriculumFiles)) {
  const targetLevelDir = resolve('public/data/curriculum/levels', level);
  mkdirSync(targetLevelDir, { recursive: true });
  copyFileSync(resolve('src/data/curriculum/levels', level, file), resolve(targetLevelDir, file));
}

console.log('Synced 5 curriculum levels to public/data/curriculum/levels.');

// bin/submit_session.mjs

import fs from 'fs/promises';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});
const ask = (q) => new Promise(res => rl.question(q, res));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const progressPath = (trainer) => path.join(__dirname, `../sessions/trainers/progress/${trainer}.json`);
const zoneDir = path.join(__dirname, '../sessions/trainers/zones');
const pendingClerkDir = path.join(__dirname, '../sessions/pending/clerk');

async function main() {
  const trainer = process.argv[2];
  if (!trainer) {
    console.error('Usage: node bin/submit_session.mjs <trainer>');
    process.exit(1);
  }

  const confirm = await ask(`📦 Submit your session to the PokéCenter clerk? (y/n): `);
  if (confirm.toLowerCase() !== 'y') {
    console.log('❌ Submission cancelled.');
    rl.close();
    return;
  }

  try {
    const progressFile = progressPath(trainer);
    const progressRaw = await fs.readFile(progressFile, 'utf-8');
    const progressData = JSON.parse(progressRaw);

    if (!progressData.current_zone) {
      console.error('❌ Submission failed: No current zone in progress data.');
      rl.close();
      return;
    }

    const zoneId = progressData.current_zone?.split(' ')[1];
    if (!zoneId) {
      console.error('❌ Submission failed: Invalid zone format.');
      rl.close();
      return;
    }

    const zoneFiles = await fs.readdir(zoneDir);
    const activeZoneFile = zoneFiles.find(f => f.includes(zoneId));

    if (!activeZoneFile) {
      console.log(`❌ Could not find zone file matching ID "${zoneId}" in current_zone.`);
      rl.close();
      return;
    }

    const trainerPackage = {
      username: trainer,
      progress: progressData,
      zone_data: JSON.parse(await fs.readFile(path.join(zoneDir, activeZoneFile), 'utf-8')),
      submitted_at: new Date().toISOString(),
      status: 'awaiting_clerk_review'
    };

    const outputPath = path.join(pendingClerkDir, `${trainer}_submission.json`);
    await fs.writeFile(outputPath, JSON.stringify(trainerPackage, null, 2));

    // Reset trainer progress
    const resetProgress = {
      username: trainer,
      current_zone: null,
      relocations_remaining: 2,
      captured: [],
      stats: {
        encounters: 0,
        misses: 0,
        catches: 0
      }
    };
    await fs.writeFile(progressFile, JSON.stringify(resetProgress, null, 2));

    console.log(`✅ Session submitted to clerk! You may now start a new run.`);

  } catch (err) {
    console.error('❌ Submission failed:', err.message);
  }

  rl.close();
}

main();

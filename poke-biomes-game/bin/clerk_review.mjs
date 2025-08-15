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
const clerkQueuePath = path.join(__dirname, '../sessions/pending/clerk');
const reviewedDir = path.join(__dirname, '../sessions/trainers/reviewed');
const rejectedDir = path.join(__dirname, '../sessions/trainers/rejected');
const logPath = path.join(__dirname, '../logs/clerk_log.txt');

async function main() {
  const trainer = process.argv[2];
  if (!trainer) {
    console.error('Usage: node bin/clerk_review.mjs <trainer>');
    process.exit(1);
  }

  const submissionFile = path.join(clerkQueuePath, `${trainer}_submission.json`);

  try {
    const submissionRaw = await fs.readFile(submissionFile, 'utf-8');
    const submission = JSON.parse(submissionRaw);

    console.log(`\\n📦 Reviewing session for trainer: ${trainer}`);
    console.log(`🗺️  Zone: ${submission.zone_data.zone}`);
    console.log(`📊 Stats:`, submission.progress.stats);
    console.log(`📥 Captured:`, submission.progress.captured.map(p => p.name).join(', ') || 'None');

    const confirm = await ask('\\n✅ Approve this session? (y/n): ');
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] Clerk reviewed ${trainer}'s session: `;

    if (confirm.toLowerCase() === 'y') {
      const reviewedFile = path.join(reviewedDir, `${trainer}.json`);
      await fs.writeFile(reviewedFile, JSON.stringify(submission, null, 2));
      await fs.unlink(submissionFile);

      await fs.appendFile(logPath, `${logEntry}✅ APPROVED\\n`);
      console.log(`✅ Session approved and moved to reviewed.`);
    } else {
      const rejectedFile = path.join(rejectedDir, `${trainer}.json`);
      await fs.writeFile(rejectedFile, JSON.stringify(submission, null, 2));
      await fs.unlink(submissionFile);

      await fs.appendFile(logPath, `${logEntry}❌ REJECTED\\n`);
      console.log(`❌ Session rejected and moved to rejected.`);
    }

  } catch (err) {
    console.error(`❌ Could not process session for ${trainer}: ${err.message}`);
  }

  rl.close();
}

main();
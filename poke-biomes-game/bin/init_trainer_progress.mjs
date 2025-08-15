import fs from 'fs/promises';
import path from 'path';

const trainer = process.argv[2];
if (!trainer) {
  console.error('Usage: node bin/init_trainer_progress.mjs <trainer_name>');
  process.exit(1);
}

const filepath = `sessions/trainers/progress/${trainer}.json`;

const defaultProgress = {
  username: trainer,
  current_zone: null,
  relocations_remaining: 2,  // ✅ this is now included
  stats: {
    encounters: 0,
    catches: 0,
    misses: 0
  },
  captured: []
};

async function main() {
  try {
    await fs.mkdir(path.dirname(filepath), { recursive: true });
    await fs.writeFile(filepath, JSON.stringify(defaultProgress, null, 2)); // ✅ using the correct object
    console.log(`✅ Initialized progress for trainer "${trainer}"`);
  } catch (err) {
    console.error('❌ Error:', err);
  }
}

main();

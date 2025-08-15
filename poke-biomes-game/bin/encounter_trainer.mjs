
import fs from 'fs/promises';
import readline from 'readline';
import path from 'path';

const trainer = process.argv[2];
const zoneFile = process.argv[3];

if (!trainer || !zoneFile) {
  console.error('Usage: node bin/encounter_trainer.mjs <trainer> <zone_file>');
  process.exit(1);
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const ask = (q) => new Promise((res) => rl.question(q, res));

function calculateCatchRate(pokemon) {
  let baseRate = 0.4;

  if (pokemon.level <= 20) baseRate += 0.2;
  else if (pokemon.level >= 50) baseRate -= 0.1;

  if (pokemon.shiny) baseRate -= 0.15;

  return Math.min(Math.max(baseRate, 0.1), 0.95);
}

async function main() {
  const zonePath = path.resolve(zoneFile);
  const progressPath = `sessions/trainers/progress/${trainer}.json`;

  const [zoneRaw, progressRaw] = await Promise.all([
    fs.readFile(zonePath, 'utf-8'),
    fs.readFile(progressPath, 'utf-8')
  ]);

  const zone = JSON.parse(zoneRaw);
  const progress = JSON.parse(progressRaw);

  progress.current_zone = zone.zone;
  progress.captured = progress.captured || [];

  if (progress.relocations_remaining === undefined) {
    progress.relocations_remaining = 2;
  }

  for (const mon of zone.encounters) {
    console.log(`\\nA wild Lv.${mon.level} ${mon.pokemon} appeared! Type(s): ${mon.type.join(', ')}${mon.shiny ? " ✨ Shiny!" : ""}`);

    const action = (await ask('Action? (catch / skip / run / relocate): ')).trim().toLowerCase();
    progress.stats.encounters++;

    if (action === 'catch') {
      const chance = calculateCatchRate(mon);
      const roll = Math.random();
      if (roll < chance) {
        progress.captured.push({
          id: mon.id,
          name: mon.pokemon,
          level: mon.level,
          types: mon.type
        });
        progress.stats.catches++;
        console.log(`✅ You caught ${mon.pokemon}!`);
      } else {
        progress.stats.misses++;
        console.log(`❌ ${mon.pokemon} broke free!`);
      }
    } else if (action === 'skip') {
      progress.stats.misses++;
      console.log(`➖ You skipped.`);
    } else if (action === 'run') {
      console.log(`🏃 You fled the zone.`);
      break;
    } else if (action === 'relocate') {
      if (progress.relocations_remaining > 0) {
        progress.relocations_remaining--;
        console.log(`🔁 You relocated. (${progress.relocations_remaining} relocations left)`);
        break;
      } else {
        console.log(`🚫 No relocations remaining!`);
        progress.stats.misses++;
      }
    } else {
      console.log(`❓ Invalid choice.`);
      progress.stats.misses++;
    }
  }

  await fs.writeFile(progressPath, JSON.stringify(progress, null, 2));
  console.log('\\n💾 Progress saved.');
  rl.close();
}

main().catch((err) => {
  console.error('❌ Encounter error:', err);
  rl.close();
});


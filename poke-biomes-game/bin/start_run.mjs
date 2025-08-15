import fs from 'fs/promises';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});
const ask = (q) => new Promise(res => rl.question(q, res));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const biomePath = path.join(__dirname, '../data/biomes');
const zoneOutputPath = path.join(__dirname, '../sessions/trainers/zones');
const progressPath = (trainer) => path.join(__dirname, `../sessions/trainers/progress/${trainer}.json`);

const getRandom = (arr, n) => [...arr].sort(() => 0.5 - Math.random()).slice(0, n);

// 🧠 Stage filtering logic based on biome
function filterByStage(pool, stage) {
  if (stage === 1) {
    return pool.filter(p => p.level <= 20 && p.stage === 1);
  } else if (stage === 2) {
    return pool.filter(p => p.level > 20 && p.level <= 40 && p.stage === 2);
  } else if (stage === 3) {
    return pool.filter(p => p.level > 40 && p.level <= 60 && p.stage === 3);
  } else if (stage === 4) {
    return pool.filter(p =>
      p.level > 60 &&
      p.level <= 80 &&
      (p.stage === 1 || p.stage === 0) // only Pokémon with one or no evolutions
    );
  }
  return pool;
}

// 🎲 Zone generator with shiny rules per stage
function generateZone(biomeData, zoneNumber, stage) {
  let filteredPool = filterByStage(biomeData.pokemon_pool, stage);

  if (filteredPool.length === 0) {
    console.warn(`⚠️ No valid Pokémon found for stage ${stage} in ${biomeData.biome}. Using full pool.`);
    filteredPool = biomeData.pokemon_pool;
  }

  console.log(`🧪 Pool size for stage ${stage} in ${biomeData.biome}: ${filteredPool.length}`);

  const encounters = getRandom(filteredPool, 5).map(mon => ({
    ...mon,
    shiny: stage === 4 ? true : Math.random() < 0.05
  }));

  return {
    biome: biomeData.biome,
    difficulty: biomeData.difficulty,
    zone: `Zone ${zoneNumber}`,
    timestamp: new Date().toISOString(),
    encounters
  };
}

// 🎮 Main entry point
async function main() {
  const trainer = process.argv[2];
  if (!trainer) {
    console.error('Usage: node bin/start_run.mjs <trainer>');
    process.exit(1);
  }

  const progressFile = progressPath(trainer);
  const progressRaw = await fs.readFile(progressFile, 'utf-8');
  const progress = JSON.parse(progressRaw);

  if (progress.relocations_remaining <= 0) {
    console.log(`🚫 Trainer ${trainer} has no relocations left.`);
    rl.close();
    return;
  }

  const biomeFiles = await fs.readdir(biomePath);
  const biomes = biomeFiles.map(f => f.replace('.json', ''));

  console.log('\n🌍 Available Biomes:');
  biomes.forEach((b, i) => console.log(`${i + 1}. ${b}`));

  const choice = await ask('Choose a biome (number): ');
  const index = parseInt(choice) - 1;

  if (index < 0 || index >= biomes.length) {
    console.log('❌ Invalid biome choice.');
    rl.close();
    return;
  }

  const selectedBiome = biomes[index];
  const biomeData = JSON.parse(await fs.readFile(`${biomePath}/${selectedBiome}.json`, 'utf-8'));

  // 🗺️ Determine stage based on biome
  let stage = 1;
  switch (selectedBiome) {
    case 'forest': stage = 1; break;
    case 'city': stage = 2; break;
    case 'mountains': stage = 3; break;
    case 'victory_road': stage = 4; break;
    default: stage = 1;
  }

  const zoneNum = Math.floor(Math.random() * 1000); // random zone ID
  const zoneData = generateZone(biomeData, zoneNum, stage);
  const zoneFilename = `zone_${zoneNum}.json`;

  await fs.writeFile(`${zoneOutputPath}/${zoneFilename}`, JSON.stringify(zoneData, null, 2));

  // Update progress
  progress.current_zone = zoneData.zone;
  progress.relocations_remaining--;
  await fs.writeFile(progressFile, JSON.stringify(progress, null, 2));

  console.log(`\n📦 Zone generated: ${zoneData.zone} in ${selectedBiome}`);
  console.log(`🗺️  Relocations left: ${progress.relocations_remaining}`);

  // ✅ DO NOT CLOSE rl HERE – child process needs stdin
  // rl.close(); ❌

  // 🚀 Launch encounter script
  const child = spawn('node', ['bin/encounter_trainer.mjs', trainer, `sessions/trainers/zones/${zoneFilename}`], {
    stdio: 'inherit'
  });

  child.on('close', (code) => {
    console.log(`\n🎮 Encounter ended (exit code ${code})`);
    rl.close(); // ✅ Close AFTER child finishes
  });
}

main().catch(err => {
  console.error('❌ Error in start_run:', err);
  rl.close();
});

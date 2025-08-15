// bin/generate_zone.mjs

import fs from 'fs/promises';
import path from 'path';

const BIOME_DIR = './data/biomes';
const ZONE_DIR = './sessions/trainers/zones';
const NUM_POKEMON_PER_ZONE = 5;

const biomeMap = {
  easy: 'forest.json',
  medium: 'city.json',
  hard: 'mountains.json',
  extrahard: 'victory_road.json',
};

function getRandom(arr, n) {
  return [...arr].sort(() => 0.5 - Math.random()).slice(0, n);
}

async function generateZone(biomeKey, zoneNumber) {
  const biomeFile = biomeMap[biomeKey.toLowerCase()];
  if (!biomeFile) {
    throw new Error(`❌ Unknown biome: "${biomeKey}"`);
  }

  const biomePath = path.join(BIOME_DIR, biomeFile);
  const biomeData = JSON.parse(await fs.readFile(biomePath, 'utf8'));

  const encounters = getRandom(biomeData.pokemon_pool, NUM_POKEMON_PER_ZONE);
  const zone = {
    biome: biomeData.biome,
    difficulty: biomeData.difficulty,
    zone: `Zone ${zoneNumber}`,
    timestamp: new Date().toISOString(),
    encounters,
  };

  await fs.mkdir(ZONE_DIR, { recursive: true });
  const outPath = path.join(ZONE_DIR, `zone_${zoneNumber}.json`);
  await fs.writeFile(outPath, JSON.stringify(zone, null, 2), 'utf8');

  console.log(`✅ Zone ${zoneNumber} created in biome "${biomeKey}"`);
}

const [biomeArg, zoneArg] = process.argv.slice(2);
if (!biomeArg || !zoneArg) {
  console.error('Usage: node bin/generate_zone.mjs [easy|medium|hard|extrahard] [zoneNumber]');
  process.exit(1);
}

generateZone(biomeArg, zoneArg).catch((err) => {
  console.error('❌ Failed:', err.message);
  process.exit(1);
});

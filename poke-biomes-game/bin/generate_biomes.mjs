// bin/generate_biomes.mjs

import fs from 'fs/promises';

const INPUT_FILE = './data/poke_lists_1_450.json';
const OUTPUT_DIR = './data/biomes';
const NUM_POKEMON_PER_BIOME = 20;

const getRandom = (arr, n) => [...arr].sort(() => 0.5 - Math.random()).slice(0, n);

function createBiome(name, primary, secondary, rare, difficulty) {
  return {
    biome: name,
    difficulty,
    pokemon_pool: [
      ...getRandom(primary, 12),
      ...getRandom(secondary, 5),
      ...getRandom(rare, 3),
    ],
  };
}

async function main() {
  const raw = await fs.readFile(INPUT_FILE, 'utf-8');
  const data = JSON.parse(raw);

  const forest = createBiome(
    'forest',
    data.first_stage,
    data.second_stage,
    data.last_stage,
    'Easy'
  );

  const city = createBiome(
    'city',
    data.second_stage,
    data.first_stage,
    data.last_stage,
    'Medium'
  );

  const mountains = createBiome(
    'mountains',
    data.third_stage,
    data.second_stage,
    data.last_stage,
    'Hard'
  );

  // Victory Road uses only max-level shinies
  const victory = {
    biome: 'victory_road',
    difficulty: 'Extra Hard',
    pokemon_pool: getRandom(data.last_stage, 20),
  };

  await fs.writeFile(`${OUTPUT_DIR}/forest.json`, JSON.stringify(forest, null, 2));
  await fs.writeFile(`${OUTPUT_DIR}/city.json`, JSON.stringify(city, null, 2));
  await fs.writeFile(`${OUTPUT_DIR}/mountains.json`, JSON.stringify(mountains, null, 2));
  await fs.writeFile(`${OUTPUT_DIR}/victory_road.json`, JSON.stringify(victory, null, 2));

  console.log('✅ Biome Pokémon pools generated!');
}

main().catch((err) => {
  console.error('❌ Failed to generate biomes:', err);
});

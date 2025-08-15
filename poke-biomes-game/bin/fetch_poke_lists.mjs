// bin/fetch_poke_lists.mjs

import { writeFile } from 'node:fs/promises';

const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));

const START = 1;
const END = 450;

const LEVELS = { first: 22, second: 43, third: 60, last: 80 };

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

function capitalize(str) {
  return str.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-');
}

function toEntry(pokemon, type, level, shiny = false, id = null) {
  return { id, pokemon, type, level, shiny };
}

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed fetch: ${url}`);
  return res.json();
}

function collectSpecies(chain) {
  const names = [];
  function walk(node) {
    names.push(node.species.name);
    (node.evolves_to || []).forEach(walk);
  }
  walk(chain);
  return [...new Set(names)];
}

function computeBattleInfo(name, chainNames, isBabyMap) {
  const chain = chainNames.filter(n => !isBabyMap.get(n));
  let battleStages = chain.length;
  let battleStage = chain.indexOf(name) + 1;
  if (isBabyMap.get(name)) {
    battleStage = 0;
    if (battleStages === 0) battleStages = 1;
  }
  return { battleStages, battleStage };
}

async function main() {
  const first = [], second = [], third = [], last = [];

  const isBabyMap = new Map();
  const evoCache = new Map();

  for (let id = START; id <= END; id++) {
    try {
      const pokemon = await fetchJSON(`https://pokeapi.co/api/v2/pokemon/${id}`);
      const species = await fetchJSON(`https://pokeapi.co/api/v2/pokemon-species/${id}`);

      const name = pokemon.name;
      const types = pokemon.types
        .sort((a, b) => a.slot - b.slot)
        .map(t => capitalize(t.type.name));

      isBabyMap.set(name, species.is_baby);

      let chainNames = [];
      const evoURL = species.evolution_chain?.url;
      if (evoURL) {
        if (!evoCache.has(evoURL)) {
          const evoData = await fetchJSON(evoURL);
          evoCache.set(evoURL, collectSpecies(evoData.chain));
        }
        chainNames = evoCache.get(evoURL);
      }

      const { battleStages, battleStage } = computeBattleInfo(name, chainNames, isBabyMap);

      // Stage sorting logic
      if (species.is_baby) {
        last.push(toEntry(capitalize(name), types, LEVELS.last, false, id));
      } else if (battleStages === 1) {
        last.push(toEntry(capitalize(name), types, LEVELS.last, false, id));
      } else if (battleStages === 2) {
        if (battleStage === 1) first.push(toEntry(capitalize(name), types, LEVELS.first, false, id));
        else second.push(toEntry(capitalize(name), types, LEVELS.second, false, id));
      } else if (battleStages === 3) {
        if (battleStage === 1) first.push(toEntry(capitalize(name), types, LEVELS.first, false, id));
        else if (battleStage === 2) second.push(toEntry(capitalize(name), types, LEVELS.second, false, id));
        else third.push(toEntry(capitalize(name), types, LEVELS.third, false, id));
      }

      // Add shiny version to last stage
      last.push(toEntry(capitalize(name), types, LEVELS.last, true, id));

      await sleep(25);
    } catch (e) {
      console.error(`Failed at ID ${id}:`, e.message);
    }
  }

  const all = { first_stage: first, second_stage: second, third_stage: third, last_stage: last };
  await writeFile('./data/poke_lists_1_450.json', JSON.stringify(all, null, 2));
  console.log('✅ poke_lists_1_450.json generated with Pokédex IDs.');
}

main();

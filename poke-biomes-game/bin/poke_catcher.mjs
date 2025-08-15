import { fetchPokemonList } from './fetch_poke_lists.mjs';
import fs from 'fs/promises';

async function hasCaughtBefore(trainer, pokeId) {
  try {
    const data = await fs.readFile(`./profiles/${trainer}.json`, 'utf-8');
    const profile = JSON.parse(data);
    return profile.pokedex.some(p => p.id === pokeId);
  } catch {
    return false; // new player
  }
}

async function encounter(trainer) {
  const pokemonList = await fetchPokemonList();
  const random = pokemonList[Math.floor(Math.random() * pokemonList.length)];

  const caughtBefore = await hasCaughtBefore(trainer, random.id);
  const symbol = caughtBefore ? '✅' : '🆕';

  console.log(`${symbol} A wild Lv.${random.level} ${random.name} appeared! Types: ${random.types.join('/')}`);
}

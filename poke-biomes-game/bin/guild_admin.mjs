// bin/guild_admin.mjs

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
const reviewedDir = path.join(__dirname, '../sessions/trainers/reviewed');
const rejectedDir = path.join(__dirname, '../sessions/trainers/rejected');
const profilesDir = path.join(__dirname, '../profiles');

// 🏅 Type milestone badge helper
function awardTypeMilestoneBadges(profileData) {
  const milestones = [10, 20, 30, 50];
  const newBadges = [];

  for (const [type, count] of Object.entries(profileData.type_counts)) {
    for (const milestone of milestones) {
      const badge = `${type} Master (${milestone})`;
      if (count >= milestone && !profileData.badges.includes(badge)) {
        newBadges.push(badge);
      }
    }
  }

  profileData.badges.push(...newBadges);
  return newBadges;
}

async function main() {
  const trainer = process.argv[2];
  if (!trainer) {
    console.error('Usage: node bin/guild_admin.mjs <trainer>');
    process.exit(1);
  }

  const reviewedFile = path.join(reviewedDir, `${trainer}.json`);

  try {
    const data = JSON.parse(await fs.readFile(reviewedFile, 'utf-8'));

    console.log(`\n🏛️  Reviewing final submission for: ${trainer}`);
    console.log(`🗺️  Zone: ${data.zone_data.zone}`);
    console.log(`📊 Stats:`, data.progress.stats);
    console.log(`📥 Captured: ${data.progress.captured?.map(mon => mon.name).join(', ') || 'None'}`);

    const answer = await ask('\n✅ Approve and push to player profile? (y/n): ');
    if (answer.toLowerCase() !== 'y') {
      await fs.rename(reviewedFile, path.join(rejectedDir, `${trainer}.json`));
      console.log('❌ Submission rejected and moved to rejected folder.');
      rl.close();
      return;
    }

    // ✅ Load or create player profile
    const profilePath = path.join(profilesDir, `${trainer}.json`);
    let profileData;

    try {
      const existing = await fs.readFile(profilePath, 'utf-8');
      profileData = JSON.parse(existing);
    } catch {
      profileData = {
        username: trainer,
        created_at: new Date().toISOString(),
        total_encounters: 0,
        total_catches: 0,
        total_misses: 0,
        pokedex: [],
        runs: [],
        badges: [],
        type_counts: {}
      };
    }

    // Ensure structure exists
    profileData.badges = profileData.badges || [];
    profileData.type_counts = profileData.type_counts || {};
    profileData.pokedex = profileData.pokedex || [];
    profileData.runs = profileData.runs || [];

    // Update totals
    profileData.total_encounters += data.progress.stats.encounters;
    profileData.total_catches += data.progress.stats.catches;
    profileData.total_misses += data.progress.stats.misses;

    // Update pokedex + type counts
    for (const mon of data.progress.captured) {
      const exists = profileData.pokedex.find(p => p.id === mon.id);
      if (!exists) {
        profileData.pokedex.push({
          id: mon.id,
          name: mon.name,
          level: mon.level,
          types: mon.types
        });
      }

      for (const type of mon.types) {
        if (!profileData.type_counts[type]) profileData.type_counts[type] = 0;
        profileData.type_counts[type]++;
      }
    }

    // Award new badges
    const newBadges = awardTypeMilestoneBadges(profileData);
    if (newBadges.length) {
      console.log(`🏅 New badges awarded: ${newBadges.join(', ')}`);
    }

    // Add run history
    profileData.runs.push({
      zone: data.zone_data.zone,
      biome: data.zone_data.biome,
      stats: data.progress.stats,
      captured: data.progress.captured,
      reviewed_by: 'Guild Leader',
      reviewed_at: new Date().toISOString()
    });

    profileData.last_updated = new Date().toISOString();

    await fs.writeFile(profilePath, JSON.stringify(profileData, null, 2));
    await fs.unlink(reviewedFile);

    console.log('📘 Player profile updated successfully!');
  } catch (err) {
    console.error(`❌ Error processing reviewed file: ${err.message}`);
  }

  rl.close();
}

main();

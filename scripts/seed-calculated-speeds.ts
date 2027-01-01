import Database from 'better-sqlite3';

const db = new Database('vgc_pokemon.db');

const calculateBenchmarks = (baseSpeed: number) => {
  return {
    maxPlus: Math.floor((baseSpeed + 20 + 32) * 1.1),
    maxNeutral: Math.floor((baseSpeed + 20 + 32) * 1.0),
    uninvested: Math.floor((baseSpeed + 20 + 0) * 1.0),
    minMinus: Math.floor((baseSpeed + 20 + 0) * 0.9),
  };
};

async function seedCalculatedSpeeds() {
  console.log('--- Starting Pre-calculation for Speed Benchmarks (all format-legal Pokemon) ---');

  try {
    // 1. Fetch every Pokemon legal in at least one format (distinct across formats)
    const result = db.prepare(`
      SELECT DISTINCT p.id, p.base_speed AS baseSpeed
      FROM pokemon p JOIN format_pokemon fp ON fp.pokemon_id = p.id
    `).all() as { id: number; baseSpeed: number }[];

    console.log(`Found ${result.length} format-legal Pokemon.`);

    // 2. Map results to calculate benchmarks
    const insertData = result.map((p) => {
      const benchmarks = calculateBenchmarks(p.baseSpeed);
      return {
        pokemonId: p.id,
        ...benchmarks,
      };
    });

    // 3. Batch insert; a Pokemon that already has a row keeps it
    if (insertData.length > 0) {
      const insert = db.prepare(`
        INSERT INTO calculated_speeds (pokemon_id, max_plus, max_neutral, uninvested, min_minus)
        VALUES (@pokemonId, @maxPlus, @maxNeutral, @uninvested, @minMinus)
        ON CONFLICT (pokemon_id) DO NOTHING
      `);
      db.transaction(() => insertData.forEach((row) => insert.run(row)))();

      console.log(`✓ Successfully pre-calculated and stored speed benchmarks for ${insertData.length} Pokemon.`);
    } else {
      console.log('No Pokemon found to process.');
    }

  } catch (error) {
    console.error('✗ Error during pre-calculation seeding:', error);
    process.exit(1);
  }
}

seedCalculatedSpeeds();

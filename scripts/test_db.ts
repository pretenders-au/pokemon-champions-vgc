import Database from 'better-sqlite3';

const db = new Database('vgc_pokemon.db');

console.log("--- Testing Pokemon Localized Names ---");
console.log("Bulbasaur:", db.prepare("SELECT * FROM pokemon WHERE identifier = 'bulbasaur'").get());

console.log("\n--- Testing Types ---");
console.log("Types (first 5):", db.prepare('SELECT * FROM types LIMIT 5').all());

console.log("\n--- Testing Forms ---");
console.log("Forms (first 5):", db.prepare('SELECT * FROM pokemon_forms LIMIT 5').all());

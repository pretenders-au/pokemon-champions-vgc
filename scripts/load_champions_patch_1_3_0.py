"""Pokémon Champions patch 1.3.0 (2026-12-02) battle balance changes for vgc_pokemon.db.

The patch applies to every regulation, so it is not part of load_regulation_m_d.py. Source:
the official notes (pokemon.com "Pokémon Champions balance patch update, December 2026") and
Serebii's patch page, which agree on everything below. Serebii gives Rock Slide's old
accuracy as 85%; the official notes and this DB say 90%.

What the dex can hold:
1. Move accuracy. No screen shows accuracy yet and @smogon/calc models none, so this keeps
   the data true rather than changing a number on screen. scripts/populate_moves.py rewrites
   accuracy from PokeAPI; rerun this script after it.
2. Learnset additions. Only the player-team scan reads pokemon_moves (OCR move candidates and
   the "isn't in its learnset" flag); the move pickers already offer every move. Species are
   keyed by identifier because form rows are named "Rotom (Heat)" and so on. Some rows already
   exist because the dex learnset is the union of the Gen 8 and 9 games; INSERT OR IGNORE keeps
   them, and the full list stays here so it reads like the notes.

Not data, so not here: Rock Slide's flinch chance (30% to 20%), Flash Fire's boost now
surviving Mega Evolution, and Stalwart ignoring substitutes. The app models none of the
three; docs/champions-new-abilities.md records that.

Run:  python3 scripts/load_champions_patch_1_3_0.py
Then: cp vgc_pokemon.db public/vgc_pokemon.db
"""
import sqlite3

DB = "vgc_pokemon.db"

# move identifier -> new accuracy
ACCURACY = {
    "screech": 100,
    "rock-slide": 95,
    "steel-wing": 100,
    "metal-sound": 100,
    "frost-breath": 100,
}

# move identifier -> pokemon identifiers that can now learn it
LEARNSET = {
    "psych-up": [
        "alakazam", "starmie", "mr-mime", "mawile", "altaria", "castform", "absol",
        "roserade", "weavile",
        "rotom", "rotom-heat", "rotom-wash", "rotom-frost", "rotom-fan", "rotom-mow",
        "liepard", "musharna", "audino", "cofagrigus", "slurpuff", "drampa", "annihilape",
    ],
    "slack-off": ["emboar"],
    "roost": ["beedrill", "hydreigon"],
    "tailwind": ["emolga"],
    "wonder-room": ["umbreon"],
    "play-rough": ["vaporeon", "jolteon", "flareon", "espeon", "umbreon", "leafeon", "glaceon"],
}


def lookup(cur, table, identifier):
    row = cur.execute(f"SELECT id FROM {table} WHERE identifier = ?", (identifier,)).fetchone()
    if not row:
        raise SystemExit(f"no {table} row for {identifier!r}")
    return row[0]


def set_accuracy(cur):
    for move, accuracy in ACCURACY.items():
        move_id = lookup(cur, "moves", move)
        old = cur.execute("SELECT accuracy FROM moves WHERE id = ?", (move_id,)).fetchone()[0]
        cur.execute("UPDATE moves SET accuracy = ? WHERE id = ?", (accuracy, move_id))
        print(f"  {move}: {old} -> {accuracy}")


def add_learnsets(cur):
    for move, species in LEARNSET.items():
        move_id = lookup(cur, "moves", move)
        added = []
        for ident in species:
            cur.execute(
                "INSERT OR IGNORE INTO pokemon_moves (pokemon_id, move_id) VALUES (?, ?)",
                (lookup(cur, "pokemon", ident), move_id))
            if cur.rowcount:
                added.append(ident)
        print(f"  {move}: {len(species) - len(added)} already there, added {len(added)}"
              + (f": {', '.join(added)}" if added else ""))


def main():
    conn = sqlite3.connect(DB)
    cur = conn.cursor()
    print("accuracy")
    set_accuracy(cur)
    print("learnsets")
    add_learnsets(cur)
    conn.commit()
    conn.close()


if __name__ == "__main__":
    main()

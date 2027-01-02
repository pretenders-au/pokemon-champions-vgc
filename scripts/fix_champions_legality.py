"""Corrections to who is in Champions, for vgc_pokemon.db.

scrape_regulation_m_a.py matches Serebii's names to dex rows, and every later regulation starts
from its list. It let in an unevolved Pokémon and forms the game doesn't have. Checked against
Serebii's list of each regulation and Showdown's Champions data, and every legal Pokémon's base
stats against Serebii's Champions dex (2027-01-02): these are all the differences.

Floette is the Eternal one, the only Floette in the game. She keeps the row, and its id 670, that
the ordinary one had: the scan model, Mega Floette and saved teams all know her by it.

Run:  python3 scripts/fix_champions_legality.py
Then: python3 scripts/load_champions_learnsets.py && npx tsx scripts/seed-calculated-speeds.ts
      && npx tsx scripts/build-app-data.ts
"""
import sqlite3

DB = "vgc_pokemon.db"

NOT_IN_CHAMPIONS = ["pikachu-alola-cap", "mr-mime-galar", "qwilfish-hisui"]


def main():
    conn = sqlite3.connect(DB)
    cur = conn.cursor()
    of = "(SELECT id FROM pokemon WHERE identifier = ?)"

    cur.execute(f"UPDATE format_pokemon SET pokemon_id = {of} WHERE pokemon_id = {of}", ("watchog", "patrat"))
    print(f"Patrat -> Watchog in {cur.rowcount} regulations")
    for identifier in NOT_IN_CHAMPIONS:
        cur.execute(f"DELETE FROM format_pokemon WHERE pokemon_id = {of}", (identifier,))
        print(f"{identifier}: taken out of {cur.rowcount} regulations")

    cur.execute("""UPDATE pokemon SET identifier = 'floette-eternal', base_hp = 74, base_attack = 65,
        base_defense = 67, base_sp_atk = 125, base_sp_def = 128, base_speed = 92 WHERE id = 670""")
    cur.execute("UPDATE pokemon SET identifier = 'floette-eternal-mega' WHERE id = 10296")

    # seed-calculated-speeds.ts keeps the rows that are there, so the old ones have to go.
    for identifier in ["floette-eternal", "patrat", *NOT_IN_CHAMPIONS]:
        cur.execute(f"DELETE FROM calculated_speeds WHERE pokemon_id = {of}", (identifier,))
    conn.commit()
    conn.close()


if __name__ == "__main__":
    main()

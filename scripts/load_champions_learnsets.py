"""Champions learnsets for vgc_pokemon.db.

Only the player-team scan reads pokemon_moves: a line of text is matched against the moves its
Pokémon learns, so a missing one is read as some other move. The imported learnsets are those of
the Gen 8 and 9 games. This adds the Champions moves they lack, for every Pokémon legal in any
regulation, and takes none away.

Source: Showdown's Champions data at COMMIT, which is patch 1.3.0. On 2027-01-02 it had the same
moves as Serebii's Champions dex on all 254 pages, form by form. After a patch that changes
learnsets, move COMMIT to a newer one and run this again.

Run:  python3 scripts/load_champions_learnsets.py
Then: npx tsx scripts/build-app-data.ts
"""
import re
import sqlite3
from urllib.request import urlopen

DB = "vgc_pokemon.db"
COMMIT = "362d3972f02ecc7a1cf69de7d4415e37754202df"
URL = f"https://raw.githubusercontent.com/smogon/pokemon-showdown/{COMMIT}/data/mods/champions/learnsets.ts"

# Forms Showdown has under the bare name, as they are its default or learn the same moves.
BARE = re.compile(r"-(male|shield|average|midday|disguised|amped|full-belly|family-of-four|zero|hero"
                  r"|\w+-plumage|curly|droopy|stretchy|breed)$")
NAMES = {
    "pyroar-female": "pyroar",
    "meowstic-female": "meowsticf",
    "indeedee-female": "indeedeef",
    "basculegion-female": "basculegionf",
    "floette": "floetteeternal",  # the only Floette in Champions
}

# In the dex's list of legal Pokémon, but not in Champions.
NOT_IN_CHAMPIONS = {"patrat", "pikachu-alola-cap", "mr-mime-galar", "qwilfish-hisui"}


def showdown_id(name):
    return re.sub(r"[^a-z0-9]", "", name.lower())


def champions_learnsets():
    with urlopen(URL) as response:
        text = response.read().decode()
    return {name: re.findall(r"^\t\t\t(\w+): \[", body, re.M)
            for name, body in re.findall(r"^\t(\w+): \{\n(.*?)^\t\},", text, re.M | re.S)}


def main():
    learnsets = champions_learnsets()
    conn = sqlite3.connect(DB)
    cur = conn.cursor()
    move_ids = {showdown_id(name): id for id, name in cur.execute("SELECT id, name_en FROM moves")}
    # Megas have no learnset of their own: a team holds the Pokémon before it evolves.
    legal = cur.execute("""SELECT id, identifier FROM pokemon
        WHERE id IN (SELECT pokemon_id FROM format_pokemon)
        AND id NOT IN (SELECT pokemon_id FROM pokemon_forms WHERE is_mega = 1) ORDER BY id""").fetchall()

    total = 0
    for pokemon_id, identifier in legal:
        if identifier in NOT_IN_CHAMPIONS:
            continue
        name = NAMES.get(identifier) or showdown_id(BARE.sub("", identifier))
        rows = [(pokemon_id, move_ids[move]) for move in learnsets[name]]
        before = conn.total_changes
        cur.executemany("INSERT OR IGNORE INTO pokemon_moves (pokemon_id, move_id) VALUES (?, ?)", rows)
        added = conn.total_changes - before
        total += added
        if added:
            print(f"  {identifier}: +{added}")
    conn.commit()
    conn.close()
    print(f"{total} moves added")


if __name__ == "__main__":
    main()

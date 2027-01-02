"""Regulation M-D (2026-12-02 to 2027-03-03) for vgc_pokemon.db.

Serebii's M-D page lists 32 newly usable entries, the 24 Pokémon and four Megas the official
announcement promised with Tatsugiri as three forms, and Showdown's Champions data has the same
ones. Both agree with each other on every move, and with this DB on every base stat.

One idempotent pass, in dependency order:

1. Form rows. Tatsugiri (Droopy) and (Stretchy) already exist in pokemon_forms, pokemon_moves,
   pokemon_abilities and the thumbnails under their PokeAPI ids, but have no `pokemon` row
   (the gap load_regulation_m_c.py closed for Toxtricity and Squawkabilly). Stats, types and
   abilities match Tatsugiri (Curly); the forms differ only in which stat Dondozo's Order Up
   raises.
2. Names. The import took the Z of Porygon-Z for a form and called it "Porygon-Z (Z)".
3. Abilities. Mega Heatran has Water Compaction; the two Lati Megas already have Levitate. All
   three Mega Tatsugiri forms have Special Order, new to the game: +1 Special Attack on entering
   battle. Chinese name from 52poke (sourced to Nintendo). Greninja was already legal; what is
   new is the one with Battle Bond, which has the same look, stats and Mega, so it is a third
   ability here and not a second Greninja.
4. Learnsets. Only the player-team scan reads them, to tell which move a line of text is. The
   imported ones are those of the Gen 8 and 9 games; Champions added the moves below.
5. Legality. Seeded from M-C plus the rows below: 31, as Greninja was there already.

Run:  python3 scripts/load_regulation_m_d.py
Then: npx tsx scripts/seed-calculated-speeds.ts && npx tsx scripts/build-app-data.ts
"""
import sqlite3

DB = "vgc_pokemon.db"
FORMAT = "Regulation M-D"
SEED_FROM = "Regulation M-C"

# PokeAPI id (== pokemon_forms.pokemon_id), identifier, form label, sibling pokemon id
FORM_ROWS = [
    (10258, "tatsugiri-droopy", "Droopy", 978),
    (10259, "tatsugiri-stretchy", "Stretchy", 978),
]

# pokemon identifier -> name_en, name_ja, name_zh
NAMES = {"porygon-z": ("Porygon-Z", "ポリゴンＺ", "多邊獸Ｚ")}

# The one ability new to the game in M-D: identifier, name_en, name_ja, name_zh, name_zh_hans
# (52poke, https://wiki.52poke.com/wiki/特上（特性）). Until the English name was out it was stored
# under a translation of the Chinese one.
SPECIAL_ORDER = ("special-order", "Special Order", "とくじょう", "特上", "特上")
SPECIAL_ORDER_WAS = "premium-grade"

# pokemon identifier -> Champions ability
MEGA_ABILITIES = {
    "heatran-mega": "Water Compaction",
    "tatsugiri-curly-mega": "Special Order",
    "tatsugiri-droopy-mega": "Special Order",
    "tatsugiri-stretchy-mega": "Special Order",
}

# Serebii's list, as dex identifiers, without Greninja (see 3 above).
NEWLY_USABLE = [
    "grumpig", "flygon", "zangoose", "seviper", "kecleon",
    "regirock", "regice", "registeel",
    "latias", "latias-mega", "latios", "latios-mega",
    "porygon-z",
    "heatran", "heatran-mega",
    "regigigas", "cryogonal", "cobalion", "terrakion", "virizion",
    "regieleki", "regidrago", "grafaiai", "flamigo",
    "dondozo",
    "tatsugiri-curly", "tatsugiri-droopy", "tatsugiri-stretchy",
    "tatsugiri-curly-mega", "tatsugiri-droopy-mega", "tatsugiri-stretchy-mega",
]

TATSUGIRI_MOVES = ["counter", "rapid-spin", "triple-axel"]

# pokemon identifier -> moves it learns in Champions that the imported learnset lacks
LEARNSET = {
    "grumpig": ["ally-switch", "extrasensory", "hypnosis", "mirror-coat", "round", "simple-beam", "whirlwind"],
    "flygon": ["first-impression", "flail", "quick-attack"],
    "zangoose": ["belly-drum", "counter", "disable", "double-hit", "fake-out", "feint", "final-gambit",
                 "flail", "night-slash", "quick-guard", "round", "snore"],
    "seviper": ["assurance", "brutal-swing", "final-gambit", "power-whip", "round", "scale-shot", "snore",
                "spit-up", "stockpile", "swallow", "switcheroo"],
    "kecleon": ["body-slam", "fake-out", "fire-punch", "first-impression", "ice-punch", "icy-wind",
                "knock-off", "low-kick", "mega-kick", "power-whip", "round", "scale-shot", "snore",
                "thunder-punch", "trick", "wonder-room"],
    "regirock": ["counter"],
    "regice": ["mirror-coat"],
    "registeel": ["metal-burst"],
    "latios": ["wish"],
    "porygon-z": ["confuse-ray", "metal-sound", "self-destruct", "volt-switch"],
    "cryogonal": ["aurora-veil", "explosion", "frost-breath"],
    "terrakion": ["head-smash"],
    "virizion": ["horn-leech"],
    "greninja": ["bounce", "brutal-swing", "counter", "dive", "flip-turn", "round", "skitter-smack",
                 "snore", "switcheroo"],
    "regieleki": ["safeguard"],
    "regidrago": ["safeguard"],
    "grafaiai": ["bite", "copycat", "cross-poison", "parting-shot", "swagger", "toxic-spikes"],
    "flamigo": ["double-team", "quick-guard", "sky-attack"],
    "dondozo": ["iron-tail", "thrash"],
    "tatsugiri-curly": TATSUGIRI_MOVES,
    "tatsugiri-droopy": TATSUGIRI_MOVES,
    "tatsugiri-stretchy": TATSUGIRI_MOVES,
}


def pokemon_id(cur, identifier):
    row = cur.execute("SELECT id FROM pokemon WHERE identifier = ?", (identifier,)).fetchone()
    if not row:
        raise SystemExit(f"no pokemon row for {identifier!r}")
    return row[0]


def relabel(name, label):
    """'Tatsugiri (Curly)' -> 'Tatsugiri (Droopy)'; also for the ja/zh names."""
    return f"{name.split(' (')[0]} ({label})"


def add_form_rows(cur):
    cols = ("type1, type2, base_hp, base_attack, base_defense, base_sp_atk, base_sp_def, "
            "base_speed, height, weight, base_experience, \"order\"")
    for pid, ident, label, sibling in FORM_ROWS:
        en, ja, zh, *rest = cur.execute(
            f"SELECT name_en, name_ja, name_zh, {cols} FROM pokemon WHERE id = ?", (sibling,)
        ).fetchone()
        cur.execute(
            f"""INSERT OR REPLACE INTO pokemon
                (id, identifier, name_en, name_ja, name_zh, {cols}, is_default)
                VALUES (?,?,?,?,?, ?,?,?,?,?,?,?,?,?,?,?,?, 0)""",
            (pid, ident, relabel(en, label), relabel(ja, label), relabel(zh, label), *rest),
        )
        for table in ("pokemon_abilities", "pokemon_moves", "pokemon_forms"):
            n = cur.execute(f"SELECT COUNT(*) FROM {table} WHERE pokemon_id = ?", (pid,)).fetchone()[0]
            if n == 0:
                raise SystemExit(f"{ident}: expected existing {table} rows for id {pid}, found none")
        print(f"  form row {pid:>6} {ident}")


def ability_id(cur, name):
    row = cur.execute(
        "SELECT id FROM abilities WHERE LOWER(name_en) = ? ORDER BY id LIMIT 1", (name.lower(),)
    ).fetchone()
    if not row:
        raise SystemExit(f"no ability row for {name!r}")
    return row[0]


def fix_names(cur):
    for ident, names in NAMES.items():
        cur.execute("UPDATE pokemon SET name_en = ?, name_ja = ?, name_zh = ? WHERE id = ?",
                    (*names, pokemon_id(cur, ident)))
        print(f"  {ident}: {', '.join(names)}")


def add_abilities(cur):
    ident, en, ja, zh, zh_hans = SPECIAL_ORDER
    cur.execute("UPDATE abilities SET identifier = ?, name_en = ? WHERE identifier = ?",
                (ident, en, SPECIAL_ORDER_WAS))
    if not cur.execute("SELECT 1 FROM abilities WHERE identifier = ?", (ident,)).fetchone():
        new_id = cur.execute("SELECT COALESCE(MAX(id), 0) + 1 FROM abilities").fetchone()[0]
        cur.execute(
            "INSERT INTO abilities (id, identifier, name_en, name_ja, name_zh, name_zh_hans)"
            " VALUES (?,?,?,?,?,?)", (new_id, ident, en, ja, zh, zh_hans))
        print(f"  + ability {en} (id {new_id})")
    for ident, ability in MEGA_ABILITIES.items():
        cur.execute(
            "INSERT OR IGNORE INTO pokemon_abilities (pokemon_id, ability_id, is_hidden, slot)"
            " VALUES (?, ?, 0, 1)", (pokemon_id(cur, ident), ability_id(cur, ability)))
        print(f"  {ident} -> {ability}")
    cur.execute(
        "INSERT OR IGNORE INTO pokemon_abilities (pokemon_id, ability_id, is_hidden, slot)"
        " VALUES (?, ?, 0, 4)", (pokemon_id(cur, "greninja"), ability_id(cur, "Battle Bond")))
    print("  greninja + Battle Bond")


def add_learnsets(cur):
    for ident, moves in LEARNSET.items():
        for move in moves:
            row = cur.execute("SELECT id FROM moves WHERE identifier = ?", (move,)).fetchone()
            if not row:
                raise SystemExit(f"no moves row for {move!r}")
            cur.execute("INSERT OR IGNORE INTO pokemon_moves (pokemon_id, move_id) VALUES (?, ?)",
                        (pokemon_id(cur, ident), row[0]))
    print(f"  {sum(map(len, LEARNSET.values()))} moves for {len(LEARNSET)} Pokémon")


def add_legality(cur):
    row = cur.execute("SELECT id FROM formats WHERE name = ?", (FORMAT,)).fetchone()
    if row:
        format_id = row[0]
    else:
        cur.execute("INSERT INTO formats (name, is_active) VALUES (?, 1)", (FORMAT,))
        format_id = cur.lastrowid
    seed_id = cur.execute("SELECT id FROM formats WHERE name = ?", (SEED_FROM,)).fetchone()
    if not seed_id:
        raise SystemExit(f"{SEED_FROM!r} must exist before seeding {FORMAT!r}")

    # Rebuild from scratch so a re-run is deterministic.
    cur.execute("DELETE FROM format_pokemon WHERE format_id = ?", (format_id,))
    cur.execute(
        "INSERT INTO format_pokemon (format_id, pokemon_id)"
        " SELECT ?, pokemon_id FROM format_pokemon WHERE format_id = ?", (format_id, seed_id[0]))
    seeded = cur.rowcount
    ids = [pokemon_id(cur, ident) for ident in NEWLY_USABLE]
    cur.executemany(
        "INSERT OR IGNORE INTO format_pokemon (format_id, pokemon_id) VALUES (?, ?)",
        [(format_id, pid) for pid in ids])
    total = cur.execute("SELECT COUNT(*) FROM format_pokemon WHERE format_id = ?", (format_id,)).fetchone()[0]
    print(f"  {FORMAT}: {seeded} seeded from {SEED_FROM} + {total - seeded} new = {total}")
    if total - seeded != len(NEWLY_USABLE):
        raise SystemExit(f"expected {len(NEWLY_USABLE)} additions over {SEED_FROM}, got {total - seeded}")


def main():
    conn = sqlite3.connect(DB)
    cur = conn.cursor()
    print("form rows")
    add_form_rows(cur)
    print("names")
    fix_names(cur)
    print("abilities")
    add_abilities(cur)
    print("learnsets")
    add_learnsets(cur)
    print("legality")
    add_legality(cur)
    conn.commit()

    print("\nformats:")
    for name, n in cur.execute(
        "SELECT f.name, COUNT(fp.pokemon_id) FROM formats f"
        " LEFT JOIN format_pokemon fp ON fp.format_id = f.id GROUP BY f.id ORDER BY f.name"):
        print(f"  {name:<16} {n}")
    bad = cur.execute(
        "SELECT p.identifier FROM pokemon_forms f JOIN pokemon p ON p.id = f.pokemon_id"
        " WHERE f.is_mega = 1 AND EXISTS (SELECT 1 FROM format_pokemon fp WHERE fp.pokemon_id = p.id)"
        " AND NOT EXISTS (SELECT 1 FROM pokemon_abilities pa WHERE pa.pokemon_id = p.id)").fetchall()
    print("legal megas without an ability:", [r[0] for r in bad] or "none")
    conn.close()


if __name__ == "__main__":
    main()

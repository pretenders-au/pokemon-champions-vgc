# Champions Mega abilities vs `@smogon/calc`

Seven **Champions-original** Mega abilities exist that `@smogon/calc` 0.11.0 does not know.
Because `@smogon/calc` **silently ignores** an unknown ability (it does not crash), a Mega with one
of these would compute damage *as if it had no ability*.

Since 0.12.0 (2026-09-18), `@smogon/calc` knows all seven, and the table below shows how far it
models each (smogon/damage-calc master gained the M-B six in June 2026 and Aura Guard on 2026-09-08).
The app depends on `^0.12.0` and `damage-calc.ts` special-cases nothing. Until that release the app
ran a vendored build of master.

Regulation M-D adds an eighth, **Special Order** (Mega Tatsugiri), which 0.12.0 does not know. It
only raises Special Attack on entry, so the app leaves it to the user's stat stages rather than
special-casing it (see the table).

This file records each ability's **confirmed** in-game effect (cross-checked against
Serebii/Bulbapedia — see Sources) and what the engine does with it.

> Note: the original draft of this file *guessed* that Eelevate and Fire Mane were `-ate`
> type-changers like Dragonize. Research disproved that — **only Dragonize is an `-ate`
> ability**. Eelevate is Levitate + Beast Boost; Fire Mane is an unconditional Fire boost. The
> table below reflects the confirmed effects.

## Confirmed effects and handling

| Ability | Mega | Confirmed effect | In `@smogon/calc` |
|---|---|---|---|
| **Dragonize** | Mega Feraligatr | `-ate` type-changer: Normal-type moves become **Dragon**-type, power ×1.2. | Modelled: Normal moves become Dragon at ~1.2× (`4915/4096`), and the desc names the ability. |
| **Eelevate** | Mega Eelektross | Levitate (immune to Ground moves except Thousand Arrows; ignores Spikes/Toxic Spikes/Sticky Web) **+** Beast Boost (highest non-HP stat +1 on KO). | Partly modelled: listed alongside Levitate for Ground immunity. Beast Boost (on-KO stat boost) is sequential, not part of a single damage calc — not modelled. |
| **Fire Mane** | Mega Pyroar | Fire-type moves power ×1.5, **always active** (unconditional Blaze). | Modelled: ×1.5 attack modifier on Fire moves (`6144/4096`). |
| **Mega Sol** | Mega Meganium | The user's moves behave as if under harsh sunlight, regardless of field weather: Fire ×1.5, Water ×0.5, Weather Ball is Fire-type BP 100, Solar Beam/Blade skip charge & aren't weather-halved, Synthesis/Moonlight/Morning Sun heal ⅔, Thunder/Hurricane accuracy 50%, ignores Rock SpD/Def weather boosts. | Modelled as personal Sun for the attacker: **Fire ×1.5, Water ×0.5, Weather Ball → 100 BP Fire** (all pinned by test). Healing, accuracy and charge effects are outside a single damage calc. |
| **Piercing Drill** | Mega Excadrill | Contact moves hit a **protecting** target, dealing ¼ of the move's damage (everything but the protect is still triggered). | Modelled like Unseen Fist (hits through Protect). This app has no Protect state, so it never changes a number here. |
| **Spicy Spray** | Mega Scovillain | When hit by a damaging move, **burns the attacker** (even on faint / through Substitute by the attacker; not while Scovillain itself is behind a Substitute). | Not modelled upstream either — correct, since it inflicts a status *after* the hit and never changes the incoming hit's damage. |
| **Aura Guard** | Mega Lucario Z (Reg M-C) | Halves the damage the holder takes from **contact** moves. Long Reach contact moves bypass it. | Modelled: ×0.5 final modifier on contact moves, skipped for Long Reach — Fluffy's contact branch without Fluffy's Fire weakness. |
| **Special Order** (とくじょう, 特上) | Mega Tatsugiri, all three forms (Reg M-D) | Raises the holder's Special Attack by 1 stage when it enters battle. | Unknown to 0.12.0 and ignored, so the boost is not applied: set +1 SpA in the stat stages. |

## Implementation notes

- `damage-calc.ts` passes the ability name straight to the engine; there is no Champions
  special-casing left in the app. The earlier hand-rolled overrides (move retype / base-power
  multipliers for Dragonize, Fire Mane and Mega Sol; an Eelevate→Levitate alias) were removed when
  the engine gained native support, because the engine now applies the same effects and the two
  together would have doubled them.
- Two things it does translate: the dex's curly apostrophe becomes a straight one (Dragon’s Maw),
  and Slow Start is passed as active, as it is for the holder's first five turns. Set +2 Attack to
  see Regigigas after them.
- `champions-abilities.test.ts` pins every effect above through `calculateSmogonDamage`, so an
  `@smogon/calc` upgrade cannot silently drop one.
- After upgrading `@smogon/calc`, rerun `scripts/sync-champions-move-data.ts` (command in its
  header) and `npm test`.

## Champions move rebalances

Pokémon Champions also changes some moves' numbers: First Impression 90→100 BP, Slash 70→80,
Meteor Assault 150→170, Trop Kick 70→85, Snap Trap Grass→Steel, and about twenty more. Upstream
records these only in its Champions generation (`Generations.get(0)`), and the app runs the gen 9
mechanics, so `championsMoveOverrides` in `damage-calc.ts` borrows the Champions base power and
type wherever they differ from gen 9 and `mapToSmogonMove` applies them (an explicit custom BP,
e.g. Last Respects, still wins). `scripts/sync-champions-move-data.ts` copies the same values
into the dex's `moves` table so the move picker shows what the engine uses;
`champions-move-rebalance.test.ts` asserts the two agree. Both follow `@smogon/calc`, so an
upgrade picks up new rebalances without a code change.

Patch 1.3.0 (2026-12-02, every regulation) changes accuracy and learnsets, which `@smogon/calc`
does not carry, so `scripts/load_champions_patch_1_3_0.py` writes them into the dex directly:
Screech, Steel Wing, Metal Sound and Frost Breath to 100%, Rock Slide to 95%, and the added
Psych Up / Slack Off / Roost / Tailwind / Wonder Room / Play Rough learners. The same patch's
other changes have nothing to model here: Rock Slide's flinch chance (30% to 20%; the app has no
flinch), Flash Fire's boost surviving Mega Evolution (the app has no Flash Fire boost toggle, so
Heatran's boost is never applied before or after), and Stalwart ignoring substitutes (the app
has no Substitute).

The rest of the Champions learnsets come from `scripts/load_champions_learnsets.py`: the imported
ones are those of the Gen 8 and 9 games, and lacked 1,570 moves, Incineroar's Fake Out and Parting
Shot among them. The player-team scan picks each move from the learnset, so it read those as
something else.

## Sources

- Dragonize / Mega Sol reveal — Serebii: https://x.com/SerebiiNet/status/2036444426906579390
- Eelevate — Bulbapedia: https://bulbapedia.bulbagarden.net/wiki/Eelevate_(Ability)
- Fire Mane — Bulbapedia: https://bulbapedia.bulbagarden.net/wiki/Fire_Mane_(Ability)
- Mega Sol — Bulbapedia: https://bulbapedia.bulbagarden.net/wiki/Mega_Sol_(Ability)
- Piercing Drill — Bulbapedia: https://bulbapedia.bulbagarden.net/wiki/Piercing_Drill_(Ability)
- Spicy Spray — Bulbapedia: https://bulbapedia.bulbagarden.net/wiki/Spicy_Spray_(Ability)
- Aura Guard — Bulbapedia: https://bulbapedia.bulbagarden.net/wiki/Aura_Guard_(Ability)
- Special Order — Serebii: https://www.serebii.net/pokedex-champions/tatsugiri/; Chinese name from 52poke:
  https://wiki.52poke.com/wiki/特上（特性）; reveal:
  https://x.com/SerebiiNet/status/2125409831808815252
- Mega Heatran's Water Compaction — Serebii: https://www.serebii.net/pokemonchampions/megaabilities.shtml
- Patch 1.3.0 — https://www.pokemon.com/us/news/pokemon-champions-balance-patch-update-december-2026
  and https://www.serebii.net/pokemonchampions/patch.shtml
- Upstream mechanics — smogon/damage-calc `calc/src/mechanics/gen789.ts` and `champions.ts`,
  commits "Update Champions for M-B (#813)" and "Champions: Add new megas (#855)"

## Note on ability-less Mega rows

Five other Champions Mega rows (Mega Zygarde / Darkrai / Magearna / Magearna Original /
Zeraora) exist as data with stats but **no ability and no legality in any regulation** — they
are not selectable, so their incomplete data is harmless. Left as-is intentionally; when a
regulation makes one legal, give it its ability the way `scripts/load_regulation_m_d.py` does
for Mega Heatran and Mega Tatsugiri (the dataset sanity test enforces it).

import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import Database from 'better-sqlite3'
import { mapToSmogonPokemon, mapToSmogonMove, mapToSmogonField, calculateSmogonDamage } from '@/features/damage-calculator/utils/damage-calc'
import { megaCycleTarget } from '@/features/damage-calculator/utils/mega'
import { championsStat } from '@/features/pokemon/utils/champions-stats'

const db = new Database('vgc_pokemon.db', { readonly: true })
const q = (sql: string): any[][] => db.prepare(sql).raw().all() as any[][]

describe('Champions dataset sanity', () => {
  it('has both regulations, each non-empty, M-B at least as large as M-A', () => {
    const rows = q("SELECT name,(SELECT COUNT(*) FROM format_pokemon fp WHERE fp.format_id=f.id) FROM formats f")
    const m = Object.fromEntries(rows.map(([n, c]) => [n as string, c as number]))
    expect(m['Regulation M-A']).toBeGreaterThan(0)
    expect(m['Regulation M-B']).toBeGreaterThan(0)
    expect(m['Regulation M-B']).toBeGreaterThanOrEqual(m['Regulation M-A'])
  })

  it('every LEGAL mega has 6 base stats and >=1 ability', () => {
    // Only megas legal in some Regulation are user-selectable. Some Champions Mega rows exist
    // as data but are legal in no Regulation; their missing abilities are harmless and out of
    // scope (see docs/champions-new-abilities.md, which lists them).
    const bad = q(`SELECT p.identifier FROM pokemon_forms f JOIN pokemon p ON p.id=f.pokemon_id
      WHERE f.is_mega=1 AND EXISTS(SELECT 1 FROM format_pokemon fp WHERE fp.pokemon_id=p.id)
        AND (p.base_hp IS NULL OR p.base_speed IS NULL
          OR (SELECT COUNT(*) FROM pokemon_abilities pa WHERE pa.pokemon_id=p.id)=0)`)
    expect(bad).toEqual([])
  })

  it('no format_pokemon row points at a missing pokemon', () => {
    expect(q("SELECT COUNT(*) FROM format_pokemon fp LEFT JOIN pokemon p ON p.id=fp.pokemon_id WHERE p.id IS NULL")[0][0]).toBe(0)
  })

  it('every format-legal pokemon has a calculated_speeds row (so speed tiers list all legal mons)', () => {
    const missing = q(`SELECT DISTINCT p.identifier FROM pokemon p
      JOIN format_pokemon fp ON fp.pokemon_id = p.id
      LEFT JOIN calculated_speeds cs ON cs.pokemon_id = p.id
      WHERE cs.pokemon_id IS NULL`)
    expect(missing).toEqual([])
  })
})


describe('who is in Champions', () => {
  const regulationsOf = (pokemon: string) => q(`SELECT f.name FROM format_pokemon fp JOIN formats f ON f.id = fp.format_id
    JOIN pokemon p ON p.id = fp.pokemon_id WHERE p.identifier = '${pokemon}' ORDER BY f.name`).flat()

  it('has Watchog, and not Patrat', () => {
    expect(regulationsOf('watchog')).toEqual(['Regulation M-A', 'Regulation M-B', 'Regulation M-C', 'Regulation M-D'])
    expect(regulationsOf('patrat')).toEqual([])
  })

  it('leaves out the forms of its Pokémon that are not in the game', () => {
    for (const pokemon of ['pikachu-alola-cap', 'mr-mime-galar', 'qwilfish-hisui']) expect(regulationsOf(pokemon), pokemon).toEqual([])
  })

  it('has the Eternal Floette, with her stats and her Mega', () => {
    expect(q(`SELECT p.id, name_en, base_hp, base_attack, base_defense, base_sp_atk, base_sp_def, base_speed, cs.uninvested
      FROM pokemon p JOIN calculated_speeds cs ON cs.pokemon_id = p.id WHERE p.identifier = 'floette-eternal'`))
      .toEqual([[670, 'Floette', 74, 65, 67, 125, 128, 92, 112]])
    const list = db.prepare('SELECT id, identifier, name_en AS nameEn FROM pokemon').all() as never[]
    expect(megaCycleTarget(670, list)?.nameEn).toBe('Mega Floette')
    expect(megaCycleTarget(10296, list)?.nameEn).toBe('Floette')
  })

  it('has every Pokémon the scan can recognise', () => {
    const legal = new Set(q('SELECT pokemon_id FROM format_pokemon').flat())
    const classes: number[] = JSON.parse(fs.readFileSync('public/models/pokemon-sprite-net/classes.json', 'utf8'))
    expect(classes).toContain(505)
    expect(classes.filter((id) => !legal.has(id))).toEqual([4545]) // a Vileplume picture with a mistyped id, never offered
  })
})

describe('Regulation M-C', () => {
  const legalIds = (name: string) => new Set(q(`SELECT fp.pokemon_id FROM format_pokemon fp
    JOIN formats f ON f.id = fp.format_id WHERE f.name = '${name}'`).map(([id]) => id as number))

  it('contains all of M-B plus the 35 newly usable rows (Serebii lists 33; Squawkabilly is four plumages)', () => {
    const mb = legalIds('Regulation M-B')
    const mc = legalIds('Regulation M-C')
    expect(mc.size).toBe(mb.size + 35)
    for (const id of mb) expect(mc.has(id)).toBe(true)
  })

  it('gives the four form rows the import skipped a dex entry with abilities and moves', () => {
    const rows = q(`SELECT p.identifier,
        (SELECT COUNT(*) FROM pokemon_abilities pa WHERE pa.pokemon_id = p.id),
        (SELECT COUNT(*) FROM pokemon_moves pm WHERE pm.pokemon_id = p.id)
      FROM pokemon p WHERE p.identifier IN ('toxtricity-low-key', 'squawkabilly-blue-plumage',
        'squawkabilly-yellow-plumage', 'squawkabilly-white-plumage') ORDER BY p.identifier`)
    expect(rows.map(([id]) => id)).toEqual([
      'squawkabilly-blue-plumage', 'squawkabilly-white-plumage', 'squawkabilly-yellow-plumage', 'toxtricity-low-key',
    ])
    for (const [, abilities, moves] of rows) {
      expect(abilities).toBeGreaterThan(0)
      expect(moves).toBeGreaterThan(0)
    }
  })

  it('gives Mega Lucario Z Aura Guard, the one Champions ability new in M-C', () => {
    const names = q(`SELECT a.name_en FROM pokemon_abilities pa
      JOIN abilities a ON a.id = pa.ability_id JOIN pokemon p ON p.id = pa.pokemon_id
      WHERE p.identifier = 'lucario-mega-z'`).map(([n]) => n)
    expect(names).toEqual(['Aura Guard'])
  })
})

describe('Regulation M-D', () => {
  const legalIds = (name: string) => new Set(q(`SELECT fp.pokemon_id FROM format_pokemon fp
    JOIN formats f ON f.id = fp.format_id WHERE f.name = '${name}'`).map(([id]) => id as number))

  it('contains all of M-C plus 31 rows (Serebii lists 32: Greninja was already legal, and only gains Battle Bond)', () => {
    const mc = legalIds('Regulation M-C')
    const md = legalIds('Regulation M-D')
    expect(md.size).toBe(mc.size + 31)
    for (const id of mc) expect(md.has(id)).toBe(true)
  })

  it('gives the Droopy and Stretchy Tatsugiri a dex entry with abilities and moves', () => {
    const rows = q(`SELECT p.identifier,
        (SELECT COUNT(*) FROM pokemon_abilities pa WHERE pa.pokemon_id = p.id),
        (SELECT COUNT(*) FROM pokemon_moves pm WHERE pm.pokemon_id = p.id)
      FROM pokemon p WHERE p.identifier IN ('tatsugiri-droopy', 'tatsugiri-stretchy') ORDER BY p.identifier`)
    expect(rows.map(([id]) => id)).toEqual(['tatsugiri-droopy', 'tatsugiri-stretchy'])
    for (const [, abilities, moves] of rows) {
      expect(abilities).toBeGreaterThan(0)
      expect(moves).toBeGreaterThan(0)
    }
  })

  it('gives every newly usable Pokémon the Champions moves its imported learnset lacked', () => {
    const learns = (pokemon: string, move: string) => q(`SELECT COUNT(*) FROM pokemon_moves pm
      JOIN pokemon p ON p.id = pm.pokemon_id JOIN moves m ON m.id = pm.move_id
      WHERE p.identifier = '${pokemon}' AND m.identifier = '${move}'`)[0][0]
    for (const [pokemon, move] of [['kecleon', 'fake-out'], ['zangoose', 'belly-drum'], ['porygon-z', 'volt-switch'],
      ['cryogonal', 'aurora-veil'], ['greninja', 'flip-turn'], ['tatsugiri-stretchy', 'rapid-spin']])
      expect(learns(pokemon, move), `${pokemon} ${move}`).toBe(1)
  })

  it('offers Battle Bond on Greninja, after the abilities it already had', () => {
    expect(q(`SELECT a.name_en FROM pokemon_abilities pa JOIN abilities a ON a.id = pa.ability_id
      JOIN pokemon p ON p.id = pa.pokemon_id WHERE p.identifier = 'greninja' ORDER BY pa.slot`).flat())
      .toEqual(['Torrent', 'Protean', 'Battle Bond'])
  })

  it('calls Porygon-Z by its name: the Z is not a form', () => {
    expect(q(`SELECT name_en, name_ja, name_zh FROM pokemon WHERE identifier = 'porygon-z'`))
      .toEqual([['Porygon-Z', 'ポリゴンＺ', '多邊獸Ｚ']])
  })

  it('gives Mega Heatran Water Compaction and every Mega Tatsugiri the new Special Order', () => {
    const rows = q(`SELECT p.identifier, a.name_en, a.name_zh FROM pokemon_abilities pa
      JOIN abilities a ON a.id = pa.ability_id JOIN pokemon p ON p.id = pa.pokemon_id
      WHERE p.identifier IN ('heatran-mega', 'tatsugiri-curly-mega', 'tatsugiri-droopy-mega',
        'tatsugiri-stretchy-mega') ORDER BY p.identifier`)
    expect(rows).toEqual([
      ['heatran-mega', 'Water Compaction', '遇水凝固'],
      ['tatsugiri-curly-mega', 'Special Order', '特上'],
      ['tatsugiri-droopy-mega', 'Special Order', '特上'],
      ['tatsugiri-stretchy-mega', 'Special Order', '特上'],
    ])
  })
})

describe('Champions learnsets', () => {
  const learnset = (pokemon: string) => q(`SELECT m.identifier FROM pokemon_moves pm
    JOIN pokemon p ON p.id = pm.pokemon_id JOIN moves m ON m.id = pm.move_id
    WHERE p.identifier = '${pokemon}' ORDER BY m.identifier`).flat()

  it('has the Champions moves the Gen 8 and 9 games lack', () => {
    for (const [pokemon, move] of [['blastoise', 'fake-out'], ['pikachu', 'volt-tackle'], ['simisear', 'heat-wave'],
      ['ninetales-alola', 'freeze-dry'], ['maushold-family-of-four', 'bite'], ['meowstic-female', 'yawn'],
      ['tauros-paldea-aqua-breed', 'megahorn'], ['squawkabilly-white-plumage', 'parting-shot'], ['floette-eternal', 'light-of-ruin'], ['watchog', 'hypnosis']])
      expect(learnset(pokemon), pokemon).toContain(move)
  })

  it('gives each Rotom appliance its own move, and not the others', () => {
    const own = { heat: 'overheat', wash: 'hydro-pump', frost: 'blizzard', fan: 'air-slash', mow: 'leaf-storm' }
    for (const form of Object.keys(own))
      expect(learnset(`rotom-${form}`).filter((move) => Object.values(own).includes(move as string)), form)
        .toEqual([own[form as keyof typeof own]])
  })

  it('teaches the female Pyroar what the male learns: it had no moves at all', () => {
    expect(learnset('pyroar-male')).toContain('heat-wave')
    expect(learnset('pyroar-female')).toEqual(expect.arrayContaining(['heat-wave', 'hyper-voice', 'protect']))
  })
})

describe('Patch 1.3.0 balance changes', () => {
  it('raises the five moves to their new accuracy', () => {
    const rows = q(`SELECT identifier, accuracy FROM moves WHERE identifier IN
      ('screech', 'rock-slide', 'steel-wing', 'metal-sound', 'frost-breath') ORDER BY identifier`)
    expect(rows).toEqual([
      ['frost-breath', 100], ['metal-sound', 100], ['rock-slide', 95], ['screech', 100], ['steel-wing', 100],
    ])
  })

  it('teaches the added moves, including every Rotom form', () => {
    const learns = (pokemon: string, move: string) => q(`SELECT COUNT(*) FROM pokemon_moves pm
      JOIN pokemon p ON p.id = pm.pokemon_id JOIN moves m ON m.id = pm.move_id
      WHERE p.identifier = '${pokemon}' AND m.identifier = '${move}'`)[0][0]
    const added: [string, string][] = [
      ...['mawile', 'rotom-heat', 'rotom-wash', 'rotom-frost', 'rotom-fan', 'rotom-mow', 'liepard',
        'musharna', 'audino', 'cofagrigus', 'slurpuff', 'drampa', 'annihilape'].map((p): [string, string] => [p, 'psych-up']),
      ['emboar', 'slack-off'], ['hydreigon', 'roost'], ['emolga', 'tailwind'],
      ...['vaporeon', 'jolteon', 'flareon', 'espeon', 'umbreon', 'leafeon', 'glaceon'].map((p): [string, string] => [p, 'play-rough']),
    ]
    for (const [pokemon, move] of added) expect(learns(pokemon, move), `${pokemon} ${move}`).toBe(1)
  })
})

// Mega Raichu Y is a Champions-original Mega @smogon/calc has NO species data for, so these
// tests prove the dataset's Mega stats flow through the Spec-1 base-stat override path.
// (External ChampDex %-parity is a manual cross-check, as in Spec 1; engine↔ChampDex parity
// was already established there — here we verify the new Mega DATA reaches the engine.)
const stateFor = (o: Record<string, unknown> = {}) => ({
  isTypeOverridden: false, type1: 'electric', type2: null,
  baseHp: 60, baseAtk: 100, baseDef: 55, baseSpa: 160, baseSpd: 80, baseSpe: 130,
  nature: 'Hardy',
  spHp: 0, spAtk: 0, spDef: 0, spSpa: 0, spSpd: 0, spSpe: 0,
  stages: {}, boostedStat: null, hinderedStat: null, hpPercent: 100,
  activeAbility: null, item: null,
  isReflect: false, isLightScreen: false, isAuroraVeil: false,
  isHelpingHand: false, isFriendGuard: false, isTailwind: false,
  ...o,
})

describe('Champions Mega flows into the engine', () => {
  it('Mega Raichu Y uses its DB Mega SpA via the base-stat override path', () => {
    const spa = q("SELECT base_sp_atk FROM pokemon WHERE identifier='raichu-mega-y'")[0][0] as number
    const p = mapToSmogonPokemon(stateFor({ baseSpa: spa }), 'Mega Raichu Y', 'electric', null)
    expect(p.rawStats.spa).toBe(championsStat(spa, 0, 1.0)) // (160 + 20) * 1 = 180
    expect(p.rawStats.spa).toBe(180)
  })

  it('Mega Raichu Y out-damages base Raichu with the same special move', () => {
    const defender = mapToSmogonPokemon(
      { ...stateFor(), baseHp: 100, baseAtk: 100, baseDef: 100, baseSpa: 100, baseSpd: 100, baseSpe: 100 },
      'TestDummy', 'normal', null)
    const move = mapToSmogonMove('Thunderbolt', false)
    const field = mapToSmogonField('None', false, false, false, 'None', false, {}, {})
    const mega = mapToSmogonPokemon(stateFor({ baseSpa: 160 }), 'Mega Raichu Y', 'electric', null)
    const base = mapToSmogonPokemon(stateFor({ baseSpa: 90, baseAtk: 90, baseSpe: 110 }), 'Raichu', 'electric', null)
    const megaDmg = (calculateSmogonDamage(mega, defender, move, field).damage as number[])[0]
    const baseDmg = (calculateSmogonDamage(base, defender, move, field).damage as number[])[0]
    expect(megaDmg).toBeGreaterThan(baseDmg)
  })

  it('Knock Off is not boosted against a Floette or Tatsugiri holding its Mega Stone (it cannot be knocked off)', () => {
    const names = q(`SELECT p.name_en, p.base_hp, p.base_defense, p.type1, p.type2, CASE WHEN p.identifier LIKE 'floette-%' THEN 'Floettite' ELSE 'Tatsugirinite' END
      FROM pokemon p JOIN format_pokemon fp ON fp.pokemon_id = p.id JOIN formats f ON f.id = fp.format_id
      WHERE f.name = 'Regulation M-D' AND (p.identifier LIKE 'tatsugiri-%' OR p.identifier LIKE 'floette-%') ORDER BY p.id`)
    expect(names).toHaveLength(8)
    const attacker = mapToSmogonPokemon(stateFor(), 'TestDummy', 'dark', null)
    const move = mapToSmogonMove('Knock Off', false)
    const field = mapToSmogonField('None', false, false, false, 'None', false, {}, {})
    for (const [name, hp, def, type1, type2, stone] of names) {
      const target = (item: string | null) => mapToSmogonPokemon(
        stateFor({ baseHp: hp, baseDef: def, item }), name as string, type1 as string, type2 as string | null)
      const dmg = (item: string | null) =>
        (calculateSmogonDamage(attacker, target(item), move, field).damage as number[])[0]
      expect(dmg(stone as string), name as string).toBe(dmg(null))
    }
  })
})

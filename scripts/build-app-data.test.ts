import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildAppData } from './build-app-data';

describe('the JSON the app reads', () => {
  it.each(Object.entries(buildAppData()))('public/%s matches vgc_pokemon.db', (file, text) => {
    // compared outside expect: a failure must not print both files
    const inSync = fs.readFileSync(`public/${file}`, 'utf8') === text;
    expect(inSync, `public/${file} is stale: run npx tsx scripts/build-app-data.ts and commit it`).toBe(true);
  });
});

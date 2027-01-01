import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchTeamFromUrl } from './paste-fetcher';

const TEAM = 'Garchomp @ Life Orb\nAbility: Rough Skin\n- Earthquake';
const CORSPROXY = 'https://corsproxy.io/?url=';
const ALLORIGINS = 'https://api.allorigins.win/raw?url=';

/** Each request in turn gets the next answer: a page, a status other than 200, or no connection. */
const answers = (...list: (string | number | Error)[]) => {
  const fetch = vi.fn(async () => {
    const next = list.shift();
    if (next === undefined) throw new Error('one request too many');
    if (next instanceof Error) throw next;
    return typeof next === 'number' ? new Response('', { status: next }) : new Response(next);
  });
  vi.stubGlobal('fetch', fetch);
  return () => fetch.mock.calls.map(([url]: unknown[]) => url);
};
const via = (proxy: string, url: string) => proxy + encodeURIComponent(url);

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllGlobals(); warn.mockRestore(); });

it('asks no site it does not know', async () => {
  const asked = answers();
  await expect(fetchTeamFromUrl('https://example.com/abc')).rejects.toThrow('Unsupported paste source.');
  expect(asked()).toEqual([]);
});

describe('Poképaste', () => {
  const RAW = 'https://pokepast.es/abc/raw';

  it.each(['https://pokepast.es/abc', ' https://pokepast.es/abc/ ', RAW])('reads the raw text of %s', async (url) => {
    const asked = answers(`\n${TEAM}\n`);
    expect((await fetchTeamFromUrl(url)).text).toBe(TEAM);
    expect(asked()).toEqual([via(CORSPROXY, RAW)]);
  });

  it.each([['an error', 500], ['no connection', new Error('offline')], ['a web page', ' <!DOCTYPE html><html></html>'], ['next to nothing', 'Not found']])(
    'goes to the second proxy when the first gives %s', async (_what, first) => {
      const asked = answers(first, TEAM);
      expect((await fetchTeamFromUrl(RAW)).text).toBe(TEAM);
      expect(asked()).toEqual([via(CORSPROXY, RAW), via(ALLORIGINS, RAW)]);
    });

  it('reports what the last proxy said', async () => {
    answers(new Error('offline'), 404);
    await expect(fetchTeamFromUrl(RAW)).rejects.toThrow('Failed to fetch from Pokepaste (Status: 404)');
    answers(404, '');
    await expect(fetchTeamFromUrl(RAW)).rejects.toThrow('Received invalid response from Pokepaste.');
    answers(404, new Error('offline'));
    await expect(fetchTeamFromUrl(RAW)).rejects.toThrow('offline');
  });
});

describe('Victory Road', () => {
  const PASTE = 'https://www.vrpastes.com/abc';
  const ARTICLE = 'https://victoryroadvgc.com/team';
  const page = (inner: string) => `<html><body>${inner}</body></html>`;

  it.each([PASTE, `${PASTE}/`, `${PASTE}/raw`])('reads the raw text of %s', async (url) => {
    const asked = answers(` ${TEAM} `);
    expect((await fetchTeamFromUrl(url)).text).toBe(TEAM);
    expect(asked()).toEqual([via(CORSPROXY, `${PASTE}/raw`)]);
  });

  it('takes the team out of the page when that is what it gets', async () => {
    const asked = answers(page(`<code>${TEAM}</code>`));
    expect((await fetchTeamFromUrl(PASTE)).text).toBe(TEAM);
    expect(asked()).toHaveLength(1);
  });

  it.each([['an error', 404], ['text that is no team', 'Gone.']])('looks at the page itself when the raw text is %s', async (_what, raw) => {
    const asked = answers(raw, page(`<pre class="x">${TEAM}</pre>`));
    expect((await fetchTeamFromUrl(PASTE)).text).toBe(TEAM);
    expect(asked()).toEqual([via(CORSPROXY, `${PASTE}/raw`), via(CORSPROXY, PASTE)]);
  });

  it('asks each address at both proxies before it gives up', async () => {
    const asked = answers(404, 404, 404, 404);
    await expect(fetchTeamFromUrl(PASTE)).rejects.toThrow('Failed to fetch team data from the provided URL.');
    expect(asked()).toEqual([via(CORSPROXY, `${PASTE}/raw`), via(CORSPROXY, PASTE), via(ALLORIGINS, `${PASTE}/raw`), via(ALLORIGINS, PASTE)]);
  });

  it('asks for an article once per proxy, as it has no raw text', async () => {
    const asked = answers(500, page('no team here'));
    await expect(fetchTeamFromUrl(ARTICLE)).rejects.toThrow('Could not find team data on the page. Please copy and paste manually.');
    expect(asked()).toEqual([via(CORSPROXY, ARTICLE), via(ALLORIGINS, ARTICLE)]);
  });

  it.each([
    ['<div class="a paste-content b">', '</div>'],
    ['<textarea id="copy-text" hidden>', '</textarea>'],
  ])('finds it in %s, without tags and entities', async (before, after) => {
    answers(page(`<code>const a = 1</code>${before}Kommo-o @ King&#039;s Rock<br>\nAbility:&nbsp;&lt;&quot;A&amp;B&quot;&gt;${after}`));
    expect((await fetchTeamFromUrl(ARTICLE)).text).toBe('Kommo-o @ King\'s Rock\nAbility: <"A&B">');
  });
});

/**
 * Service to fetch team data from various paste sites
 */

const PROXIES = [
  'https://corsproxy.io/?url=',
  'https://api.allorigins.win/raw?url=',
];

/** Gets a page of the site through one of the proxies. */
type Get = (url: string) => Promise<Response>;

export const fetchTeamFromUrl = async (url: string): Promise<{ text: string }> => {
  const pasteUrl = url.trim();
  const isPokepaste = pasteUrl.includes('pokepast.es');

  if (!isPokepaste && !pasteUrl.includes('victoryroadvgc.com') && !pasteUrl.includes('vrpastes.com')) {
    throw new Error('Unsupported paste source.');
  }

  let lastError: any;

  for (const proxy of PROXIES) {
    const get: Get = (target) => fetch(`${proxy}${encodeURIComponent(target)}`);
    try {
      return { text: await (isPokepaste ? fetchFromPokepaste(pasteUrl, get) : fetchFromVictoryRoad(pasteUrl, get)) };
    } catch (err: any) {
      console.warn(`Proxy ${proxy} failed:`, err.message);
      lastError = err;
    }
  }

  throw lastError;
};

/** Where a paste is plain text. */
const rawUrl = (url: string) => (url.endsWith('/raw') ? url : url.replace(/\/$/, '') + '/raw');

const looksLikeShowdown = (text: string) => text.includes('@') || text.includes('Ability:');

const fetchFromPokepaste = async (url: string, get: Get): Promise<string> => {
  const response = await get(rawUrl(url));
  if (!response.ok) {
    throw new Error(`Failed to fetch from Pokepaste (Status: ${response.status})`);
  }

  const text = await response.text();
  if (text.length < 10 || text.trim().startsWith('<!DOCTYPE')) {
    throw new Error('Received invalid response from Pokepaste.');
  }

  return text.trim();
};

const fetchFromVictoryRoad = async (url: string, get: Get): Promise<string> => {
  // Articles on victoryroadvgc.com have no raw text, pastes on vrpastes.com do.
  const targetUrl = url.includes('vrpastes.com') ? rawUrl(url) : url;
  const response = await get(targetUrl);

  if (response.ok) {
    const content = (await response.text()).trim();
    // A /raw URL may redirect to the main page, which has the team in its HTML.
    if (content.startsWith('<')) return extractFromHtml(content);
    if (looksLikeShowdown(content)) return content;
  }

  // If /raw failed or returned something weird, try the original URL for HTML extraction
  if (targetUrl !== url) {
    const page = await get(url);
    if (page.ok) return extractFromHtml(await page.text());
  }

  throw new Error('Failed to fetch team data from the provided URL.');
};

const extractFromHtml = (html: string): string => {
  // Common patterns for showdown text in HTML
  const patterns = [
    /<code[^>]*>([\s\S]*?)<\/code>/i,
    /<pre[^>]*>([\s\S]*?)<\/pre>/i,
    /<div[^>]*class="[^"]*paste-content[^"]*"[^>]*>([\s\S]*?)<\/div>/i,
    /id="copy-text"[^>]*>([\s\S]*?)<\/textarea>/i, // Common hidden textarea for copying
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match && match[1]) {
      // Unescape and clean
      const text = match[1]
        .replace(/<[^>]*>?/gm, '') // Remove nested tags
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .trim();

      // Final check: does it actually look like Showdown?
      if (looksLikeShowdown(text)) return text;
    }
  }

  throw new Error('Could not find team data on the page. Please copy and paste manually.');
};

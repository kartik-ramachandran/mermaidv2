export type CommunityIntegration = {
  name: string;
  url: string;
  category: string;
  native: boolean;
};

const CATALOG_URL = 'https://raw.githubusercontent.com/mermaid-js/mermaid/develop/packages/mermaid/src/docs/ecosystem/integrations-community.md';

/** Loads Mermaid's official community catalogue so the Hub stays current automatically. */
export async function loadCommunityIntegrations(): Promise<CommunityIntegration[]> {
  const response = await fetch(CATALOG_URL);
  if (!response.ok) throw new Error(`Catalogue request failed (${response.status})`);
  return parseCommunityIntegrations(await response.text());
}

export function parseCommunityIntegrations(markdown: string): CommunityIntegration[] {
  const integrations: CommunityIntegration[] = [];
  let category = 'Official';
  for (const line of markdown.split('\n')) {
    const heading = /^###\s+(.+)$/.exec(line);
    if (heading) { category = heading[1].trim(); continue; }
    if (!/^\s*(?:- |\|)/.test(line)) continue;
    const native = line.includes('✅');
    const links = line.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g);
    for (const match of links) {
      const name = match[1].replace(/[🐙🎡🦊🌀🔴🔗]/gu, '').trim();
      if (!name || name.length < 2) continue;
      integrations.push({ name, url: match[2], category, native });
    }
  }
  return integrations.filter((item, index, all) => all.findIndex((other) => other.url === item.url) === index);
}

export const integrationCatalogSource = CATALOG_URL;

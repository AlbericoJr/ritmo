// The active tab lives in the URL as ?aba=<slug> so reload keeps the tab,
// browser back/forward walks between tabs and links are shareable. The
// overview tab is the bare root (no parameter), matching the historical URL.
// A search param is the least invasive route here: the app is a single
// client shell (ssr: false) whose state (habits, auth, sync) must survive
// tab changes, so App Router segments would either remount that state or
// need parallel-route plumbing for no user-visible gain.
export type Tab = 'overview' | 'habits' | 'stats' | 'reports' | 'achievements';

export const TAB_PARAM = 'aba';

const TAB_SLUGS: Record<Tab, string | null> = {
  overview: null,
  habits: 'habitos',
  stats: 'estatisticas',
  reports: 'relatorios',
  achievements: 'conquistas',
};

const SLUG_TABS = new Map(
  Object.entries(TAB_SLUGS)
    .filter((entry): entry is [Tab, string] => entry[1] !== null)
    .map(([tab, slug]) => [slug, tab]),
);

// Unknown or missing slugs fall back to the overview instead of breaking.
export function tabFromSearch(search: string): Tab {
  const slug = new URLSearchParams(search).get(TAB_PARAM);
  return (slug && SLUG_TABS.get(slug)) || 'overview';
}

// Builds the search string for a tab, preserving unrelated parameters
// (auth callbacks and friends) already in the URL.
export function searchForTab(tab: Tab, currentSearch: string): string {
  const params = new URLSearchParams(currentSearch);
  const slug = TAB_SLUGS[tab];
  if (slug) params.set(TAB_PARAM, slug);
  else params.delete(TAB_PARAM);
  const search = params.toString();
  return search ? `?${search}` : '';
}

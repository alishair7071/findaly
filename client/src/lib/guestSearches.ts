const KEY = 'findaly-searches';
const MOST = 10;

/** A guest has no account, so this browser remembers the ids of their searches. */
export function guestSearches(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export const rememberSearch = (id: string) =>
  localStorage.setItem(KEY, JSON.stringify([id, ...guestSearches()].slice(0, MOST)));

export const forgetSearch = (id: string) =>
  localStorage.setItem(KEY, JSON.stringify(guestSearches().filter((known) => known !== id)));

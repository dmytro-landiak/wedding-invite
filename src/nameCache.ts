// The envelope name is kept in the guest's own browser, so a returning guest sees it before the slow web app answers.
const KEY = 'wi:env-name:';

/** localStorage, or null where the browser blocks it. */
export function localStore(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readName(storage: Storage | null, token: string): string {
  try {
    return storage?.getItem(KEY + token) ?? '';
  } catch {
    return '';
  }
}

export function saveName(storage: Storage | null, token: string, name: string): void {
  try {
    storage?.setItem(KEY + token, name);
  } catch {
    // Full or blocked storage only costs the instant name next time.
  }
}

export function forgetName(storage: Storage | null, token: string): void {
  try {
    storage?.removeItem(KEY + token);
  } catch {
    // Nothing to forget.
  }
}

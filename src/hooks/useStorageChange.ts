import { useEffect } from 'react';

/** Calls `onChange`, which has to be stable, when another window — the floating one, another tab — writes `key`. */
export function useStorageChange(key: string, onChange: () => void) {
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === key) onChange(); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, onChange]);
}

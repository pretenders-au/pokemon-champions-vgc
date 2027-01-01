import { useCallback, useState } from 'react';
import { useStorageChange } from '@/hooks/useStorageChange';
import { BATTLE_ID_KEY, clearBattleRoster, readBattleId, readBattleRoster, saveBattleRoster } from './battleRoster';

const read = () => ({ roster: readBattleRoster(), battleId: readBattleId() });

export function useBattleRoster() {
  const [battle, setBattle] = useState<ReturnType<typeof read>>(read);
  const confirmRoster = useCallback((ids: number[]) => {
    if (ids.length === 0) return;
    saveBattleRoster(ids);
    setBattle({ roster: ids, battleId: readBattleId() });
  }, []);
  const clearRoster = useCallback(() => {
    clearBattleRoster();
    setBattle((b) => ({ ...b, roster: null }));
  }, []);
  // The floating window or the app confirmed a roster the other one should use too.
  const followOtherWindow = useCallback(() => setBattle(read()), []);
  useStorageChange(BATTLE_ID_KEY, followOtherWindow);
  return { ...battle, confirmRoster, clearRoster };
}

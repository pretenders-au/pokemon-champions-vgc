import { useCallback, useEffect, useState } from 'react';
import { scanFrame, DEFAULT_DEPS, getEngineSetting, type TeamScanDeps, type LegalIdsBySide } from './scanFrame';
import { type ScanMode } from './scanTargets';
import type { SlotResult } from './types';

export type ScanStatus = 'idle' | 'scanning' | 'done' | 'error';
export type { ScanEngine } from './scanFrame';
export { DEFAULT_DEPS, type TeamScanDeps } from './scanFrame';

export function useTeamScan(
  legalIds: LegalIdsBySide, deps: TeamScanDeps = DEFAULT_DEPS,
  { active = true, includePlayerPreview = false }: { active?: boolean; includePlayerPreview?: boolean } = {},
) {
  const [status, setStatus] = useState<ScanStatus>('idle');
  const [slots, setSlots] = useState<SlotResult[]>([]);
  const [mode, setMode] = useState<ScanMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Warm the model while the user chooses a screenshot, only on an open
  // scanner. The calculator also mounts a closed modal.
  useEffect(() => {
    if (active && deps === DEFAULT_DEPS && getEngineSetting() !== 'descriptor') void DEFAULT_DEPS.loadClassifier();
  }, [active, deps]);

  const scan = useCallback(async (blob: Blob) => {
    setStatus('scanning'); setError(null);
    try {
      const image = await deps.blobToRgbaImage(blob);
      const result = await scanFrame(image, legalIds, deps, includePlayerPreview);
      setMode(result.mode);
      setSlots(result.slots);
      setStatus('done');
    } catch (e) {
      console.error('[scan] failed', e);
      setError((e as Error).message); setStatus('error');
    }
  }, [legalIds, deps, includePlayerPreview]);

  const reset = useCallback(() => { setStatus('idle'); setSlots([]); setMode(null); setError(null); }, []);

  return { status, slots, mode, error, scan, reset };
}

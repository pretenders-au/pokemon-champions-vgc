import { useEffect, useMemo, useState } from 'react';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { useTeamScan } from './useTeamScan';
import type { LegalIdsBySide } from './scanFrame';
import { filePickerSource, cameraSource, type CaptureSource } from './captureSource';
import { SCAN_CONFIRM_MAX_SLOTS } from './ScanConfirmView';
import { seedRoster, updateEntryId, type ScanEntry } from './roster';

interface OpponentScanFlowOptions {
  pokemonList: PokemonBaseStats[];
  legalIds: LegalIdsBySide;
  active?: boolean;
  includePlayerPreview?: boolean;
  opponentOnly?: boolean;
  onBeforeScan?: () => void;
}

export function useOpponentScanFlow({
  pokemonList, legalIds, active = true, includePlayerPreview = false, opponentOnly = false, onBeforeScan,
}: OpponentScanFlowOptions) {
  const byId = useMemo(() => new Map(pokemonList.map((p) => [p.id, p])), [pokemonList]);
  const { status, slots, mode, error, scan, reset } = useTeamScan(legalIds, undefined, { active, includePlayerPreview });
  const [roster, setRoster] = useState<ScanEntry[]>([]);
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [cropping, setCropping] = useState(false);

  useEffect(() => {
    if (status !== 'done') return;
    const seeded = seedRoster(slots);
    setRoster(opponentOnly ? seeded.filter((e) => e.side !== 'player').slice(0, SCAN_CONFIRM_MAX_SLOTS) : seeded);
  }, [status, slots, opponentOnly]);

  const runScan = async (blob: Blob) => {
    onBeforeScan?.();
    setPendingBlob(blob);
    await scan(blob);
  };
  const captureFrom = async (source: CaptureSource) => {
    const frame = await source.capture();
    if (frame) await runScan(frame.blob);
  };
  const setEntryId = (i: number, id: number | null) => setRoster((r) => updateEntryId(r, i, id));
  const resetFlow = () => { reset(); setRoster([]); setPendingBlob(null); setCropping(false); };

  return {
    status, slots, mode, error, scan, byId, roster, setRoster,
    pendingBlob, cropping, setCropping, runScan, setEntryId, resetFlow,
    pickFile: () => captureFrom(filePickerSource),
    pickCamera: () => captureFrom(cameraSource),
  };
}

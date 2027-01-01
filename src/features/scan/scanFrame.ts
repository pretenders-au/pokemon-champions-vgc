import { scanTeamImage as realScan } from './scanImage';
import { loadReferenceDescriptors, filterByFormatLegal } from './referenceData';
import { blobToRgbaImage as realLoad } from './imageLoading';
import { cropImage } from './segmentation';
import { detectScanTargets, type ScanMode } from './scanTargets';
import { computeDescriptor } from './fingerprint';
import { matchTile } from './match';
import { loadClassifier, type Classifier } from './classifier';
import type { Candidate, ReferenceEntry, RgbaImage, ScanSide, SlotResult, TileBox } from './types';
import type { CapturedFrame } from './captureSource';

export type ScanEngine = 'auto' | 'classifier' | 'descriptor';

const CLASSIFIER_CONFIDENCE_THRESHOLD = 0.5;

export function getEngineSetting(): ScanEngine {
  const stored = localStorage.getItem('scan.engine');
  return stored === 'classifier' || stored === 'descriptor' ? stored : 'auto';
}

export interface TeamScanDeps {
  loadRefs: () => Promise<ReferenceEntry[]>;
  blobToRgbaImage: (blob: Blob) => Promise<RgbaImage>;
  scanTeamImage: (img: RgbaImage, refs: ReferenceEntry[], topN: number) => SlotResult[];
  detectScanTargets?: typeof detectScanTargets;
  cropImage?: (img: RgbaImage, box: TileBox) => RgbaImage;
  matchTile?: (img: RgbaImage, refs: ReferenceEntry[], topN: number) => Candidate[];
  loadClassifier?: () => Promise<Classifier | null>;
}

export const DEFAULT_DEPS: Required<TeamScanDeps> = {
  loadRefs: loadReferenceDescriptors,
  blobToRgbaImage: realLoad,
  scanTeamImage: realScan,
  detectScanTargets,
  cropImage,
  matchTile: (img, refs, topN) => matchTile(computeDescriptor(img), refs, topN),
  loadClassifier,
};

export interface ScanFrameResult {
  mode: ScanMode | null;
  slots: SlotResult[];
}

export type LegalIdsBySide =
  | Set<number>
  | ((side: ScanSide | undefined, mode: ScanMode | null) => Set<number>);

export async function scanFrame(
  image: RgbaImage | Promise<RgbaImage>,
  legalIds: LegalIdsBySide,
  deps: TeamScanDeps = DEFAULT_DEPS,
  includePlayerPreview = false,
): Promise<ScanFrameResult> {
  const engine = getEngineSetting();
  const resolve = (side: ScanSide | undefined, mode: ScanMode | null): Set<number> =>
    typeof legalIds === 'function' ? legalIds(side, mode) : legalIds;
  let allRefs: ReferenceEntry[] | undefined;
  // Descriptor references are filtered per resolved mask; the cache keeps the
  // plain-Set path to a single filter pass, exactly as before.
  const refsCache = new Map<Set<number>, ReferenceEntry[]>();
  const refsFor = async (set: Set<number>): Promise<ReferenceEntry[]> => {
    allRefs ??= await deps.loadRefs();
    let r = refsCache.get(set);
    if (!r) { r = filterByFormatLegal(allRefs, set); refsCache.set(set, r); }
    return r;
  };

  // Callers that inject only the legacy 3-dep shape (no target/classifier deps
  // overridden) get the original scanTeamImage-only behavior, regardless of the
  // engine setting — there's no classifier/target pipeline to route through.
  const hasTargetPipelineDeps =
    deps.detectScanTargets != null ||
    deps.cropImage != null ||
    deps.matchTile != null ||
    deps.loadClassifier != null;

  if (engine === 'descriptor' || (engine !== 'classifier' && !hasTargetPipelineDeps)) {
    console.log('[scan] engine: descriptor');
    return { mode: null, slots: deps.scanTeamImage(await image, await refsFor(resolve(undefined, null)), 3) };
  }

  const detectTargets = deps.detectScanTargets ?? DEFAULT_DEPS.detectScanTargets;
  const crop = deps.cropImage ?? DEFAULT_DEPS.cropImage;
  const matchTileFn = deps.matchTile ?? DEFAULT_DEPS.matchTile;
  const loadClassifierFn = deps.loadClassifier ?? DEFAULT_DEPS.loadClassifier;

  // Start loading the model while the browser decodes the screenshot.
  const loading = loadClassifierFn();
  const decoded = await image;
  const { mode, targets } = detectTargets(decoded, true, includePlayerPreview);
  const classifier = await loading;
  // Crops are kept (for correction capture) only when the whole opponent column was found:
  // with a card missed, boxes straddle two cards and slot N is no longer card N, so a
  // re-pick made by card position would label the wrong pixels.
  const keepCrops = mode === 'team' && targets.filter((t) => t.side === 'opponent').length === 6;
  const slots: SlotResult[] = [];
  for (const { box, side, hpPercent } of targets) {
    // Team targets are opponent-first. The overlay shows the first six and
    // routes empty scans by checking *all* candidates. Import can reveal
    // later slots after a removal, so it always requests both sides.
    if (!includePlayerPreview && mode === 'team' && side === 'player' &&
        slots.length >= 6 && slots.some(s => s.candidates.length > 0)) break;
    const tile = crop(decoded, box);
    const mask = resolve(side, mode);
    const classifierCandidates = classifier ? await classifier.classify(tile, mask, 3) : [];
    const useDescriptorFallback =
      engine === 'auto' && (!classifier || (classifierCandidates[0]?.score ?? 0) < CLASSIFIER_CONFIDENCE_THRESHOLD);
    const candidates = useDescriptorFallback ? matchTileFn(tile, await refsFor(mask), 3) : classifierCandidates;
    slots.push({ box, side, hpPercent, candidates, ...(keepCrops && { crop: tile }) });
  }
  console.log(`[scan] mode: ${mode}, engine: ${classifier ? 'classifier' : 'descriptor'} (${engine})`);
  return { mode, slots };
}

export async function ingestFrame(
  frame: CapturedFrame,
  legalIds: LegalIdsBySide,
  deps: TeamScanDeps = DEFAULT_DEPS,
): Promise<ScanFrameResult> {
  const image = deps.blobToRgbaImage(frame.blob);
  return scanFrame(image, legalIds, deps, true);
}

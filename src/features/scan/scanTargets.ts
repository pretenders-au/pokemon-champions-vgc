// src/features/scan/scanTargets.ts
// Decides what a screenshot is (team preview vs in-battle) and where the
// classifiable sprites are. A screenshot is EITHER battle OR team select,
// never both: battle iff the opponent plate PAIR is found, or — for one-Pokemon-left and
// singles frames — a panel on either side verifies as a real battle plate
// (HP-bar strip; see plateVerify.ts). A >=4-card stack decides team FIRST,
// so the magenta top card of a team-preview column can't masquerade as a
// single plate. When the fast path comes up empty or clearly short, the
// game rectangle is inferred from color anchors (browser chrome, video
// frames, photo margins) and detection re-runs inside it.
import {
  cropImage,
  detectOpponentSpriteBoxes,
  detectPlayerSpriteBoxes,
} from './segmentation';
import { detectBattleIcons, detectBattlePanels } from './battleDetection';
import { inferGameRectCandidates } from './gameRect';
import { readHpFromPanel } from './hpText';
import { isBattlePlate } from './plateVerify';
import type { RgbaImage, ScanSide, TileBox } from './types';

export type ScanMode = 'team' | 'battle';

export interface ScanTarget {
  box: TileBox;
  side: ScanSide;
  /** Battle mode only; filled in by the HP reader (null until it lands / when unreadable). */
  hpPercent: number | null;
}

export interface ScanDetection {
  mode: ScanMode;
  targets: ScanTarget[];
  /** Set when detection ran inside an inferred game rectangle. */
  gameRect: TileBox | null;
}

function battleTargets(
  img: RgbaImage,
  side: ScanSide,
  panels: TileBox[] = detectBattlePanels(img, side),
): ScanTarget[] {
  const icons = detectBattleIcons(img, side, panels);
  return panels.map((panel, i) => ({
    box: icons[i],
    side,
    hpPercent: readHpFromPanel(img, panel, undefined, side === 'opponent' ? 'percent' : 'fraction')?.percent ?? null,
  })).filter((target) => target.box != null);
}

function teamTargets(img: RgbaImage, cards: TileBox[], includePlayerPreview: boolean): ScanTarget[] {
  const targets: ScanTarget[] = cards.map(box => ({ box, side: 'opponent', hpPercent: null }));
  // A short column can put player cards in the overlay's first six slots,
  // and their count also participates in choosing a fallback game rect.
  if (includePlayerPreview || cards.length < 6) {
    for (const box of detectPlayerSpriteBoxes(img)) targets.push({ box, side: 'player', hpPercent: null });
  }
  return targets;
}

// Real battle plates sit side by side on one row; a name banner plus a
// clipped top team-card can also count 2 blobs, but stacked vertically.
function isPlatePairRow(panels: TileBox[]): boolean {
  if (panels.length !== 2) return false;
  const [a, b] = panels;
  return b.x >= a.x + a.w && Math.abs(a.y - b.y) < Math.max(a.h, b.h) * 1.5;
}

// A genuine team-select opponent column stacks its cards at one x — but a
// species-dependent sprite or two can sit off-column (04-17-17: xs
// 681,681,681,746,748,906 → min-max span 225 > 0.5*meanW, yet it is a real
// 6-card column). So don't gate on min-max span, which one outlier blows out;
// require a CLUSTER: >=4 cards within 0.5*meanW of the MEDIAN x. Battle-frame
// magenta noise (shiny models, facecam, arena tint) also reaches the >=4 count
// but scatters horizontally (measured 1.9-6.9x meanW), landing only ~2 cards in
// the cluster, so it still can't steal battle mode. Cards vote with their
// `vote` geometry (the pick rule this threshold was measured against) when
// present — crop boxes may sit elsewhere (see detectOpponentSpriteBoxes).
function isCardColumn(cards: TileBox[]): boolean {
  if (cards.length < 4) return false;
  const xs = cards.map((c) => c.vote?.x ?? c.x).sort((a, b) => a - b);
  const meanW = cards.reduce((s, c) => s + (c.vote?.w ?? c.w), 0) / cards.length;
  const medX = xs[Math.floor(xs.length / 2)];
  const tol = meanW * 0.5;
  return xs.filter((x) => Math.abs(x - medX) <= tol).length >= 4;
}

function detect(img: RgbaImage, includePlayerPreview: boolean): { mode: ScanMode; targets: ScanTarget[] } {
  // Rung 1: the opponent plate pair — unchanged, zero regression risk.
  const oppPanels = detectBattlePanels(img, 'opponent');
  if (isPlatePairRow(oppPanels)) {
    return { mode: 'battle', targets: [...battleTargets(img, 'opponent', oppPanels), ...battleTargets(img, 'player')] };
  }
  // Rung 2: card-stack guard — a genuine team screen is decided by its
  // strongest structure before single-plate evidence is consulted (the
  // clipped magenta top card can otherwise masquerade as a plate). The >=4
  // opponent cards must form an aligned COLUMN: battle-frame magenta noise
  // also reaches the count but scatters horizontally, so it must not win here.
  const oppCards = detectOpponentSpriteBoxes(img);
  if (isCardColumn(oppCards)) {
    return { mode: 'team', targets: teamTargets(img, oppCards, includePlayerPreview) };
  }
  // Rung 3: any panel on EITHER side verified as a real battle plate (HP
  // bar strip / readable HP) wins battle mode. Only verified panels become
  // targets — an unverified magenta blob next to a verified plate stays out.
  const verifiedOpp = oppPanels.filter((p) => isBattlePlate(img, p, 'percent'));
  const verifiedPlayer = detectBattlePanels(img, 'player').filter((p) => isBattlePlate(img, p, 'fraction'));
  if (verifiedOpp.length || verifiedPlayer.length) {
    return {
      mode: 'battle',
      targets: [...battleTargets(img, 'opponent', verifiedOpp), ...battleTargets(img, 'player', verifiedPlayer)],
    };
  }
  // Rung 4: today's fallback.
  return { mode: 'team', targets: teamTargets(img, oppCards, includePlayerPreview) };
}

// Full-frame team screenshots find >=4 opponent cards; battle frames find 2
// plates. Anything below that means the game likely does not fill the frame.
function isConfident(result: { mode: ScanMode; targets: ScanTarget[] }): boolean {
  if (result.mode === 'battle') return true;
  return result.targets.filter((t) => t.side === 'opponent').length >= 4;
}

export function detectScanTargets(img: RgbaImage, allowInfer = true, includePlayerPreview = true): ScanDetection {
  const fast = detect(img, includePlayerPreview);
  if (isConfident(fast) || !allowInfer) return { ...fast, gameRect: null };

  // Try candidate game rects strongest-anchor-first; the first one whose
  // re-detection is CONFIDENT wins. Single-plate hypotheses (and junk blobs
  // from plate-colored Pokemon bodies) are validated by this re-detection —
  // a wrong rect yields no verified plates / no card column and is skipped.
  // ponytail: worst case ~8 crop+detect passes on the main thread (rect
  // candidates are capped in inferGameRectCandidates); move to a worker if
  // scan latency becomes visible.
  let fallback: ScanDetection | null = null;
  for (const rect of inferGameRectCandidates(img)) {
    const inner = detect(cropImage(img, rect), includePlayerPreview);
    const shifted: ScanDetection = {
      mode: inner.mode,
      gameRect: rect,
      targets: inner.targets.map((t) => ({
        ...t,
        box: { ...t.box, x: t.box.x + rect.x, y: t.box.y + rect.y },
      })),
    };
    if (isConfident(inner)) return shifted;
    if (!fallback && inner.targets.length > fast.targets.length) fallback = shifted;
  }
  return fallback ?? { ...fast, gameRect: null };
}

import React, { useEffect, useState } from 'react';

const loaders: (() => Promise<void>)[] = [];

// Not React.lazy: that holds a view back for up to 300 ms after its file has arrived. Here it shows at
// once, and a view that is already there renders as if it had been part of the app from the start.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function view<C extends React.ComponentType<any>>(load: () => Promise<{ default: C }>): React.FC<React.ComponentProps<C>> {
  let View: C | undefined;
  const fetchView = () => load().then((m) => { View = m.default; });
  loaders.push(fetchView);
  return (props) => {
    const [, update] = useState(false);
    const Loaded = View;
    useEffect(() => {
      if (!Loaded) fetchView().then(() => update(true), (error) => update(() => { throw error; }));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return Loaded ? <Loaded {...props} /> : null;
  };
}

// Each of these is a file of its own, fetched when it is first shown or by prefetchViews.
export const DamageCalculator = view(() => import('@/pages/DamageCalculator'));
export const TeamsPage = view(() => import('@/pages/Teams'));
export const TeamDetailPage = view(() => import('@/pages/TeamDetail'));
export const EvSpConverter = view(() => import('@/pages/EvSpConverter'));
export const SpeedTierList = view(() => import('@/pages/SpeedTierList'));
export const ScanOpponentPage = view(() => import('@/pages/ScanOpponent'));
export const NotFound = view(() => import('@/pages/NotFound'));
export const OverlayApp = view(() => import('@/features/overlay/OverlayApp'));
export const ScanTeamModal = view(() => import('@/features/scan/ScanTeamModal'));
export const ArenaPlayerScanReview = view(() =>
  import('@/features/scan/ArenaPlayerScanReview').then((m) => ({ default: m.ArenaPlayerScanReview })));

/** Fetches every view in the background, so that opening one later neither waits nor needs the network. */
export const prefetchViews = () => loaders.forEach((load) => void load().catch(() => {}));

/**
 * Holds views that may still have to be fetched. When that fails (offline, or a new version was
 * deployed) it says so in the view's place. It never reloads by itself: the matchup on screen and a
 * half-typed team live in memory only.
 */
export class LazyView extends React.Component<{ children: React.ReactNode; resetKey?: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p role="alert" className="p-6 text-center text-sm text-ink-2">
        Couldn't load this view.{' '}
        <button className="underline" onClick={() => window.location.reload()}>Reload</button>
      </p>
    );
  }
}

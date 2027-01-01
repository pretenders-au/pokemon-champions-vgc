import React from 'react';

/** AppBar — compact sticky top bar: screen title left, optional controls on the right. */
export function AppBar({ title, right, style = {} }: {
  title: React.ReactNode; right?: React.ReactNode; style?: React.CSSProperties;
}) {
  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        height: 'calc(var(--appbar-h) + env(safe-area-inset-top, 0px))',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--sp-3)',
        padding: '0 var(--gutter)',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        background: 'var(--bg-appbar)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--line-1)',
        ...style,
      }}
    >
      <h1 style={{
        margin: 0,
        fontFamily: 'var(--font-display)',
        fontSize: 'var(--fs-h1)',
        fontWeight: 'var(--fw-bold)',
        color: 'var(--ink-1)',
        letterSpacing: 'var(--ls-tight)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}>{title}</h1>
      {right}
    </header>
  );
}

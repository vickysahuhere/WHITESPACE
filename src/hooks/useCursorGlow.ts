import React from 'react';

/**
 * Updates CSS custom properties (--mx, --my) on the hovered element for
 * zero-rerender, GPU-smooth monochrome cursor spotlight feedback.
 */
export function handleCursorSpotlightMove(e: React.PointerEvent<HTMLElement> | React.MouseEvent<HTMLElement>): void {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  el.style.setProperty('--mx', `${x.toFixed(1)}px`);
  el.style.setProperty('--my', `${y.toFixed(1)}px`);
}

export function handleCursorSpotlightLeave(e: React.PointerEvent<HTMLElement> | React.MouseEvent<HTMLElement>): void {
  e.currentTarget.style.setProperty('--mx', '-999px');
  e.currentTarget.style.setProperty('--my', '-999px');
}

export const cursorSpotlightProps = {
  onPointerMove: handleCursorSpotlightMove,
  onPointerLeave: handleCursorSpotlightLeave
};

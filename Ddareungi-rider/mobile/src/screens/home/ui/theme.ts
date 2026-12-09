import { createContext, useContext } from 'react';

/**
 * Theme variables of the web stylesheet (`:root[data-theme="dark"]`).
 * Every web rule reads them as `var(--name, lightFallback)`: in light mode the variables are undefined,
 * so each rule falls back to its own color. `v(name, lightFallback)` reproduces that lookup.
 */
export type ThemeVar =
  | 'text' | 'muted' | 'blue' | 'accentText' | 'warning' | 'negative' | 'teal'
  | 'surface' | 'raised' | 'selected' | 'warningSurface' | 'negativeSurface' | 'line' | 'border';

const DARK_VARS: Record<ThemeVar, string> = {
  text: '#F0F0F2',
  muted: '#C4C4CC',
  blue: '#8FBFFF',
  accentText: '#80B7FF',
  warning: '#E6C17C',
  negative: '#F1A599',
  teal: '#7BD5E0',
  surface: '#303034',
  raised: '#39393E',
  selected: '#45454C',
  warningSurface: '#382F22',
  negativeSurface: '#3B292B',
  line: '#62626B',
  border: '#55555D',
};

/** Values the light web page resolves without a rule fallback (`:root` variables and the inherited text color). */
const LIGHT_DEFAULTS: Partial<Record<ThemeVar, string>> = {
  text: '#252F3E',
  accentText: '#2563A6',
  border: '#E5E8EB',
  surface: '#FFFFFF',
};

/** `--accent` is the same in both themes. */
export const ACCENT = '#2563A6';

export interface RiderPalette {
  dark: boolean;
  /** `var(--name, lightFallback)` as the web resolves it in the current theme. */
  v: (name: ThemeVar, lightFallback?: string) => string;
  /** A color the web sets separately for each theme without a variable. */
  pick: (light: string, dark: string) => string;
}

function createPalette(dark: boolean): RiderPalette {
  return {
    dark,
    v: (name, lightFallback) => dark ? DARK_VARS[name] : lightFallback ?? LIGHT_DEFAULTS[name] ?? DARK_VARS[name],
    pick: (light, darkValue) => dark ? darkValue : light,
  };
}

export const RIDER_THEME_KEY = 'ddareungrider:mobile-theme:v1';
export const riderThemes = { light: createPalette(false), dark: createPalette(true) };
export const RiderTheme = createContext<RiderPalette>(riderThemes.light);
export const useRiderTheme = () => useContext(RiderTheme);

/** Automatic mode follows the device's local time like the web: 07:00–18:59 is light. */
export function automaticDark(date = new Date()): boolean {
  const hour = date.getHours();
  return hour < 7 || hour >= 19;
}

/**
 * The web leaves most line heights at `normal`. Its mobile rendering uses Roboto metrics
 * (ascent 0.928em + descent 0.244em), so `normal` is 1.172em. Fixed line heights keep the app identical on every platform.
 */
export const NORMAL_LINE_HEIGHT = 1.172;
const ASCENT = 0.928;
const DESCENT = 0.244;
const round = (value: number) => Math.round(value * 100) / 100;

/** CSS `line-height: normal` (or a unitless multiplier) in pixels. */
export function lh(size: number, multiplier = NORMAL_LINE_HEIGHT): number {
  return round(size * multiplier);
}

/**
 * Inline text that is smaller than its block shares a line box with the block's strut (CSS 2.1 §10.8).
 * Returns the padding that grows the text's own line box to that shared line box, with both on one baseline.
 */
export function strut(size: number, lineHeight = lh(size), parent = 16, parentLineHeight = lh(parent)) {
  const half = (lineHeight - (ASCENT + DESCENT) * size) / 2;
  const parentHalf = (parentLineHeight - (ASCENT + DESCENT) * parent) / 2;
  return {
    paddingTop: round(Math.max(0, ASCENT * parent + parentHalf - (ASCENT * size + half))),
    paddingBottom: round(Math.max(0, DESCENT * parent + parentHalf - (DESCENT * size + half))),
  };
}

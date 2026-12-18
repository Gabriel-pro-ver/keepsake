// All seasonal colours and effects live here. Add a theme to re-skin the app.
export type Theme = { main: string; accent: string; accent2: string; snow: boolean }
export const THEMES: Record<string, Theme> = {
  Christmas: { main: '#1E3D32', accent: '#C9A45C', accent2: '#9E2A2B', snow: true },
  Birthday: { main: '#5B3A6E', accent: '#D98E73', accent2: '#A83F5F', snow: false },
  Wedding: { main: '#4A4A42', accent: '#B9A58B', accent2: '#8A5A5A', snow: false },
  Eid: { main: '#17454D', accent: '#C9A45C', accent2: '#7A4B1E', snow: false },
  'New Year': { main: '#1C2341', accent: '#C9A45C', accent2: '#6B4FA0', snow: true },
}
export const ACTIVE_THEME = import.meta.env.VITE_THEME || 'Christmas'
export function applyTheme(name = ACTIVE_THEME) {
  const t = THEMES[name] || THEMES.Christmas
  const r = document.documentElement.style
  r.setProperty('--main', t.main); r.setProperty('--accent', t.accent); r.setProperty('--accent2', t.accent2)
  return t
}
export const VIBE_FILTER: Record<string, string> = {
  Cozy: 'saturate(1.05) sepia(.12)', Party: 'saturate(1.35) contrast(1.06)', Nostalgic: 'sepia(.5) contrast(.95)', Trailer: 'contrast(1.18) saturate(.85) brightness(.92)',
}

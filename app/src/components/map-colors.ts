/**
 * 地图配色：从 CSS 变量读取，疆域图与矿藏图共用。
 *
 * 为什么单列：地球仪/平面地图都画在 Canvas 上，拿不到 CSS 的继承，
 * 必须在绘制时主动读 `document.documentElement` 的计算样式。
 * 三套主题（dark / paper / clean）共用同一组变量名，切换主题后重绘即可。
 */

export interface MapColors {
  sea: string
  grid: string
  gridStrong: string
  land: string
  landStroke: string
  core: string
  vassal: string
  sphere: string
  contested: string
  none: string
  label: string
  halo: string
  accent: string
  red: string
  text3: string
  /** 画布内浮动面板（比例尺）的背景与描边 */
  panel: string
  panelLine: string
  /* 球体 */
  space1: string
  space2: string
  oceanHi: string
  oceanLo: string
  rim: string
  star: string
  sheen: string
  vignette: string
}

export const MAP_FALLBACK: MapColors = {
  sea: '#131a26',
  grid: 'rgba(255,255,255,.07)',
  gridStrong: 'rgba(255,255,255,.16)',
  land: '#2b3242',
  landStroke: 'rgba(255,255,255,.22)',
  core: 'rgba(224,163,62,.82)',
  vassal: 'rgba(224,163,62,.38)',
  sphere: 'rgba(224,163,62,.12)',
  contested: 'rgba(217,97,75,.55)',
  none: 'rgba(255,255,255,.03)',
  label: '#e6e4df',
  halo: 'rgba(0,0,0,.65)',
  accent: '#e0a33e',
  red: '#d9614b',
  text3: '#8a877f',
  panel: '#14161c',
  panelLine: 'rgba(255,255,255,.16)',
  space1: '#0a0f18',
  space2: '#03050a',
  oceanHi: '#1d2b41',
  oceanLo: '#0b1017',
  rim: 'rgba(126,170,255,.42)',
  star: 'rgba(255,255,255,.65)',
  sheen: 'rgba(255,255,255,.07)',
  vignette: 'rgba(0,0,0,.46)',
}

/**
 * 读取当前主题下的地图配色（SSR / 无 DOM 时回退到深色）。
 * `_theme` / `_battery` 不参与计算，只让调用方的 useMemo 依赖显式化：
 * 颜色来自计算样式，主题或省电模式变化后必须重读。
 */
export function readMapColors(_theme: string, _battery: boolean): MapColors {
  if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') return { ...MAP_FALLBACK }
  const s = getComputedStyle(document.documentElement)
  const v = (n: string, f: string) => s.getPropertyValue(n).trim() || f
  return {
    sea: v('--map-sea', MAP_FALLBACK.sea),
    grid: v('--map-grid', MAP_FALLBACK.grid),
    gridStrong: v('--map-grid-strong', MAP_FALLBACK.gridStrong),
    land: v('--map-land', MAP_FALLBACK.land),
    landStroke: v('--map-land-stroke', MAP_FALLBACK.landStroke),
    core: v('--ctl-core', MAP_FALLBACK.core),
    vassal: v('--ctl-vassal', MAP_FALLBACK.vassal),
    sphere: v('--ctl-sphere', MAP_FALLBACK.sphere),
    contested: v('--red', MAP_FALLBACK.contested),
    none: v('--ctl-none', MAP_FALLBACK.none),
    label: v('--text', MAP_FALLBACK.label),
    halo: v('--map-label-halo', MAP_FALLBACK.halo),
    accent: v('--accent', MAP_FALLBACK.accent),
    red: v('--red', MAP_FALLBACK.red),
    text3: v('--text-3', MAP_FALLBACK.text3),
    panel: v('--card', MAP_FALLBACK.panel),
    panelLine: v('--line', MAP_FALLBACK.panelLine),
    space1: v('--map-space-1', MAP_FALLBACK.space1),
    space2: v('--map-space-2', MAP_FALLBACK.space2),
    oceanHi: v('--map-ocean-hi', MAP_FALLBACK.oceanHi),
    oceanLo: v('--map-ocean-lo', MAP_FALLBACK.oceanLo),
    rim: v('--map-rim', MAP_FALLBACK.rim),
    star: v('--map-star', MAP_FALLBACK.star),
    sheen: v('--map-sheen', MAP_FALLBACK.sheen),
    vignette: v('--map-vignette', MAP_FALLBACK.vignette),
  }
}

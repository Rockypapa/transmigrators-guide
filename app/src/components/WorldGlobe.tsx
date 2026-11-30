import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { globalControlLabels, polygonCentroid, worldLand } from '../data/access'
import type { GlobalPeriod, GlobalPower } from '../data/access'
import { useTheme } from '../theme'
import {
  TAU,
  clipChains,
  deg,
  fillPath,
  makeVisibility,
  pointInPolygon,
  prepareRing,
  rad,
  unwrapRing,
  wrapLon,
} from './globe-geometry'
import type { Chain, FillView, PreparedRing, Ring } from './globe-geometry'

/* ================= 投影数学 ================= */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** 球面半径（球面模式下随 zoom 放大） */
function globeRadius(w: number, h: number, zoom: number): number {
  const base = Math.min(w, h) / 2
  return base * 0.94 * (1 + (Math.min(zoom, FLAT_AT) - 1) * 0.26)
}

interface GlobePoint {
  x: number
  y: number
  /** 球面模式下是否位于可见半球 */
  visible: boolean
  /** 朝向观察者的程度（1=正对，0=球缘，<0=背面） */
  depth: number
}

interface ViewState {
  /** 视角中心经度（球面=旋转量；平面=平移中心） */
  lon: number
  lat: number
  zoom: number
}

const ZOOM_MIN = 1
const ZOOM_MAX = 8
/** 球面→平面切换阈值 */
const FLAT_AT = 2.2
/** 默认/重置视角：东亚居中，第一次打开就能看见中国 */
const HOME: ViewState = { lon: 104, lat: 26, zoom: 1 }

/* ================= 颜色（跟随主题的 CSS 变量） ================= */

interface MapColors {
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

const FALLBACK: MapColors = {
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
  space1: '#0a0f18',
  space2: '#03050a',
  oceanHi: '#1d2b41',
  oceanLo: '#0b1017',
  rim: 'rgba(126,170,255,.42)',
  star: 'rgba(255,255,255,.65)',
  sheen: 'rgba(255,255,255,.07)',
  vignette: 'rgba(0,0,0,.46)',
}

/* ================= 组件 ================= */

export function WorldGlobe({
  period,
  switching,
  dimType,
  selectedId,
  focusId,
  initialView,
  onSelectPower,
  onFocusDone,
}: {
  period: GlobalPeriod
  /** 时代切换 120ms opacity 过渡 */
  switching?: boolean
  /** 图例联动：高亮的控制类型不透明，其余降至 25% */
  dimType?: GlobalPeriod['powers'][number]['control'] | null
  /** 当前选中的政权 id（高亮描边） */
  selectedId?: string | null
  /** 外部请求定位到某政权（面板点击"在地图上定位"） */
  focusId?: string | null
  /** 初始视角（默认东亚居中） */
  initialView?: ViewState
  onSelectPower?: (power: GlobalPower) => void
  onFocusDone?: () => void
}) {
  const { theme, battery } = useTheme()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 360, h: 460 })
  const [mode, setMode] = useState<'globe' | 'flat'>(
    () => ((initialView ?? HOME).zoom >= FLAT_AT ? 'flat' : 'globe'),
  )

  /** 视图是唯一真值：拖动/惯性直接改 ref 并请求重绘，避免每帧 re-render */
  const viewRef = useRef<ViewState>({ ...(initialView ?? HOME) })
  const drawRef = useRef<() => void>(() => {})
  const rafRef = useRef(0)

  const requestDraw = useCallback(() => {
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      drawRef.current()
    })
  }, [])

  /**
   * 交互期间降分辨率渲染（dpr 上限 1.5），静止 240ms 后回到全质量。
   * 拖动时球体在动，肉眼分辨不出 1.5x 与 2.5x 的差别，但绘制成本差约 2.7 倍。
   */
  const qualityRef = useRef<'full' | 'draft'>('full')
  const idleRef = useRef(0)
  const markInteracting = useCallback(() => {
    qualityRef.current = 'draft'
    window.clearTimeout(idleRef.current)
    idleRef.current = window.setTimeout(() => {
      qualityRef.current = 'full'
      drawRef.current()
    }, 240)
  }, [])

  const applyView = useCallback(
    (next: Partial<ViewState>) => {
      const v = viewRef.current
      const merged: ViewState = {
        lon: next.lon ?? v.lon,
        lat: clamp(next.lat ?? v.lat, -85, 85),
        zoom: clamp(next.zoom ?? v.zoom, ZOOM_MIN, ZOOM_MAX),
      }
      viewRef.current = merged
      const m = merged.zoom >= FLAT_AT ? 'flat' : 'globe'
      setMode((cur) => (cur === m ? cur : m))
      markInteracting()
      requestDraw()
    },
    [requestDraw, markInteracting],
  )

  /* 颜色：主题/省电模式变化时重读 CSS 变量（SSR 安全） */
  const colors = useMemo<MapColors>(() => {
    if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') return { ...FALLBACK }
    const s = getComputedStyle(document.documentElement)
    const v = (n: string, f: string) => s.getPropertyValue(n).trim() || f
    return {
      sea: v('--map-sea', FALLBACK.sea),
      grid: v('--map-grid', FALLBACK.grid),
      gridStrong: v('--map-grid-strong', FALLBACK.gridStrong),
      land: v('--map-land', FALLBACK.land),
      landStroke: v('--map-land-stroke', FALLBACK.landStroke),
      core: v('--ctl-core', FALLBACK.core),
      vassal: v('--ctl-vassal', FALLBACK.vassal),
      sphere: v('--ctl-sphere', FALLBACK.sphere),
      contested: v('--red', FALLBACK.contested),
      none: v('--ctl-none', FALLBACK.none),
      label: v('--text', FALLBACK.label),
      halo: v('--map-label-halo', FALLBACK.halo),
      accent: v('--accent', FALLBACK.accent),
      red: v('--red', FALLBACK.red),
      text3: v('--text-3', FALLBACK.text3),
      space1: v('--map-space-1', FALLBACK.space1),
      space2: v('--map-space-2', FALLBACK.space2),
      oceanHi: v('--map-ocean-hi', FALLBACK.oceanHi),
      oceanLo: v('--map-ocean-lo', FALLBACK.oceanLo),
      rim: v('--map-rim', FALLBACK.rim),
      star: v('--map-star', FALLBACK.star),
      sheen: v('--map-sheen', FALLBACK.sheen),
      vignette: v('--map-vignette', FALLBACK.vignette),
    }
  }, [theme, battery])

  /* 尺寸观察 */
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setSize({ w: Math.round(r.width), h: Math.round(r.height) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* 陆地环预处理：展开 / 切分 / 定向 / 球心方向（一次算好，绘制时直接用） */
  const landRings = useMemo<PreparedRing[]>(() => (worldLand?.land ?? []).map((ring) => prep(ring)), [])

  /* 星空（按尺寸生成一次，省电模式不画） */
  const starsRef = useRef<{ x: number; y: number; r: number; a: number }[]>([])
  const starKeyRef = useRef('')
  const ensureStars = useCallback((w: number, h: number) => {
    const key = `${w}x${h}`
    if (starKeyRef.current === key) return starsRef.current
    starKeyRef.current = key
    let seed = 20260101
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      return seed / 0x7fffffff
    }
    const out: { x: number; y: number; r: number; a: number }[] = []
    const count = Math.round((w * h) / 5200)
    for (let i = 0; i < count; i++) {
      out.push({ x: rnd() * w, y: rnd() * h, r: 0.4 + rnd() * 1.1, a: 0.18 + rnd() * 0.62 })
    }
    starsRef.current = out
    return out
  }, [])

  /* ---------- 渲染 ---------- */
  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const { w, h } = size
    const dpr = Math.min(qualityRef.current === 'draft' ? 1.5 : 2.5, window.devicePixelRatio || 1)
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    const v = viewRef.current
    const isGlobe = v.zoom < FLAT_AT
    const cx = w / 2
    const cy = h / 2
    const R = globeRadius(w, h, v.zoom)
    const flatScale = v.zoom / FLAT_AT
    const pxPerDeg = w / (360 / flatScale)

    const vis = makeVisibility(v.lon, v.lat)

    /** lon/lat → 画布坐标（球面正射投影） */
    const projGlobe = (lon: number, lat: number): GlobePoint => {
      const p = rad(lat)
      const p0 = rad(v.lat)
      const dl = rad(wrapLon(lon - v.lon))
      const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(dl)
      return {
        x: cx + R * Math.cos(p) * Math.sin(dl),
        y: cy - R * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(dl)),
        visible: cosc > 0,
        depth: cosc,
      }
    }
    /** lon/lat → 画布坐标（平面，跨反经线由 ±360° 三绘处理） */
    const projFlat = (lon: number, lat: number, off = 0): GlobePoint => ({
      x: cx + (lon - v.lon + off * 360) * pxPerDeg,
      y: cy - (lat - v.lat) * pxPerDeg,
      visible: true,
      depth: 1,
    })
    const proj = isGlobe ? projGlobe : projFlat

    /* ---------- 1. 背景：太空 / 平面海面 ---------- */
    if (isGlobe) {
      const bg = ctx.createRadialGradient(cx, cy - R * 0.15, Math.min(w, h) * 0.08, cx, cy, Math.max(w, h) * 0.72)
      bg.addColorStop(0, colors.space1)
      bg.addColorStop(1, colors.space2)
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)

      if (!battery && colors.star !== 'none') {
        for (const s of ensureStars(w, h)) {
          ctx.globalAlpha = s.a
          ctx.fillStyle = colors.star
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r, 0, TAU)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }

      /* 大气层：球外一圈淡光 */
      const atmo = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R + Math.max(10, R * 0.08))
      atmo.addColorStop(0, colors.rim)
      atmo.addColorStop(0.55, colors.rim.replace(/[\d.]+\)$/, '0.10)'))
      atmo.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.beginPath()
      ctx.arc(cx, cy, R + Math.max(10, R * 0.08), 0, TAU)
      ctx.fillStyle = atmo
      ctx.fill()

      /* 海面：径向渐变，左上受光、边缘压暗 */
      const ocean = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.4, R * 0.08, cx, cy, R * 1.02)
      ocean.addColorStop(0, colors.oceanHi)
      ocean.addColorStop(0.55, colors.sea)
      ocean.addColorStop(1, colors.oceanLo)
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, TAU)
      ctx.fillStyle = ocean
      ctx.fill()
    } else {
      ctx.fillStyle = colors.sea
      ctx.fillRect(0, 0, w, h)
    }

    /* ---------- 2. 经纬网 ---------- */
    ctx.lineWidth = 0.5
    for (let lon = -180; lon < 180; lon += 30) {
      const pts: [number, number][] = []
      for (let lat = -85; lat <= 85; lat += 3) pts.push([lon, lat])
      ctx.strokeStyle = lon === 0 ? colors.gridStrong : colors.grid
      strokeChain(ctx, pts, isGlobe, proj, vis)
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const pts: [number, number][] = []
      for (let lon = -180; lon <= 180; lon += 3) pts.push([lon, lat])
      ctx.strokeStyle = lat === 0 ? colors.gridStrong : colors.grid
      strokeChain(ctx, pts, isGlobe, proj, vis)
    }

    /* ---------- 3. 陆地海岸线 ---------- */
    ctx.fillStyle = colors.land
    ctx.strokeStyle = colors.landStroke
    ctx.lineWidth = 0.6
    const vp = rad(v.lat)
    const vl = rad(v.lon)
    const vx = Math.cos(vp) * Math.cos(vl)
    const vy = Math.cos(vp) * Math.sin(vl)
    const vz = Math.sin(vp)
    for (const item of landRings) {
      /* 整环落在背面（含 1° 余量）→ 跳过，省掉一半海岸线的三角函数与二分 */
      if (isGlobe && vx * item.vx + vy * item.vy + vz * item.vz < -item.sinR - 0.02) continue
      for (const off of isGlobe ? [0] : [-1, 0, 1]) {
        fillPrepared(ctx, item, isGlobe, proj, vis, off, cx, cy, R, v.lon, v.lat)
        strokePrepared(ctx, item, isGlobe, proj, vis, off)
      }
    }

    /* ---------- 4. 政权疆域 ---------- */
    const ctlFill: Record<string, string> = {
      core: colors.core,
      vassal: colors.vassal,
      sphere: colors.sphere,
      contested: colors.contested,
    }
    for (const p of period.powers) {
      const dimmed = dimType ? p.control !== dimType : false
      const selected = selectedId === p.id
      ctx.save()
      ctx.globalAlpha = dimmed ? 0.22 : 1
      ctx.fillStyle = ctlFill[p.control] ?? colors.none
      ctx.strokeStyle = selected ? colors.accent : colors.landStroke
      ctx.lineWidth = selected ? 2 : 1
      ctx.setLineDash(p.control === 'sphere' ? [5, 4] : [])
      const pr = prep(p.polygon)
      for (const off of isGlobe ? [0] : [-1, 0, 1]) {
        fillPrepared(ctx, pr, isGlobe, proj, vis, off, cx, cy, R, v.lon, v.lat)
        strokePrepared(ctx, pr, isGlobe, proj, vis, off)
      }
      ctx.setLineDash([])
      /* 争议标注：红色虚线描边（⚠ 由标签承担） */
      if (p.disputed) {
        ctx.strokeStyle = colors.red
        ctx.lineWidth = 1.4
        ctx.setLineDash([4, 3])
        for (const off of isGlobe ? [0] : [-1, 0, 1]) {
          strokePrepared(ctx, pr, isGlobe, proj, vis, off)
        }
        ctx.setLineDash([])
      }
      ctx.restore()
    }

    /* ---------- 5. 政权标签 ---------- */
    ctx.font = '500 12px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    const sorted = [...period.powers].sort((a, b) => b.polygon.length - a.polygon.length)
    /* 小屏减少标签数量；标签之间做矩形避让，避免挤成一团 */
    const maxLabels = w < 520 ? 8 : 14
    const placed: { x: number; y: number; w: number; h: number }[] = []
    let drawn = 0
    for (const p of sorted) {
      if (drawn >= maxLabels) break
      const dimmed = dimType ? p.control !== dimType : false
      const [clon, clat] = polygonCentroid(p.polygon)
      const pt = proj(clon, clat)
      if (!pt.visible) continue
      /* 球面：太靠近球缘的标签会被挤压到圆外，直接不画 */
      if (isGlobe && pt.depth < 0.3) continue
      if (pt.x < -40 || pt.x > w + 40 || pt.y < -20 || pt.y > h + 20) continue
      const text = p.disputed ? `${p.name} ⚠` : p.name
      const tw = ctx.measureText(text).width
      const box = { x: pt.x - tw / 2 - 3, y: pt.y - 8, w: tw + 6, h: 16 }
      const clash = placed.some(
        (r) => !(box.x > r.x + r.w || box.x + box.w < r.x || box.y > r.y + r.h || box.y + box.h < r.y),
      )
      if (clash) continue
      placed.push(box)
      ctx.save()
      ctx.globalAlpha = dimmed ? 0.3 : 1
      ctx.strokeStyle = colors.halo
      ctx.lineWidth = 3
      ctx.strokeText(text, pt.x, pt.y)
      ctx.fillStyle = p.disputed ? colors.red : colors.label
      ctx.fillText(text, pt.x, pt.y)
      ctx.restore()
      drawn++
    }

    /* ---------- 6. 球体立体化：暗角 + 高光 + 球缘 ---------- */
    if (isGlobe) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, TAU)
      ctx.clip()
      const vig = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R)
      vig.addColorStop(0, 'rgba(0,0,0,0)')
      vig.addColorStop(0.82, 'rgba(0,0,0,0.10)')
      vig.addColorStop(1, colors.vignette)
      ctx.fillStyle = vig
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
      if (colors.sheen !== 'none') {
        const sh = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.38, 0, cx - R * 0.34, cy - R * 0.38, R * 1.05)
        sh.addColorStop(0, colors.sheen)
        sh.addColorStop(0.5, 'rgba(255,255,255,0)')
        ctx.fillStyle = sh
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
      }
      ctx.restore()

      /* 球缘（双层描边模拟发光边缘） */
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, TAU)
      ctx.strokeStyle = colors.rim
      ctx.lineWidth = 3
      ctx.globalAlpha = 0.35
      ctx.stroke()
      ctx.globalAlpha = 1
      ctx.lineWidth = 1.1
      ctx.strokeStyle = colors.rim
      ctx.stroke()
    }

    /* ---------- 7. 操作提示 ---------- */
    ctx.font = '400 11px system-ui, sans-serif'
    ctx.fillStyle = colors.text3
    ctx.textAlign = 'right'
    ctx.fillText(isGlobe ? '拖动旋转 · 双指/滚轮缩放' : '拖动平移 · 滚轮缩放', w - 10, h - 10)
    ctx.textAlign = 'center'
  }, [size, colors, period, dimType, selectedId, battery, ensureStars, landRings])

  /* draw 引用供 rAF 回调使用（在 effect 中同步，避免 render 期写 ref） */
  useEffect(() => { drawRef.current = draw })

  /* 主题/视图/数据变化时重绘 */
  useEffect(() => { draw() }, [draw])

  /* 卸载清理 */
  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  /* ---------- 视角动画（定位 / 重置） ---------- */
  const animRef = useRef(0)
  const animateTo = useCallback((to: ViewState) => {
    if (animRef.current) cancelAnimationFrame(animRef.current)
    const from = { ...viewRef.current }
    const dLon = wrapLon(to.lon - from.lon)
    const dLat = to.lat - from.lat
    const dZoom = to.zoom - from.zoom
    const t0 = performance.now()
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / 480)
      const e = 1 - Math.pow(1 - t, 3)
      viewRef.current = { lon: from.lon + dLon * e, lat: from.lat + dLat * e, zoom: from.zoom + dZoom * e }
      const m = viewRef.current.zoom >= FLAT_AT ? 'flat' : 'globe'
      setMode((cur) => (cur === m ? cur : m))
      markInteracting()
      requestDraw()
      if (t < 1) animRef.current = requestAnimationFrame(step)
      else { animRef.current = 0; viewRef.current = { ...to } }
    }
    animRef.current = requestAnimationFrame(step)
  }, [requestDraw, markInteracting])

  useEffect(() => () => { if (animRef.current) cancelAnimationFrame(animRef.current) }, [])

  /* 外部定位请求 */
  useEffect(() => {
    if (!focusId) return
    const p = period.powers.find((x) => x.id === focusId)
    if (!p) { onFocusDone?.(); return }
    const [clon, clat] = polygonCentroid(p.polygon)
    let minLon = 180
    let maxLon = -180
    let minLat = 90
    let maxLat = -90
    for (const [lon, lat] of p.polygon) {
      minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon)
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat)
    }
    const lonSpan = Math.max(12, maxLon - minLon)
    const latSpan = Math.max(12, maxLat - minLat)
    /* 疆域占视野约 55%，低于阈值时保持球面（默认就是旋转地球仪），只在需要细看时才进平面 */
    const zoom = clamp(FLAT_AT * Math.min(360 / lonSpan, 200 / latSpan) * 0.55, ZOOM_MIN, ZOOM_MAX)
    animateTo({ lon: clon, lat: clamp(clat, -70, 70), zoom })
    onFocusDone?.()
  }, [focusId, period, animateTo, onFocusDone])

  /* ---------- 交互：拖拽旋转 / 平移 + 惯性 ---------- */
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null)
  const vel = useRef({ lon: 0, lat: 0 })
  const lastMove = useRef({ t: 0, dx: 0, dy: 0 })
  const inertiaRef = useRef(0)

  const stopInertia = useCallback(() => {
    if (inertiaRef.current) cancelAnimationFrame(inertiaRef.current)
    inertiaRef.current = 0
  }, [])

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    stopInertia()
    ;(e.target as HTMLCanvasElement).setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    vel.current = { lon: 0, lat: 0 }
    lastMove.current = { t: performance.now(), dx: 0, dy: 0 }
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinchStart.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: viewRef.current.zoom }
    }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const dx = e.clientX - prev.x
    const dy = e.clientY - prev.y
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    /* 双指捏合 */
    if (pointers.current.size === 2 && pinchStart.current) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      if (dist > 8) {
        applyView({ zoom: pinchStart.current.zoom * (dist / Math.max(1, pinchStart.current.dist)) })
      }
      return
    }

    const v = viewRef.current
    const isGlobe = v.zoom < FLAT_AT
    if (isGlobe) {
      const R = globeRadius(size.w, size.h, v.zoom)
      const k = deg(1) / Math.max(1, R)
      applyView({ lon: v.lon - dx * k, lat: v.lat + dy * k })
    } else {
      const pxPerDeg = size.w / (360 / (v.zoom / FLAT_AT))
      applyView({ lon: v.lon - dx / pxPerDeg, lat: v.lat + dy / pxPerDeg })
    }

    /* 记录速度（deg/ms），供抬手后的惯性使用 */
    const now = performance.now()
    const dt = Math.max(1, now - lastMove.current.t)
    const dLon = isGlobe ? -dx * (deg(1) / Math.max(1, globeRadius(size.w, size.h, v.zoom))) : 0
    const dLat = isGlobe ? dy * (deg(1) / Math.max(1, globeRadius(size.w, size.h, v.zoom))) : 0
    vel.current = {
      lon: vel.current.lon * 0.65 + (dLon / dt) * 0.35,
      lat: vel.current.lat * 0.65 + (dLat / dt) * 0.35,
    }
    lastMove.current = { t: now, dx, dy }
  }

  const endPointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinchStart.current = null
    if (pointers.current.size > 0) return
    /* 抬手惯性：球面模式下继续转一小段，手感接近实体地球仪 */
    if (viewRef.current.zoom >= FLAT_AT) return
    let { lon: vLon, lat: vLat } = vel.current
    if (Math.abs(vLon) < 0.0006 && Math.abs(vLat) < 0.0006) return
    const step = () => {
      vLon *= 0.93
      vLat *= 0.93
      const v0 = viewRef.current
      viewRef.current = { ...v0, lon: v0.lon + vLon * 16, lat: clamp(v0.lat + vLat * 16, -85, 85) }
      markInteracting()
      requestDraw()
      if (Math.abs(vLon) > 0.0004 || Math.abs(vLat) > 0.0004) inertiaRef.current = requestAnimationFrame(step)
      else inertiaRef.current = 0
    }
    inertiaRef.current = requestAnimationFrame(step)
  }

  useEffect(() => () => {
    if (inertiaRef.current) cancelAnimationFrame(inertiaRef.current)
    if (idleRef.current) window.clearTimeout(idleRef.current)
  }, [])

  /* 滚轮缩放（需 passive:false 阻止页面滚动）；以指针位置为中心 */
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const factor = Math.exp(-e.deltaY * 0.0014)
      const v = viewRef.current
      const next = clamp(v.zoom * factor, ZOOM_MIN, ZOOM_MAX)
      /* 球面：以指针相对球心的角度调整视角中心，实现"朝目标放大" */
      if (v.zoom < FLAT_AT && next < FLAT_AT) {
        const rect = el.getBoundingClientRect()
        const x = e.clientX - rect.left - size.w / 2
        const y = e.clientY - rect.top - size.h / 2
        const R = globeRadius(size.w, size.h, v.zoom)
        const rho = Math.hypot(x, y)
        if (rho < R * 0.92) {
          const k = (next / v.zoom - 1) * 0.5
          applyView({
            lon: v.lon + (x / R) * 90 * k,
            lat: v.lat - (y / R) * 70 * k,
            zoom: next,
          })
          return
        }
      }
      applyView({ zoom: next })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [applyView, size.w, size.h])

  /* 点击选中政权（命中测试：逆投影 + 点在多边形内） */
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onSelectPower) return
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const v = viewRef.current
    const { w, h } = size
    const cx = w / 2
    const cy = h / 2
    let lon: number
    let lat: number
    if (v.zoom >= FLAT_AT) {
      const pxPerDeg = w / (360 / (v.zoom / FLAT_AT))
      lon = wrapLon(v.lon + (x - cx) / pxPerDeg)
      lat = clamp(v.lat - (y - cy) / pxPerDeg, -90, 90)
    } else {
      const R = globeRadius(w, h, v.zoom)
      const dx = x - cx
      const dy = y - cy
      const rho = Math.hypot(dx, dy)
      if (rho > R) return
      const c = Math.asin(clamp(rho / R, 0, 1))
      const p0 = rad(v.lat)
      /* 屏幕 y 向下：由正变换解线性方程组得（已用数值往返验证） */
      lat = deg(Math.asin(clamp(Math.sin(p0) * Math.cos(c) - (Math.cos(p0) * dy) / R, -1, 1)))
      lon = wrapLon(v.lon + deg(Math.atan2(dx / R, Math.cos(p0) * Math.cos(c) + (Math.sin(p0) * dy) / R)))
    }
    for (let i = period.powers.length - 1; i >= 0; i--) {
      const p = period.powers[i]
      /* 解缠 + 三偏移：跨反经线的政权也能命中 */
      const un = unwrapRing(p.polygon)
      const hit = [-1, 0, 1].some((off) => pointInPolygon(lon + off * 360, lat, un))
      if (hit) {
        onSelectPower(p)
        return
      }
    }
    onSelectPower(null as unknown as GlobalPower)
  }

  /* 键盘操作 */
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const v = viewRef.current
    const step = e.shiftKey ? 15 : 5
    let handled = true
    if (e.key === 'ArrowLeft') applyView({ lon: v.lon - step })
    else if (e.key === 'ArrowRight') applyView({ lon: v.lon + step })
    else if (e.key === 'ArrowUp') applyView({ lat: v.lat + step })
    else if (e.key === 'ArrowDown') applyView({ lat: v.lat - step })
    else if (e.key === '+' || e.key === '=') applyView({ zoom: v.zoom * 1.3 })
    else if (e.key === '-' || e.key === '_') applyView({ zoom: v.zoom / 1.3 })
    else if (e.key === 'Home') animateTo({ ...HOME })
    else handled = false
    if (handled) e.preventDefault()
  }

  const disputedCount = period.powers.filter((p) => p.disputed).length

  return (
    <div className="globe-wrap" ref={wrapRef} data-mode={mode}>
      <canvas
        ref={canvasRef}
        className="globe-canvas"
        style={{ width: size.w, height: size.h, opacity: switching ? 0.55 : 1 }}
        role="img"
        aria-label={`${period.label}全球疆域示意图：${period.powers.map((p) => p.name).join('、')}。拖动旋转地球，滚轮缩放，点击政权查看详情`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onClick={onClick}
      />
      <div
        className="globe-focus-proxy"
        tabIndex={0}
        role="application"
        aria-label="地图键盘操作：方向键旋转平移，加号减号缩放，Home 重置"
        onKeyDown={onKeyDown}
      />
      <div className="globe-zoom">
        <button className="globe-zoom-btn" aria-label="放大" onClick={() => applyView({ zoom: viewRef.current.zoom * 1.35 })}>+</button>
        <button className="globe-zoom-btn" aria-label="缩小" onClick={() => applyView({ zoom: viewRef.current.zoom / 1.35 })}>−</button>
        <button className="globe-zoom-btn" aria-label="重置为全球视图" onClick={() => animateTo({ ...HOME })}>⌂</button>
      </div>
      <div className="globe-badge tiny muted">
        {mode === 'flat' ? '平面视图' : '地球仪'} · {period.powers.length} 个政权/势力{disputedCount > 0 ? ` · ${disputedCount} 项争议标注` : ''}
      </div>
    </div>
  )
}

/* ================= 绘制辅助 ================= */

type Proj = (lon: number, lat: number, off?: number) => GlobePoint

/** 预处理缓存：环对象稳定（seed 里的数组），同一环只展开/切分一次 */
const prepCache = new WeakMap<Ring, PreparedRing>()
function prep(ring: Ring): PreparedRing {
  let p = prepCache.get(ring)
  if (!p) {
    p = prepareRing(ring)
    prepCache.set(ring, p)
  }
  return p
}

/** 平面模式的三绘偏移；球面模式只画一次 */
function radialOffset(isGlobe: boolean, off: number): number | null {
  if (isGlobe) return off === 0 ? 0 : null
  return off
}

/**
 * 球面填充：把 geometry 层算好的路径画出来。
 * 所有可见链 + 球缘弧已经串成一条闭合点列（见 globe-geometry.fillPath），
 * 这里只负责投影结果落笔，不再做任何几何决策。
 */
function fillPrepared(
  ctx: CanvasRenderingContext2D,
  pr: PreparedRing,
  isGlobe: boolean,
  proj: Proj,
  vis: (lon: number, lat: number) => boolean,
  off: number,
  cx: number,
  cy: number,
  R: number,
  lon0: number,
  lat0: number,
) {
  const off0 = radialOffset(isGlobe, off)
  if (off0 === null) return

  if (!isGlobe) {
    const pts = pr.flat
    if (pts.length < 3) return
    ctx.beginPath()
    pts.forEach(([lon, lat], i) => {
      const p = proj(lon, lat, off0)
      if (i === 0) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
    })
    ctx.closePath()
    ctx.fill()
    return
  }

  const view: FillView = {
    cx,
    cy,
    R,
    lon0,
    lat0,
    project: (lon, lat) => {
      const p = proj(lon, lat, off0)
      return [p.x, p.y]
    },
    vis,
  }

  for (let fi = 0; fi < pr.fills.length; fi++) {
    const path = fillPath(pr.fills[fi], pr.boxes[fi], view)
    if (path.disc) {
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, TAU)
      ctx.fill()
      continue
    }
    if (path.pts.length < 6) continue
    ctx.beginPath()
    ctx.moveTo(path.pts[0], path.pts[1])
    for (let i = 2; i < path.pts.length; i += 2) ctx.lineTo(path.pts[i], path.pts[i + 1])
    ctx.closePath()
    ctx.fill()
  }
}

/** 描边：球面用可见链（弧段不描边），平面用整环（±360° 三绘） */
function strokePrepared(
  ctx: CanvasRenderingContext2D,
  pr: PreparedRing,
  isGlobe: boolean,
  proj: Proj,
  vis: (lon: number, lat: number) => boolean,
  off: number,
) {
  const off0 = radialOffset(isGlobe, off)
  if (off0 === null) return

  if (!isGlobe) {
    const pts = pr.flat
    if (pts.length < 2) return
    ctx.beginPath()
    pts.forEach(([lon, lat], i) => {
      const p = proj(lon, lat, off0)
      if (i === 0) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
    })
    ctx.closePath()
    ctx.stroke()
    return
  }

  for (const coast of pr.coasts) {
    const chains: Chain[] = coast.closed ? [{ pts: coast.pts, open: false }] : clipChains(coast.pts, vis)
    for (const chain of chains) {
      if (chain.pts.length < 2) continue
      ctx.beginPath()
      chain.pts.forEach(([lon, lat], i) => {
        const p = proj(lon, lat, off0)
        if (i === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      })
      if (!chain.open) ctx.closePath()
      ctx.stroke()
    }
  }
}

/** 经纬网等单条折线：直接用裁剪，不需要球缘闭合 */
function strokeChain(
  ctx: CanvasRenderingContext2D,
  pts: Ring,
  isGlobe: boolean,
  proj: Proj,
  vis: (lon: number, lat: number) => boolean,
) {
  for (const chain of isGlobe ? clipChains(pts, vis) : [{ pts, open: false }]) {
    if (chain.pts.length < 2) continue
    ctx.beginPath()
    for (const off of isGlobe ? [0] : [-1, 0, 1]) {
      chain.pts.forEach(([lon, lat], i) => {
        const p = proj(lon, lat, off)
        if (i === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      })
    }
    ctx.stroke()
  }
}

export { globalControlLabels }

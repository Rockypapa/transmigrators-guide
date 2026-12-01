import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { MINERAL_MAP_DENOM, mineralCategories, mineralSites, worldLand } from '../data/access'
import type { MineralSite } from '../data/access'
import { useTheme } from '../theme'
import { TAU, deg, makeVisibility, rad, unwrapRing, wrapLon } from './globe-geometry'
import type { Ring } from './globe-geometry'
import { fillPrepared, prep, strokeChain, strokePrepared } from './globe-render'
import type { GlobePoint } from './globe-render'
import { readMapColors } from './map-colors'
import type { MapColors } from './map-colors'

/* ================= 投影与缩放常量 ================= */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

const ZOOM_MIN = 1
/** 最大放大：平面模式下可继续贴近到约 1:15 万，方便查看矿区细节 */
const ZOOM_MAX = 3200
/** 球面 → 平面切换阈值（与疆域图一致） */
const FLAT_AT = 2.2
const HOME = { lon: 30, lat: 20, zoom: 1 }

interface ViewState {
  lon: number
  lat: number
  zoom: number
}

function globeRadius(w: number, h: number, zoom: number): number {
  const base = Math.min(w, h) / 2
  return base * 0.94 * (1 + (Math.min(zoom, FLAT_AT) - 1) * 0.26)
}

/* ================= 平面视图的平滑海岸线 =================
 * 世界海陆数据约 0.08° 简化，高倍下直接连线会露出折角；
 * 用二次曲线穿过中点，既保留轮廓又让海岸线更接近地图观感。
 */

interface FlatRing {
  ring: Ring
  minLon: number
  maxLon: number
  minLat: number
  maxLat: number
  midLon: number
}

const flatCache = new WeakMap<Ring, FlatRing>()
function flatPrep(raw: Ring): FlatRing {
  let c = flatCache.get(raw)
  if (!c) {
    const ring = unwrapRing(raw)
    let minLon = Infinity
    let maxLon = -Infinity
    let minLat = Infinity
    let maxLat = -Infinity
    for (const [lon, lat] of ring) {
      if (lon < minLon) minLon = lon
      if (lon > maxLon) maxLon = lon
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }
    c = { ring, minLon, maxLon, minLat, maxLat, midLon: (minLon + maxLon) / 2 }
    flatCache.set(raw, c)
  }
  return c
}

function traceFlatRing(
  ctx: CanvasRenderingContext2D,
  ring: Ring,
  shift: number,
  vLon: number,
  vLat: number,
  pxPerDeg: number,
  cx: number,
  cy: number,
) {
  const n = ring.length
  if (n < 3) return
  const px = (i: number) => cx + (ring[i][0] + shift - vLon) * pxPerDeg
  const py = (i: number) => cy - (ring[i][1] - vLat) * pxPerDeg
  ctx.moveTo((px(n - 1) + px(0)) / 2, (py(n - 1) + py(0)) / 2)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    ctx.quadraticCurveTo(px(i), py(i), (px(i) + px(j)) / 2, (py(i) + py(j)) / 2)
  }
  ctx.closePath()
}

/* ================= 矿种颜色与矿点形状 ================= */

const FALLBACK_ACCENT = '#e0a33e'

const FALLBACK_MINERAL: Record<string, string> = {
  gold: '#e8c25a',
  silver: '#d6deea',
  copper: '#46b79f',
  iron: '#9aaec6',
  tin: '#8d9ff0',
  'lead-zinc': '#a29bc0',
  energy: '#e07b45',
  strategic: '#cfc24a',
  salt: '#84cbe4',
  gem: '#dc7fd4',
  jade: '#63d6a4',
  stone: '#d0b184',
  alloy: '#b9a7ff',
}

/** 读取当前主题的矿种色（`_theme` 只用于让 useMemo 依赖显式化） */
function readMineralColors(_theme: string): Record<string, string> {
  if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') return { ...FALLBACK_MINERAL }
  const s = getComputedStyle(document.documentElement)
  const out: Record<string, string> = {}
  for (const c of mineralCategories) {
    out[c.id] = s.getPropertyValue(`--mn-${c.id}`).trim() || FALLBACK_MINERAL[c.id] || FALLBACK_ACCENT
  }
  return out
}

type MarkerShape =
  | 'circle'
  | 'diamond'
  | 'square'
  | 'triangle'
  | 'hex'
  | 'down'
  | 'ring'
  | 'star'
  | 'dot'
  | 'sparkle'
  | 'oval'
  | 'pentagon'
  | 'cross'

const CATEGORY_SHAPE: Record<string, MarkerShape> = {
  gold: 'circle',
  silver: 'diamond',
  copper: 'square',
  iron: 'triangle',
  tin: 'hex',
  'lead-zinc': 'down',
  energy: 'ring',
  strategic: 'star',
  salt: 'dot',
  gem: 'sparkle',
  jade: 'oval',
  stone: 'pentagon',
  alloy: 'cross',
}

function traceShape(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, shape: MarkerShape) {
  ctx.beginPath()
  switch (shape) {
    case 'square':
      ctx.rect(x - r * 0.82, y - r * 0.82, r * 1.64, r * 1.64)
      break
    case 'diamond':
      ctx.moveTo(x, y - r)
      ctx.lineTo(x + r * 0.86, y)
      ctx.lineTo(x, y + r)
      ctx.lineTo(x - r * 0.86, y)
      ctx.closePath()
      break
    case 'triangle':
      ctx.moveTo(x, y - r)
      ctx.lineTo(x + r * 0.92, y + r * 0.72)
      ctx.lineTo(x - r * 0.92, y + r * 0.72)
      ctx.closePath()
      break
    case 'down':
      ctx.moveTo(x, y + r)
      ctx.lineTo(x + r * 0.92, y - r * 0.72)
      ctx.lineTo(x - r * 0.92, y - r * 0.72)
      ctx.closePath()
      break
    case 'hex':
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2
        const px = x + Math.cos(a) * r
        const py = y + Math.sin(a) * r
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      break
    case 'ring':
      ctx.arc(x, y, r * 0.86, 0, TAU)
      break
    case 'star': {
      const inner = r * 0.44
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI / 5) * i - Math.PI / 2
        const rr = i % 2 === 0 ? r : inner
        const px = x + Math.cos(a) * rr
        const py = y + Math.sin(a) * rr
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      break
    }
    case 'sparkle':
      ctx.moveTo(x, y - r)
      ctx.quadraticCurveTo(x, y, x + r, y)
      ctx.quadraticCurveTo(x, y, x, y + r)
      ctx.quadraticCurveTo(x, y, x - r, y)
      ctx.quadraticCurveTo(x, y, x, y - r)
      ctx.closePath()
      break
    case 'oval':
      ctx.ellipse(x, y, r * 1.05, r * 0.72, 0, 0, TAU)
      break
    case 'pentagon':
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5 - Math.PI / 2
        const px = x + Math.cos(a) * r
        const py = y + Math.sin(a) * r
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      break
    case 'cross': {
      const a = r * 0.36
      const b = r * 0.92
      ctx.moveTo(x - a, y - b)
      ctx.lineTo(x + a, y - b)
      ctx.lineTo(x + a, y - a)
      ctx.lineTo(x + b, y - a)
      ctx.lineTo(x + b, y + a)
      ctx.lineTo(x + a, y + a)
      ctx.lineTo(x + a, y + b)
      ctx.lineTo(x - a, y + b)
      ctx.lineTo(x - a, y + a)
      ctx.lineTo(x - b, y + a)
      ctx.lineTo(x - b, y - a)
      ctx.lineTo(x - a, y - a)
      ctx.closePath()
      break
    }
    case 'dot':
    case 'circle':
    default:
      ctx.arc(x, y, r * 0.72, 0, TAU)
      break
  }
}

function drawMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  shape: MarkerShape,
  color: string,
  later: boolean,
  selected: boolean,
  ink: string,
) {
  if (selected) {
    ctx.beginPath()
    ctx.arc(x, y, r + 5, 0, TAU)
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, r + 8.5, 0, TAU)
    ctx.globalAlpha = 0.3
    ctx.strokeStyle = ink
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  traceShape(ctx, x, y, r, shape)
  if (shape === 'ring') {
    ctx.strokeStyle = color
    ctx.lineWidth = Math.max(1.6, r * 0.34)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, Math.max(0.8, r * 0.16), 0, TAU)
    ctx.fillStyle = color
    ctx.fill()
  } else {
    ctx.fillStyle = color
    ctx.globalAlpha = later ? 0.42 : 1
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = later ? ink : 'rgba(0,0,0,.55)'
    ctx.globalAlpha = later ? 0.6 : 1
    ctx.lineWidth = later ? 1.1 : 1.4
    if (later) ctx.setLineDash([2.5, 2.5])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 1
  }
  if (later) {
    ctx.beginPath()
    ctx.arc(x, y, r + 3, 0, TAU)
    ctx.globalAlpha = 0.35
    ctx.strokeStyle = ink
    ctx.lineWidth = 0.8
    ctx.setLineDash([2, 3])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 1
  }
}

/* ================= 比例尺 ================= */

function niceDistance(km: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(km)))
  const n = km / pow
  return (n >= 5 ? 5 : n >= 2 ? 2 : 1) * pow
}

function formatDenominator(denom: number): string {
  if (denom >= 1e8) return `1:${(denom / 1e8).toFixed(denom >= 1e9 ? 0 : 1)} 亿`
  if (denom >= 1e4) return `1:${Math.round(denom / 1e4)} 万`
  return `1:${Math.round(denom)}`
}

/**
 * 按目标比例尺反算 zoom。
 * 画布越宽，同一 zoom 的 pxPerDeg 越大；固定 zoom 会让「1:100 万」在桌面变成别的比例。
 * 这里用「1 厘米 ≈ 37.8 CSS 像素」的约定，把目标分母换算为 px/度。
 */
function zoomForDenominator(denom: number, lat: number, canvasWidth: number): number {
  const kmPerPx = denom / 3_780_000
  const pxPerDeg = (111.32 * Math.cos(rad(clamp(lat, -70, 70)))) / Math.max(1e-9, kmPerPx)
  return clamp((pxPerDeg * 360 * FLAT_AT) / Math.max(1, canvasWidth), ZOOM_MIN, ZOOM_MAX)
}

/* ================= 全球地理标注 ================= */

const GEO_LABELS: { name: string; lon: number; lat: number; sea?: boolean }[] = [
  { name: '亚洲', lon: 90, lat: 46 },
  { name: '欧洲', lon: 16, lat: 52 },
  { name: '非洲', lon: 20, lat: 5 },
  { name: '北美洲', lon: -102, lat: 45 },
  { name: '南美洲', lon: -60, lat: -16 },
  { name: '大洋洲', lon: 134, lat: -25 },
  { name: '南极洲', lon: 20, lat: -78 },
  { name: '太平洋', lon: -150, lat: 0, sea: true },
  { name: '大西洋', lon: -30, lat: 8, sea: true },
  { name: '印度洋', lon: 78, lat: -22, sea: true },
]

/* ================= 组件 ================= */

export function MineralGlobe({
  sites,
  selectedId,
  focus,
  onFocusDone,
  onSelect,
}: {
  /** 已按分类与「后世」开关过滤后的矿点 */
  sites: MineralSite[]
  selectedId: string | null
  /** 外部定位请求：nonce 保证重复点击同一矿点也触发；denom 优先于 zoom，用于落到指定比例尺 */
  focus: { id: string; zoom?: number; denom?: number; nonce: number } | null
  onFocusDone?: () => void
  onSelect: (site: MineralSite | null) => void
}) {
  const { theme, battery } = useTheme()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 360, h: 460 })
  const [mode, setMode] = useState<'globe' | 'flat'>(
    () => (HOME.zoom >= FLAT_AT ? 'flat' : 'globe'),
  )

  const viewRef = useRef<ViewState>({ ...HOME })
  const drawRef = useRef<() => void>(() => {})
  const rafRef = useRef(0)
  const qualityRef = useRef<'full' | 'draft'>('full')
  const idleRef = useRef(0)

  const requestDraw = useCallback(() => {
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      drawRef.current()
    })
  }, [])

  /** 交互期间降分辨率渲染（dpr 上限 1.5），静止 280ms 后回到全质量 */
  const markInteracting = useCallback(() => {
    qualityRef.current = 'draft'
    window.clearTimeout(idleRef.current)
    idleRef.current = window.setTimeout(() => {
      qualityRef.current = 'full'
      drawRef.current()
    }, 280)
  }, [])

  const applyView = useCallback(
    (next: Partial<ViewState>) => {
      const v = viewRef.current
      const merged: ViewState = {
        lon: wrapLon(next.lon ?? v.lon),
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

  /* 地图配色：跟随主题与省电模式的 CSS 变量 */
  const colors = useMemo<MapColors>(() => readMapColors(theme, battery), [theme, battery])

  /* 矿种色：随主题重读（浅色主题使用加深后的一套） */
  const mineralColors = useMemo<Record<string, string>>(() => readMineralColors(theme), [theme])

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

  /* 陆地环预处理：球面填充一次算好，平面模式另走平滑路径 */
  const landRings = useMemo(() => (worldLand?.land ?? []).map((ring) => prep(ring)), [])
  const flatRings = useMemo(() => (worldLand?.land ?? []).map((ring) => flatPrep(ring)), [])

  /* 星空（按尺寸生成一次，省电模式不画） */
  const starsRef = useRef<{ x: number; y: number; r: number; a: number }[]>([])
  const starKeyRef = useRef('')
  const ensureStars = useCallback((w: number, h: number) => {
    const key = `${w}x${h}`
    if (starKeyRef.current === key) return starsRef.current
    starKeyRef.current = key
    let seed = 20261202
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      return seed / 0x7fffffff
    }
    const out: { x: number; y: number; r: number; a: number }[] = []
    const count = Math.round((w * h) / 5200)
    for (let i = 0; i < count; i++) {
      out.push({ x: rnd() * w, y: rnd() * h, r: 0.4 + rnd() * 1.2, a: 0.14 + rnd() * 0.62 })
    }
    starsRef.current = out
    return out
  }, [])

  /* 排序：重要度优先，标签与命中都按此顺序 */
  const orderedSites = useMemo(
    () => [...sites].sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name, 'zh')),
    [sites],
  )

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
    const pxPerDeg = w / (360 / (v.zoom / FLAT_AT))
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
    /** 矿点与地理标注用：平面模式取最近经度副本，不依赖三绘 */
    const project = (lon: number, lat: number): GlobePoint =>
      isGlobe
        ? projGlobe(lon, lat)
        : {
            x: cx + wrapLon(lon - v.lon) * pxPerDeg,
            y: cy - (lat - v.lat) * pxPerDeg,
            visible: true,
            depth: 1,
          }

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

    /* ---------- 2. 经纬网（球面，压在陆地下方） ---------- */
    if (isGlobe) {
      ctx.lineWidth = 0.5
      for (let lon = -180; lon < 180; lon += 30) {
        const pts: [number, number][] = []
        for (let lat = -85; lat <= 85; lat += 3) pts.push([lon, lat])
        ctx.strokeStyle = lon === 0 ? colors.gridStrong : colors.grid
        strokeChain(ctx, pts, true, projGlobe, vis)
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        const pts: [number, number][] = []
        for (let lon = -180; lon <= 180; lon += 3) pts.push([lon, lat])
        ctx.strokeStyle = lat === 0 ? colors.gridStrong : colors.grid
        strokeChain(ctx, pts, true, projGlobe, vis)
      }
    }

    /* ---------- 3. 陆地 ---------- */
    ctx.fillStyle = colors.land
    ctx.strokeStyle = colors.landStroke
    ctx.lineWidth = 0.6
    if (isGlobe) {
      const vp = rad(v.lat)
      const vl = rad(v.lon)
      const vx = Math.cos(vp) * Math.cos(vl)
      const vy = Math.cos(vp) * Math.sin(vl)
      const vz = Math.sin(vp)
      for (const item of landRings) {
        /* 整环落在背面（含 1° 余量）→ 跳过，省掉一半海岸线的三角函数与二分 */
        if (vx * item.vx + vy * item.vy + vz * item.vz < -item.sinR - 0.02) continue
        fillPrepared(ctx, item, true, projGlobe, vis, 0, cx, cy, R, v.lon, v.lat)
        strokePrepared(ctx, item, true, projGlobe, vis, 0)
      }
    } else {
      ctx.lineJoin = 'round'
      const lonHalf = w / (2 * pxPerDeg)
      const latHalf = h / (2 * pxPerDeg)
      for (const item of flatRings) {
        if (item.ring.length < 3) continue
        if (item.maxLat < v.lat - latHalf - 1 || item.minLat > v.lat + latHalf + 1) continue
        const shift = Math.round((v.lon - item.midLon) / 360) * 360
        if (item.maxLon + shift < v.lon - lonHalf - 2 || item.minLon + shift > v.lon + lonHalf + 2) continue
        ctx.beginPath()
        traceFlatRing(ctx, item.ring, shift, v.lon, v.lat, pxPerDeg, cx, cy)
        ctx.fill()
        ctx.stroke()
      }
    }

    /* ---------- 3.5 经纬网（平面，压在陆地上方） ----------
     * 放大到矿区尺度时视野可能全在内陆，网格若藏在陆地下方就完全看不见；
     * 压在上方才有方向与坐标参照。球面仍保持疆域图的「海上有网、陆上无网」。 */
    if (!isGlobe) {
      const gridStep = v.zoom < 4 ? 30 : v.zoom < 10 ? 10 : v.zoom < 30 ? 5 : v.zoom < 120 ? 1 : v.zoom < 500 ? 0.5 : v.zoom < 1500 ? 0.2 : 0.1
      const lonSpan = w / pxPerDeg
      const latSpan = h / pxPerDeg
      const lonFrom = Math.ceil((v.lon - lonSpan / 2) / gridStep) * gridStep
      const lonTo = v.lon + lonSpan / 2
      const latFrom = Math.max(-85, Math.ceil((v.lat - latSpan / 2) / gridStep) * gridStep)
      const latTo = Math.min(85, v.lat + latSpan / 2)
      ctx.font = '400 10px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
      ctx.lineWidth = 0.6
      for (let lon = lonFrom; lon <= lonTo; lon += gridStep) {
        const x = cx + (lon - v.lon) * pxPerDeg
        ctx.strokeStyle = Math.abs(lon) < 1e-9 ? colors.gridStrong : colors.grid
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, h)
        ctx.stroke()
        /* 经度标注：避开左上徽标与右上缩放按钮 */
        if (x > 150 && x < w - 70) {
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillStyle = colors.text3
          ctx.strokeStyle = colors.halo
          ctx.lineWidth = 2.5
          const txt = `${Math.abs(lon).toFixed(gridStep < 1 ? 1 : 0)}°${lon >= 0 ? 'E' : 'W'}`
          ctx.strokeText(txt, x, 12)
          ctx.fillText(txt, x, 12)
          ctx.lineWidth = 0.6
        }
      }
      for (let lat = latFrom; lat <= latTo; lat += gridStep) {
        const y = cy - (lat - v.lat) * pxPerDeg
        ctx.strokeStyle = Math.abs(lat) < 1e-9 ? colors.gridStrong : colors.grid
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
        ctx.stroke()
        /* 纬度标注：避开左上徽标与左下比例尺 */
        if (y > 48 && y < h - 30) {
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillStyle = colors.text3
          ctx.strokeStyle = colors.halo
          ctx.lineWidth = 2.5
          const txt = `${Math.abs(lat).toFixed(gridStep < 1 ? 1 : 0)}°${lat >= 0 ? 'N' : 'S'}`
          ctx.strokeText(txt, 8, y)
          ctx.fillText(txt, 8, y)
          ctx.lineWidth = 0.6
        }
      }
    }

    /* ---------- 4. 球体立体化：暗角 + 高光 + 球缘 ---------- */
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
      ctx.stroke()
    }

    /* ---------- 5. 全球地理标注 ---------- */
    if (isGlobe && v.zoom < 3.4) {
      const fade0 = clamp((3.4 - v.zoom) / 2.2, 0, 1)
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineJoin = 'round'
      for (const label of GEO_LABELS) {
        const p = projGlobe(label.lon, label.lat)
        if (!p.visible || p.depth < 0.22) continue
        const fade = fade0 * clamp((p.depth - 0.22) / 0.45, 0, 1)
        if (fade <= 0.02) continue
        ctx.globalAlpha = fade * (label.sea ? 0.55 : 0.85)
        ctx.font = label.sea
          ? 'italic 500 12px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
          : '500 13px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
        ctx.strokeStyle = colors.halo
        ctx.lineWidth = 3
        ctx.strokeText(label.name, p.x, p.y)
        ctx.fillStyle = label.sea ? colors.text3 : colors.label
        ctx.fillText(label.name, p.x, p.y)
      }
      ctx.restore()
    }

    /* ---------- 6. 矿区范围 ---------- */
    const centerPxPerDeg = isGlobe ? R * (Math.PI / 180) : pxPerDeg
    for (const s of orderedSites) {
      if (s.tier > 2 && v.zoom < 8) continue
      const kmPerPx = 111.32 / centerPxPerDeg
      const rpx = s.radiusKm / Math.max(1e-6, kmPerPx)
      if (!Number.isFinite(rpx) || rpx < 7) continue
      const p = project(s.lon, s.lat)
      if (!p.visible) continue
      const rr = Math.min(rpx, Math.max(w, h) * 0.9)
      ctx.globalAlpha = s.status === 'later' ? 0.04 : 0.07
      ctx.fillStyle = mineralColors[s.category] ?? FALLBACK_ACCENT
      ctx.beginPath()
      ctx.arc(p.x, p.y, rr, 0, TAU)
      ctx.fill()
      ctx.globalAlpha = s.status === 'later' ? 0.18 : 0.3
      ctx.strokeStyle = mineralColors[s.category] ?? FALLBACK_ACCENT
      ctx.lineWidth = 1
      ctx.setLineDash([4, 4])
      ctx.stroke()
      ctx.setLineDash([])
      ctx.globalAlpha = 1
    }

    /* ---------- 7. 矿点与标签 ---------- */
    const showTier = v.zoom < 1.6 ? 1 : v.zoom < 5 ? 2 : 3
    const labelMinZoom = (tier: number) => (tier === 1 ? 2.4 : tier === 2 ? 6 : 16)
    const placed: { x: number; y: number; w: number; h: number }[] = []
    ctx.font = '500 11px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'

    for (const s of orderedSites) {
      if (s.tier > showTier) continue
      const p = project(s.lon, s.lat)
      if (!p.visible) continue
      if (isGlobe && p.depth < 0.18) continue
      if (p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) continue
      const shape = CATEGORY_SHAPE[s.category] ?? 'circle'
      const color = mineralColors[s.category] ?? FALLBACK_ACCENT
      const r = (s.tier === 1 ? 6.2 : s.tier === 2 ? 5 : 4) * (isGlobe ? 0.92 : 1)
      const selected = selectedId === s.id
      drawMarker(ctx, p.x, p.y, selected ? r + 1.5 : r, shape, color, s.status === 'later', selected, colors.label)

      /* 标签：选中点始终显示；其余按重要度与缩放级别显示 */
      const showLabel = selected || v.zoom >= labelMinZoom(s.tier)
      if (!showLabel) continue
      const text = s.status === 'later' ? `${s.name} · 后世` : s.name
      const tw = ctx.measureText(text).width
      const lx = p.x + r + 6
      const ly = p.y
      const box = { x: lx - 2, y: ly - 7, w: tw + 4, h: 14 }
      if (box.x > w - 4 || box.y < 2 || box.y + box.h > h - 2) continue
      const clash = placed.some(
        (q) => !(box.x > q.x + q.w || box.x + box.w < q.x || box.y > q.y + q.h || box.y + box.h < q.y),
      )
      if (clash) continue
      placed.push(box)
      ctx.globalAlpha = s.status === 'later' ? 0.75 : 1
      ctx.strokeStyle = colors.halo
      ctx.lineWidth = 3
      ctx.strokeText(text, lx, ly)
      ctx.fillStyle = selected ? colors.accent : s.status === 'later' ? colors.text3 : colors.label
      ctx.fillText(text, lx, ly)
      ctx.globalAlpha = 1
    }

    /* ---------- 8. 平面视图暗角 ---------- */
    if (!isGlobe) {
      const vig = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.36, cx, cy, Math.max(w, h) * 0.72)
      vig.addColorStop(0, 'rgba(0,0,0,0)')
      vig.addColorStop(1, colors.vignette)
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, w, h)
    }

    /* ---------- 9. 比例尺 ---------- */
    const kmPerPx = isGlobe
      ? 111.32 / (R * (Math.PI / 180))
      : 111.32 * Math.cos(rad(clamp(v.lat, -80, 80))) / pxPerDeg
    const niceKm = niceDistance(kmPerPx * 92)
    const barPx = niceKm / Math.max(1e-9, kmPerPx)
    const bx = 14
    const by = h - 22
    ctx.save()
    ctx.globalAlpha = 0.86
    ctx.fillStyle = colors.panel
    const panelW = Math.max(barPx + 22, 148)
    ctx.beginPath()
    ctx.roundRect(bx - 6, by - 32, panelW, 42, 8)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = colors.panelLine
    ctx.lineWidth = 1
    ctx.stroke()
    /* 交替明暗段，像地图比例尺 */
    const segments = 4
    for (let i = 0; i < segments; i++) {
      ctx.fillStyle = i % 2 === 0 ? colors.label : colors.sea
      ctx.fillRect(bx + (barPx / segments) * i, by - 4, barPx / segments, 7)
    }
    ctx.strokeStyle = colors.panelLine
    ctx.lineWidth = 1.1
    ctx.strokeRect(bx, by - 4, barPx, 7)
    ctx.font = '500 10px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillStyle = colors.label
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(`${Math.round(niceKm)} km`, bx, by - 9)
    ctx.fillStyle = colors.text3
    ctx.font = '400 9px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(formatDenominator(3_780_000 * kmPerPx), bx + barPx + 9, by - 9)
    ctx.restore()

    /* ---------- 10. 指北针（平面） ---------- */
    if (!isGlobe) {
      const nx = w - 26
      const ny = 86
      ctx.save()
      ctx.globalAlpha = 0.62
      ctx.strokeStyle = colors.label
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(nx, ny, 12, 0, TAU)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(nx, ny - 10)
      ctx.lineTo(nx + 4.5, ny + 4)
      ctx.lineTo(nx, ny + 1.5)
      ctx.lineTo(nx - 4.5, ny + 4)
      ctx.closePath()
      ctx.fillStyle = colors.label
      ctx.fill()
      ctx.font = '600 9px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = colors.text3
      ctx.fillText('N', nx, ny + 20)
      ctx.restore()
    }

    /* ---------- 11. 操作提示 ---------- */
    ctx.font = '400 11px system-ui, sans-serif'
    ctx.fillStyle = colors.text3
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillText(isGlobe ? '拖动旋转 · 缩放' : '拖动平移 · 缩放 · 点击矿点', w - 10, h - 10)
    ctx.textAlign = 'center'
  }, [size, colors, mineralColors, orderedSites, selectedId, battery, ensureStars, landRings, flatRings])

  useEffect(() => { drawRef.current = draw })
  useEffect(() => { draw() }, [draw])
  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])
  useEffect(() => () => { if (idleRef.current) window.clearTimeout(idleRef.current) }, [])

  /* ---------- 视角动画 ---------- */
  const animRef = useRef(0)
  const animateTo = useCallback((to: ViewState) => {
    if (animRef.current) cancelAnimationFrame(animRef.current)
    const from = { ...viewRef.current }
    const dLon = wrapLon(to.lon - from.lon)
    const dLat = to.lat - from.lat
    const dZoom = to.zoom - from.zoom
    const t0 = performance.now()
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / 620)
      const e = 1 - Math.pow(1 - t, 3)
      viewRef.current = {
        lon: wrapLon(from.lon + dLon * e),
        lat: clamp(from.lat + dLat * e, -85, 85),
        zoom: clamp(from.zoom + dZoom * e, ZOOM_MIN, ZOOM_MAX),
      }
      const m = viewRef.current.zoom >= FLAT_AT ? 'flat' : 'globe'
      setMode((cur) => (cur === m ? cur : m))
      markInteracting()
      requestDraw()
      if (t < 1) animRef.current = requestAnimationFrame(step)
      else {
        animRef.current = 0
        viewRef.current = { ...to }
        requestDraw()
      }
    }
    animRef.current = requestAnimationFrame(step)
  }, [requestDraw, markInteracting])
  useEffect(() => () => { if (animRef.current) cancelAnimationFrame(animRef.current) }, [])

  /* 外部定位：从列表 / 搜索进来时飞向矿点 */
  const focusRef = useRef<{ id: string; zoom?: number; denom?: number; nonce: number } | null>(null)
  useEffect(() => {
    if (!focus) return
    if (focusRef.current && focusRef.current.nonce === focus.nonce) return
    focusRef.current = focus
    const s = mineralSites.find((x) => x.id === focus.id)
    if (!s) { onFocusDone?.(); return }
    const width = wrapRef.current?.clientWidth || size.w
    const zoom = focus.denom
      ? zoomForDenominator(focus.denom, s.lat, width)
      : focus.zoom ?? Math.max(viewRef.current.zoom, 32)
    animateTo({ lon: s.lon, lat: clamp(s.lat, -70, 70), zoom })
    onFocusDone?.()
  }, [focus, animateTo, onFocusDone, size.w])

  /* ---------- 交互 ---------- */
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null)
  const vel = useRef({ lon: 0, lat: 0 })
  const lastMove = useRef({ t: 0, dx: 0, dy: 0 })
  const inertiaRef = useRef(0)
  const dragMoved = useRef(false)

  const stopInertia = useCallback(() => {
    if (inertiaRef.current) cancelAnimationFrame(inertiaRef.current)
    inertiaRef.current = 0
  }, [])

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    stopInertia()
    ;(e.target as HTMLCanvasElement).setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    vel.current = { lon: 0, lat: 0 }
    dragMoved.current = false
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
    if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved.current = true
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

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
      const now = performance.now()
      const dt = Math.max(1, now - lastMove.current.t)
      vel.current = {
        lon: vel.current.lon * 0.65 + (-dx * k / dt) * 0.35,
        lat: vel.current.lat * 0.65 + (dy * k / dt) * 0.35,
      }
      lastMove.current = { t: now, dx, dy }
    } else {
      const pxPerDeg = size.w / (360 / (v.zoom / FLAT_AT))
      applyView({ lon: v.lon - dx / pxPerDeg, lat: v.lat + dy / pxPerDeg })
    }
  }

  const endPointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinchStart.current = null
    if (pointers.current.size > 0) return
    if (viewRef.current.zoom >= FLAT_AT) return
    let { lon: vLon, lat: vLat } = vel.current
    if (Math.abs(vLon) < 0.0006 && Math.abs(vLat) < 0.0006) return
    const step = () => {
      vLon *= 0.93
      vLat *= 0.93
      const v0 = viewRef.current
      viewRef.current = { ...v0, lon: wrapLon(v0.lon + vLon * 16), lat: clamp(v0.lat + vLat * 16, -85, 85) }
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

  /* 滚轮缩放 */
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const factor = Math.exp(-e.deltaY * 0.0016)
      const v = viewRef.current
      const next = clamp(v.zoom * factor, ZOOM_MIN, ZOOM_MAX)
      /* 球面：朝指针方向调整视角中心 */
      if (v.zoom < FLAT_AT && next < FLAT_AT) {
        const rect = el.getBoundingClientRect()
        const x = e.clientX - rect.left - size.w / 2
        const y = e.clientY - rect.top - size.h / 2
        const R = globeRadius(size.w, size.h, v.zoom)
        if (Math.hypot(x, y) < R * 0.92) {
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

  /* 点击选中 */
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragMoved.current) return
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const v = viewRef.current
    const { w, h } = size
    const cx = w / 2
    const cy = h / 2
    const isGlobe = v.zoom < FLAT_AT
    const R = globeRadius(w, h, v.zoom)
    const pxPerDeg = w / (360 / (v.zoom / FLAT_AT))
    const project = (lon: number, lat: number): GlobePoint => {
      if (!isGlobe) {
        return {
          x: cx + wrapLon(lon - v.lon) * pxPerDeg,
          y: cy - (lat - v.lat) * pxPerDeg,
          visible: true,
          depth: 1,
        }
      }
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
    const showTier = v.zoom < 1.6 ? 1 : v.zoom < 5 ? 2 : 3
    let best: MineralSite | null = null
    let bestD = 16
    for (const s of orderedSites) {
      if (s.tier > showTier) continue
      const p = project(s.lon, s.lat)
      if (!p.visible) continue
      const d = Math.hypot(p.x - x, p.y - y)
      if (d < bestD) {
        bestD = d
        best = s
      }
    }
    onSelect(best)
  }

  /* 键盘 */
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const v = viewRef.current
    const step = e.shiftKey ? 15 : 4
    let handled = true
    if (e.key === 'ArrowLeft') applyView({ lon: v.lon - step })
    else if (e.key === 'ArrowRight') applyView({ lon: v.lon + step })
    else if (e.key === 'ArrowUp') applyView({ lat: v.lat + step })
    else if (e.key === 'ArrowDown') applyView({ lat: v.lat - step })
    else if (e.key === '+' || e.key === '=') applyView({ zoom: v.zoom * 1.7 })
    else if (e.key === '-' || e.key === '_') applyView({ zoom: v.zoom / 1.7 })
    else if (e.key === 'Home') animateTo({ ...HOME })
    else handled = false
    if (handled) e.preventDefault()
  }

  const selected = orderedSites.find((s) => s.id === selectedId) ?? null
  const laterCount = orderedSites.filter((s) => s.status === 'later').length

  return (
    <div className="globe-wrap mn-globe" ref={wrapRef} data-mode={mode}>
      <canvas
        ref={canvasRef}
        className="globe-canvas"
        style={{ width: size.w, height: size.h }}
        role="img"
        aria-label={`全球矿藏分布图：${orderedSites.length} 处矿点，按${mineralCategories.map((c) => c.name).join('、')}分类。拖动旋转地球，滚轮或双指缩放，点击矿点查看古今地名与开采方法`}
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
        aria-label="矿藏地图键盘操作：方向键旋转平移，加号减号缩放，Home 重置"
        onKeyDown={onKeyDown}
      />
      <div className="mn-badge tiny muted">
        {mode === 'flat' ? '平面视图' : '地球仪'} · {orderedSites.length} 处矿点
        {laterCount > 0 ? ` · ${laterCount} 处后世发现` : ''}
      </div>
      <div className="globe-zoom">
        <button className="globe-zoom-btn" aria-label="放大" onClick={() => applyView({ zoom: viewRef.current.zoom * 1.7 })}>+</button>
        <button className="globe-zoom-btn" aria-label="缩小" onClick={() => applyView({ zoom: viewRef.current.zoom / 1.7 })}>−</button>
        {selected && (
          <button
            className="globe-zoom-btn mn-zoom-target"
            aria-label={`放大到${selected.name}矿区尺度`}
            title="放大到矿区尺度（约 1:100 万，图上 1 cm ≈ 10 km）"
            onClick={() => animateTo({
              lon: selected.lon,
              lat: clamp(selected.lat, -70, 70),
              zoom: zoomForDenominator(MINERAL_MAP_DENOM, selected.lat, size.w),
            })}
          >
            ◎
          </button>
        )}
        <button className="globe-zoom-btn" aria-label="重置为全球视图" onClick={() => animateTo({ ...HOME })}>⌂</button>
      </div>
      <div className="mn-hint tiny muted">矿点坐标为近似位置 · 底图为矢量示意，非真实影像</div>
    </div>
  )
}

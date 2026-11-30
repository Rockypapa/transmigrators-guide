import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { MINERAL_MAP_DENOM, mineralCategories, mineralSites, worldLand } from '../data/access'
import type { MineralSite } from '../data/access'
import { useTheme } from '../theme'
import { TAU, deg, rad, unwrapRing, wrapLon } from './globe-geometry'
import type { Ring } from './globe-geometry'

/* ================= 投影与缩放常量 ================= */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

const ZOOM_MIN = 1
/** 最大放大：平面模式下可继续贴近到约 1:15 万，方便查看矿区细节 */
const ZOOM_MAX = 3200
/** 球面 → 平面切换阈值 */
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

interface GlobePoint {
  x: number
  y: number
  visible: boolean
  depth: number
}

/* ================= 确定性噪声 =================
 * 底图与高倍地形都使用同一套 value noise，保证每次打开画面一致。
 */

function hash2(ix: number, iy: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + 1442695041
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const smoothstep = (t: number) => t * t * (3 - 2 * t)

function vnoise(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = smoothstep(x - ix)
  const fy = smoothstep(y - iy)
  const a = hash2(ix, iy)
  const b = hash2(ix + 1, iy)
  const c = hash2(ix, iy + 1)
  const d = hash2(ix + 1, iy + 1)
  const top = a + (b - a) * fx
  const bottom = c + (d - c) * fx
  return top + (bottom - top) * fy
}

function fbm(x: number, y: number, octaves = 4): number {
  let sum = 0
  let amp = 0.5
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += vnoise(x, y) * amp
    norm += amp
    x = x * 2.03 + 17.3
    y = y * 2.01 - 9.7
    amp *= 0.5
  }
  return sum / norm
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ================= 卫星底图纹理 =================
 * 等距圆柱投影的离屏画布：现代世界海陆、湖泊、冰盖、气候带与地形纹理。
 * 它不是真实卫星影像，而是按当前世界海陆轮廓生成的「卫星风」底图；
 * 矿点定位仍以经纬度为准。
 */

const TEX_W = 3072
const TEX_H = 1536

interface EarthTexture {
  canvas: HTMLCanvasElement
  width: number
  height: number
  data: Uint8ClampedArray
  /** 1 = 陆地，0 = 海洋/湖泊；用于球面高光与高倍地形 */
  land: Uint8Array
}

interface Lake {
  lon: number
  lat: number
  rx: number
  ry: number
  rot?: number
}

const LAKES: Lake[] = [
  { lon: 50.5, lat: 41.6, rx: 4.0, ry: 5.6, rot: 0.35 }, // 里海
  { lon: 59.5, lat: 45.0, rx: 1.9, ry: 2.8 }, // 咸海
  { lon: 108.0, lat: 53.5, rx: 0.75, ry: 3.1 }, // 贝加尔湖
  { lon: -87.5, lat: 47.6, rx: 2.3, ry: 0.75 }, // 苏必利尔湖
  { lon: -87.0, lat: 44.0, rx: 0.75, ry: 2.1 }, // 密歇根湖
  { lon: -82.4, lat: 44.8, rx: 1.1, ry: 1.15 }, // 休伦湖
  { lon: -81.2, lat: 42.2, rx: 1.35, ry: 0.45 }, // 伊利湖
  { lon: -77.8, lat: 43.6, rx: 0.85, ry: 0.33 }, // 安大略湖
  { lon: 33.0, lat: -1.0, rx: 1.25, ry: 1.2 }, // 维多利亚湖
  { lon: 29.5, lat: -6.0, rx: 0.38, ry: 3.2 }, // 坦噶尼喀湖
  { lon: 34.5, lat: -12.0, rx: 0.38, ry: 2.5 }, // 马拉维湖
  { lon: -69.3, lat: -15.8, rx: 0.8, ry: 0.5 }, // 的的喀喀湖
  { lon: 14.5, lat: 13.2, rx: 1.25, ry: 0.8 }, // 乍得湖
  { lon: 31.5, lat: 61.0, rx: 1.0, ry: 0.9 }, // 拉多加湖
  { lon: 35.5, lat: 62.0, rx: 0.8, ry: 0.7 }, // 奥涅加湖
  { lon: 74.5, lat: 46.3, rx: 0.9, ry: 2.4 }, // 巴尔喀什湖
  { lon: 77.3, lat: 42.4, rx: 0.9, ry: 0.3 }, // 伊塞克湖
  { lon: 43.0, lat: 38.6, rx: 0.6, ry: 0.4 }, // 凡湖
  { lon: 45.4, lat: 37.7, rx: 0.4, ry: 0.6 }, // 乌尔米耶湖
  { lon: 35.5, lat: 31.5, rx: 0.15, ry: 0.5 }, // 死海
  { lon: 100.2, lat: 36.9, rx: 0.8, ry: 0.5 }, // 青海湖
  { lon: 36.1, lat: 3.5, rx: 0.3, ry: 1.4 }, // 图尔卡纳湖
  { lon: 137.3, lat: -28.4, rx: 0.8, ry: 0.7 }, // 艾尔湖
]

const lonToX = (lon: number) => ((lon + 180) / 360) * TEX_W
const latToY = (lat: number) => ((90 - lat) / 180) * TEX_H

/** 逐环填充：避免把上千个子路径合成一条路径时产生跨图的三角形伪影 */
function fillRings(ctx: CanvasRenderingContext2D, rings: Ring[], style: string) {
  ctx.fillStyle = style
  for (const ring of rings) {
    if (ring.length < 3) continue
    const un = unwrapRing(ring)
    for (const offset of [-360, 0, 360]) {
      ctx.beginPath()
      ctx.moveTo(lonToX(un[0][0] + offset), latToY(un[0][1]))
      for (let i = 1; i < un.length; i++) ctx.lineTo(lonToX(un[i][0] + offset), latToY(un[i][1]))
      ctx.closePath()
      ctx.fill()
    }
  }
}

function strokeRings(ctx: CanvasRenderingContext2D, rings: Ring[], style: string, width: number) {
  ctx.strokeStyle = style
  ctx.lineWidth = width
  for (const ring of rings) {
    if (ring.length < 3) continue
    const un = unwrapRing(ring)
    for (const offset of [-360, 0, 360]) {
      ctx.beginPath()
      ctx.moveTo(lonToX(un[0][0] + offset), latToY(un[0][1]))
      for (let i = 1; i < un.length; i++) ctx.lineTo(lonToX(un[i][0] + offset), latToY(un[i][1]))
      ctx.closePath()
      ctx.stroke()
    }
  }
}

/** 平面视图下的平滑海岸线：用二次曲线穿过中点，减轻 0.08° 简化数据的折线感 */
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

function fillLakes(ctx: CanvasRenderingContext2D, style: string) {
  ctx.fillStyle = style
  for (const l of LAKES) {
    ctx.beginPath()
    ctx.ellipse(
      lonToX(l.lon),
      latToY(l.lat),
      Math.max(1, (l.rx / 360) * TEX_W),
      Math.max(1, (l.ry / 180) * TEX_H),
      l.rot ?? 0,
      0,
      TAU,
    )
    ctx.fill()
  }
}

function ringCentroid(ring: Ring): [number, number] {
  let x = 0
  let y = 0
  for (const p of ring) {
    x += p[0]
    y += p[1]
  }
  return [x / ring.length, y / ring.length]
}

function buildEarthTexture(rings: Ring[]): EarthTexture {
  const canvas = document.createElement('canvas')
  canvas.width = TEX_W
  canvas.height = TEX_H
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return {
      canvas,
      width: TEX_W,
      height: TEX_H,
      data: new Uint8ClampedArray(TEX_W * TEX_H * 4),
      land: new Uint8Array(TEX_W * TEX_H),
    }
  }
  const rnd = mulberry32(20261201)

  /* ---------- 海洋：深度渐变 + 大尺度洋流纹理 ---------- */
  const ocean = ctx.createLinearGradient(0, 0, 0, TEX_H)
  ocean.addColorStop(0, '#071a2c')
  ocean.addColorStop(0.22, '#0a2943')
  ocean.addColorStop(0.5, '#0d3550')
  ocean.addColorStop(0.78, '#0a2740')
  ocean.addColorStop(1, '#061420')
  ctx.fillStyle = ocean
  ctx.fillRect(0, 0, TEX_W, TEX_H)

  const oceanNoise = document.createElement('canvas')
  oceanNoise.width = 384
  oceanNoise.height = 192
  const onctx = oceanNoise.getContext('2d')
  if (onctx) {
    const oi = onctx.createImageData(384, 192)
    for (let y = 0; y < 192; y++) {
      for (let x = 0; x < 384; x++) {
        const n = fbm(x * 0.035, y * 0.045, 4)
        const g = Math.round(96 + (n - 0.5) * 90)
        const i = (y * 384 + x) * 4
        oi.data[i] = g
        oi.data[i + 1] = g
        oi.data[i + 2] = g
        oi.data[i + 3] = 255
      }
    }
    onctx.putImageData(oi, 0, 0)
  }
  ctx.save()
  ctx.globalCompositeOperation = 'overlay'
  ctx.globalAlpha = 0.22
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(oceanNoise, 0, 0, TEX_W, TEX_H)
  ctx.restore()

  /* 洋流与浅海纹理 */
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * TEX_W
    const y = rnd() * TEX_H
    const rx = 8 + rnd() * 52
    const ry = 1 + rnd() * 4
    ctx.fillStyle = `rgba(105, 175, 205, ${0.012 + rnd() * 0.045})`
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, (rnd() - 0.5) * 0.5, 0, TAU)
    ctx.fill()
  }

  /* 大陆架：陆地外缘的浅海光晕 */
  ctx.save()
  ctx.lineJoin = 'round'
  for (const [width, color] of [
    [30, 'rgba(56, 135, 158, 0.08)'],
    [17, 'rgba(72, 156, 175, 0.12)'],
    [7, 'rgba(98, 184, 194, 0.18)'],
  ] as const) {
    strokeRings(ctx, rings, color, width)
  }
  ctx.restore()

  /* ---------- 陆地掩膜：供球面高光与高倍地形使用 ---------- */
  const mask = document.createElement('canvas')
  mask.width = TEX_W
  mask.height = TEX_H
  const mctx = mask.getContext('2d')
  const land = new Uint8Array(TEX_W * TEX_H)
  if (mctx) {
    mctx.fillStyle = '#000'
    mctx.fillRect(0, 0, TEX_W, TEX_H)
    fillRings(mctx, rings, '#fff')
    /* 湖泊从陆地掩膜中挖掉 */
    fillLakes(mctx, '#000')
    const md = mctx.getImageData(0, 0, TEX_W, TEX_H).data
    for (let i = 0; i < land.length; i++) land[i] = md[i * 4] > 127 ? 1 : 0
  }

  /* ---------- 陆地底色：气候带 + 生物群区 ----------
   * 先画在独立画布上，再用陆地掩膜把海洋像素清成透明。
   * 这样不依赖 clip() 的一次性超长路径，避免跨图三角形伪影。 */
  const landCanvas = document.createElement('canvas')
  landCanvas.width = TEX_W
  landCanvas.height = TEX_H
  const lctx = landCanvas.getContext('2d')
  if (lctx) {
    const climate = lctx.createLinearGradient(0, 0, 0, TEX_H)
    climate.addColorStop(0, '#e8f0f1')
    climate.addColorStop(0.055, '#c8d4cc')
    climate.addColorStop(0.14, '#809071')
    climate.addColorStop(0.26, '#5e7d4e')
    climate.addColorStop(0.335, '#9e9264')
    climate.addColorStop(0.4, '#c0a86f')
    climate.addColorStop(0.47, '#547c47')
    climate.addColorStop(0.53, '#4d7845')
    climate.addColorStop(0.6, '#b19b69')
    climate.addColorStop(0.7, '#6c8258')
    climate.addColorStop(0.82, '#9fafa6')
    climate.addColorStop(0.93, '#e2ebed')
    climate.addColorStop(1, '#f4f8f9')
    lctx.fillStyle = climate
    lctx.fillRect(0, 0, TEX_W, TEX_H)

    /* 生物群区画在独立画布上，最后整体模糊一次，避免出现生硬的椭圆边界 */
    const biomeCanvas = document.createElement('canvas')
    biomeCanvas.width = TEX_W
    biomeCanvas.height = TEX_H
    const bctx = biomeCanvas.getContext('2d')
    const blob = (lon: number, lat: number, rx: number, ry: number, color: string, alpha: number) => {
      if (!bctx) return
      bctx.globalAlpha = alpha
      bctx.fillStyle = color
      bctx.beginPath()
      bctx.ellipse(lonToX(lon), latToY(lat), (rx / 360) * TEX_W, (ry / 180) * TEX_H, 0, 0, TAU)
      bctx.fill()
      bctx.globalAlpha = 1
    }

    /* 湿润区：雨林、季风区、温带森林 */
    for (const [lon, lat, rx, ry] of [
      [-62, -4, 17, 10], [20, 0, 13, 8], [108, 2, 15, 7], [95, 60, 42, 13],
      [-100, 55, 42, 12], [78, 20, 10, 7], [113, 27, 8, 5], [16, 50, 12, 7],
      [-74, 5, 7, 6], [145, -7, 9, 6], [30, -5, 8, 6], [105, -5, 10, 5],
      [122, -2, 8, 5], [-60, -10, 12, 7], [15, -20, 10, 6], [-45, -22, 8, 6],
    ] as const) {
      blob(lon, lat, rx, ry, '#2f5c36', 0.5)
    }
    /* 寒温带针叶林 */
    for (const [lon, lat, rx, ry] of [
      [100, 62, 50, 10], [-105, 62, 45, 10], [25, 62, 20, 8], [60, 60, 25, 8],
      [-70, 50, 28, 8], [130, 55, 25, 8],
    ] as const) {
      blob(lon, lat, rx, ry, '#3d5a45', 0.42)
    }
    /* 干旱区：撒哈拉、阿拉伯、中亚、澳洲内陆、美国西南、阿塔卡马、巴塔哥尼亚 */
    for (const [lon, lat, rx, ry] of [
      [8, 23, 36, 10], [46, 22, 15, 8], [65, 40, 21, 8], [133, -25, 19, 10],
      [-112, 35, 9, 6], [-69, -24, 4, 9], [-69, -45, 6, 7], [52, 32, 12, 6],
      [80, 42, 14, 7], [100, 42, 12, 6], [15, 22, 12, 7], [-8, 20, 10, 6],
      [22, 18, 10, 6], [135, -30, 12, 8], [-68, -30, 4, 10], [25, -22, 8, 6],
      [-104, 30, 7, 5], [62, 30, 10, 5],
    ] as const) {
      blob(lon, lat, rx, ry, '#c2a66b', 0.62)
    }
    /* 高原与山地：灰褐色斑块，营造地形起伏 */
    for (const [lon, lat, rx, ry] of [
      [85, 31, 13, 4], [-70, -22, 4, 15], [-110, 42, 9, 6], [10, 46, 6, 3],
      [44, 42, 7, 3], [60, 58, 3, 9], [-6, 32, 9, 3], [36, 1, 4, 9],
      [75, 42, 9, 3], [108, 34, 6, 3], [147, -28, 4, 7], [100, 25, 7, 3],
      [40, 40, 8, 3], [70, 35, 8, 3], [30, -5, 4, 8], [-75, 5, 4, 8],
      [-45, -20, 5, 6], [120, -5, 4, 6], [135, 35, 4, 3], [90, 50, 8, 4],
    ] as const) {
      blob(lon, lat, rx, ry, '#7b745d', 0.42)
    }
    /* 苔原 */
    for (const [lon, lat, rx, ry] of [
      [100, 70, 60, 8], [-100, 70, 55, 8], [30, 68, 20, 6], [50, 68, 20, 6],
    ] as const) {
      blob(lon, lat, rx, ry, '#8a9a8a', 0.4)
    }

    /* 生物群区柔化后叠回陆地 */
    lctx.save()
    lctx.filter = 'blur(8px)'
    lctx.drawImage(biomeCanvas, 0, 0)
    lctx.restore()

    /* 细节噪声：植被/岩石的斑驳感（在像素级噪声之前先铺一层色块） */
    const noiseColors = ['#24452b', '#3c5b35', '#6f6747', '#877b54', '#496844', '#7e8c69', '#556d3f', '#8f7f5d']
    for (let i = 0; i < 9000; i++) {
      const x = rnd() * TEX_W
      const y = rnd() * TEX_H
      const r = 1 + rnd() * 11
      lctx.globalAlpha = 0.03 + rnd() * 0.09
      lctx.fillStyle = noiseColors[Math.floor(rnd() * noiseColors.length)]
      lctx.beginPath()
      lctx.ellipse(x, y, r, r * (0.35 + rnd() * 0.8), rnd() * TAU, 0, TAU)
      lctx.fill()
    }
    lctx.globalAlpha = 1

    /* ---------- 像素级地形纹理：明暗、色相与微弱起伏 ---------- */
    const img = lctx.getImageData(0, 0, TEX_W, TEX_H)
    const data = img.data
    for (let y = 0; y < TEX_H; y++) {
      const lat = 90 - (y / TEX_H) * 180
      const cosLat = Math.cos(rad(clamp(lat, -80, 80)))
      for (let x = 0; x < TEX_W; x++) {
        const idx = y * TEX_W + x
        const i = idx * 4
        if (!land[idx]) {
          data[i + 3] = 0
          continue
        }
        const lon = (x / TEX_W) * 360 - 180
        const u = lon * cosLat * 0.085
        const v = lat * 0.085
        const n = fbm(u + 11.3, v - 4.2, 4)
        const n2 = fbm(u * 4.1 - 7.1, v * 4.1 + 2.8, 3)
        const e = 0.045
        const gx = (fbm(u + e + 11.3, v - 4.2, 3) - n) / e
        const gy = (fbm(u + 11.3, v + e - 4.2, 3) - n) / e
        const shade = clamp(0.5 + (gx * 0.55 + gy * 0.55), 0, 1)
        const detail = (n - 0.5) * 0.22 + (shade - 0.5) * 0.18 + (n2 - 0.5) * 0.08
        const baseR = data[i]
        const baseG = data[i + 1]
        const baseB = data[i + 2]
        const dry = clamp((baseR - baseG) / 45, 0, 1)
        data[i] = clamp(baseR * (1 + detail) + (n2 - 0.5) * 7, 0, 255)
        data[i + 1] = clamp(baseG * (1 + detail) + (n - 0.5) * 8 - dry * 2, 0, 255)
        data[i + 2] = clamp(baseB * (1 + detail * 0.8) + (n2 - 0.5) * 5, 0, 255)
      }
    }
    lctx.putImageData(img, 0, 0)
    ctx.drawImage(landCanvas, 0, 0)
  }

  /* ---------- 湖泊：现代世界主要湖泊 ---------- */
  ctx.save()
  const lakeGrad = ctx.createLinearGradient(0, TEX_H * 0.2, 0, TEX_H * 0.8)
  lakeGrad.addColorStop(0, '#1d5f7a')
  lakeGrad.addColorStop(0.55, '#12465f')
  lakeGrad.addColorStop(1, '#0b3148')
  for (const l of LAKES) {
    ctx.beginPath()
    ctx.ellipse(
      lonToX(l.lon),
      latToY(l.lat),
      Math.max(1, (l.rx / 360) * TEX_W),
      Math.max(1, (l.ry / 180) * TEX_H),
      l.rot ?? 0,
      0,
      TAU,
    )
    ctx.fillStyle = lakeGrad
    ctx.fill()
    ctx.strokeStyle = 'rgba(150, 210, 220, 0.42)'
    ctx.lineWidth = 1.4
    ctx.stroke()
  }
  ctx.restore()

  /* ---------- 极地冰盖：格陵兰与南极 ---------- */
  const iceRings: Ring[] = []
  for (const ring of rings) {
    if (ring.length < 3) continue
    const [lon, lat] = ringCentroid(ring)
    if ((lat > 59 && lon > -75 && lon < -10) || lat < -60) iceRings.push(ring)
  }
  ctx.save()
  fillRings(ctx, iceRings, '#eef5f5')
  strokeRings(ctx, iceRings, 'rgba(210, 232, 235, 0.65)', 1.3)
  /* 冰盖边缘的蓝灰阴影 */
  ctx.globalAlpha = 0.22
  strokeRings(ctx, iceRings, '#9fc4d1', 6)
  ctx.globalAlpha = 1
  ctx.restore()

  /* 北冰洋海冰：低透明度白色，避免整片死白 */
  const arctic = ctx.createLinearGradient(0, 0, 0, TEX_H * 0.09)
  arctic.addColorStop(0, 'rgba(238, 246, 248, 0.78)')
  arctic.addColorStop(1, 'rgba(238, 246, 248, 0)')
  ctx.fillStyle = arctic
  ctx.fillRect(0, 0, TEX_W, TEX_H * 0.09)
  /* 南极海冰 */
  const antarctic = ctx.createLinearGradient(0, TEX_H * 0.93, 0, TEX_H)
  antarctic.addColorStop(0, 'rgba(238, 246, 248, 0)')
  antarctic.addColorStop(1, 'rgba(238, 246, 248, 0.8)')
  ctx.fillStyle = antarctic
  ctx.fillRect(0, TEX_H * 0.93, TEX_W, TEX_H * 0.07)

  /* ---------- 海岸线 ---------- */
  strokeRings(ctx, rings, 'rgba(205, 230, 224, 0.34)', 1.15)

  /* 湖泊、冰盖与海岸线也要进入球面采样数据 */
  const finalImg = ctx.getImageData(0, 0, TEX_W, TEX_H)
  return { canvas, width: TEX_W, height: TEX_H, data: finalImg.data, land }
}

/* ================= 高倍地形细节 =================
 * 底图约 13 公里/像素；放大到 1:100 万后一个纹理像素会铺满几十个屏幕像素。
 * 这里按经纬度实时生成多尺度地形明暗与色相，让高倍画面仍然像「影像」，
 * 而不是被拉成纯色。它是程序化纹理，不代表真实高程。
 */

function renderTerrainDetail(
  out: HTMLCanvasElement,
  tex: EarthTexture,
  lon0: number,
  lat0: number,
  pxPerDeg: number,
  w: number,
  h: number,
  cx: number,
  cy: number,
  step: number,
  viewMask: Uint8Array | null,
  viewCoast: Uint8Array | null,
): HTMLCanvasElement {
  const dw = Math.max(1, Math.ceil(w / step))
  const dh = Math.max(1, Math.ceil(h / step))
  if (out.width !== dw || out.height !== dh) {
    out.width = dw
    out.height = dh
  }
  const ctx = out.getContext('2d')
  if (!ctx) return out
  const img = ctx.createImageData(dw, dh)
  const data = img.data
  const TW = tex.width
  const TH = tex.height
  const td = tex.data
  const lm = tex.land

  for (let py = 0; py < dh; py++) {
    const lat = lat0 - (py * step + step / 2 - cy) / pxPerDeg
    const cosLat = Math.cos(rad(clamp(lat, -80, 80)))
    for (let px = 0; px < dw; px++) {
      const oi = (py * dw + px) * 4
      if (lat > 85 || lat < -85) {
        data[oi + 3] = 0
        continue
      }
      let lon = lon0 + (px * step + step / 2 - cx) / pxPerDeg
      lon = wrapLon(lon)
      /* 底图颜色双线性采样，避免高倍下出现大色块 */
      const fx = ((lon + 180) / 360) * TW
      const fy = ((90 - lat) / 180) * TH
      let x0 = Math.floor(fx)
      let y0 = Math.floor(fy)
      if (x0 < 0) x0 = 0
      else if (x0 >= TW) x0 = TW - 1
      if (y0 < 0) y0 = 0
      else if (y0 >= TH) y0 = TH - 1
      const x1 = (x0 + 1) % TW
      const y1 = Math.min(TH - 1, y0 + 1)
      const tx = fx - x0
      const ty = fy - y0
      const i00 = (y0 * TW + x0) * 4
      const i10 = (y0 * TW + x1) * 4
      const i01 = (y1 * TW + x0) * 4
      const i11 = (y1 * TW + x1) * 4
      const w00 = (1 - tx) * (1 - ty)
      const w10 = tx * (1 - ty)
      const w01 = (1 - tx) * ty
      const w11 = tx * ty
      const br = td[i00] * w00 + td[i10] * w10 + td[i01] * w01 + td[i11] * w11
      const bg = td[i00 + 1] * w00 + td[i10 + 1] * w10 + td[i01 + 1] * w01 + td[i11 + 1] * w11
      const bb = td[i00 + 2] * w00 + td[i10 + 2] * w10 + td[i01 + 2] * w01 + td[i11 + 2] * w11
      const isLand = viewMask
        ? viewMask[Math.min(h - 1, py * step) * w + Math.min(w - 1, px * step)] === 1
        : lm[y0 * TW + x0] === 1
      const baseLum = 0.3 * br + 0.59 * bg + 0.11 * bb

      if (isLand) {
        /* 低频高程 + 方向光：像卫星影像里的缓坡与山影，而不是高频噪点 */
        const eFreq = 4.5
        const ex = lon * cosLat * eFreq + 4.1
        const ey = lat * eFreq - 2.7
        const elev = fbm(ex, ey, 3)
        const e = 0.12
        const gx = (fbm(ex + e, ey, 3) - elev) / e
        const gy = (fbm(ex, ey + e, 3) - elev) / e
        const slope = clamp((gx + gy) * 0.9, -0.85, 0.85)
        /* 中频起伏补足近景细节：有坡向，但不至于变成高频噪点 */
        const mf = 14
        const mu = lon * cosLat * mf
        const mv = lat * mf
        const med = fbm(mu, mv, 3)
        const me = 0.08
        const mgx = (fbm(mu + me, mv, 3) - med) / me
        const mgy = (fbm(mu, mv + me, 3) - med) / me
        const micro = clamp((mgx + mgy) * 0.7, -0.6, 0.6)
        const grain = fbm(lon * cosLat * 26, lat * 26, 2)
        const ice = lat < -58 || (lat > 58 && baseLum > 182)
        if (ice) {
          const ni = fbm(lon * cosLat * 2.5, lat * 2.5, 3)
          data[oi] = clamp(br + (ni - 0.5) * 12, 0, 255)
          data[oi + 1] = clamp(bg + (ni - 0.5) * 10, 0, 255)
          data[oi + 2] = clamp(bb + (ni - 0.5) * 6 + 4, 0, 255)
        } else {
          const dry = clamp((br - bg) / 35, 0, 1)
          const high = clamp((elev - 0.56) / 0.44, 0, 1)
          let r = br * (0.86 + elev * 0.24) + dry * 10 + high * 24 + (med - 0.5) * 16 + (grain - 0.5) * 8
          let g = bg * (0.86 + elev * 0.22) + high * 16 + (med - 0.5) * 12 + (grain - 0.5) * 7
          let b = bb * (0.9 + elev * 0.16) + high * 10 + (med - 0.5) * 8 + (grain - 0.5) * 5
          const shade = 0.7 + slope * 0.35 + micro * 0.4
          data[oi] = clamp(r * shade, 0, 255)
          data[oi + 1] = clamp(g * shade, 0, 255)
          data[oi + 2] = clamp(b * shade, 0, 255)
        }
      } else {
        /* 海洋：低频起伏 + 细微波纹 + 近岸浅水色。
         * 用固定深海色，避免海岸附近采样到陆地色形成白边。 */
        const n = vnoise(lon * cosLat * 5.2, lat * 5.2)
        const wave = Math.sin(lon * cosLat * 2.1 + lat * 3.3) * 0.5 + 0.5
        const detail = (n - 0.5) * 0.09 + (wave - 0.5) * 0.03
        const shore = viewCoast
          ? Math.pow(
              viewCoast[Math.min(h - 1, py * step) * w + Math.min(w - 1, px * step)] / 255,
              1.6,
            )
          : 0
        data[oi] = clamp(9 + shore * 24 + detail * 18, 0, 255)
        data[oi + 1] = clamp(40 + shore * 54 + detail * 22, 0, 255)
        data[oi + 2] = clamp(67 + shore * 52 + detail * 24, 0, 255)
      }
      data[oi + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return out
}

/* ================= 颜色与矿点形状 ================= */

/** 卫星风地球始终使用深空配色，不随 UI 主题反转，保证影像质感与矿点对比度 */
const SPACE_1 = '#0a0f18'
const SPACE_2 = '#03050a'
const STAR = 'rgba(255,255,255,.68)'
const RIM = 'rgba(126,170,255,.45)'
const MAP_TEXT = '#ece9e2'
const MAP_MUTED = 'rgba(232,233,230,.58)'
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
) {
  if (selected) {
    ctx.beginPath()
    ctx.arc(x, y, r + 5, 0, TAU)
    ctx.strokeStyle = 'rgba(255,255,255,.92)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, r + 8.5, 0, TAU)
    ctx.strokeStyle = 'rgba(255,255,255,.25)'
    ctx.lineWidth = 1
    ctx.stroke()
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
    ctx.globalAlpha = later ? 0.35 : 1
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = later ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.55)'
    ctx.lineWidth = later ? 1.1 : 1.4
    if (later) ctx.setLineDash([2.5, 2.5])
    ctx.stroke()
    ctx.setLineDash([])
  }
  if (later) {
    ctx.beginPath()
    ctx.arc(x, y, r + 3, 0, TAU)
    ctx.strokeStyle = 'rgba(255,255,255,.35)'
    ctx.lineWidth = 0.8
    ctx.setLineDash([2, 3])
    ctx.stroke()
    ctx.setLineDash([])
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
  const { battery } = useTheme()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const sphereRef = useRef<HTMLCanvasElement | null>(null)
  const detailRef = useRef<HTMLCanvasElement | null>(null)
  const maskRef = useRef<HTMLCanvasElement | null>(null)
  const maskDataRef = useRef<Uint8Array | null>(null)
  const coastRef = useRef<HTMLCanvasElement | null>(null)
  const coastDataRef = useRef<Uint8Array | null>(null)
  const [size, setSize] = useState({ w: 360, h: 460 })
  const [mode, setMode] = useState<'globe' | 'flat'>(
    () => ((HOME.zoom >= FLAT_AT) ? 'flat' : 'globe'),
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

  const mineralColors = useMemo<Record<string, string>>(() => {
    if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') return { ...FALLBACK_MINERAL }
    const s = getComputedStyle(document.documentElement)
    const out: Record<string, string> = {}
    for (const c of mineralCategories) {
      out[c.id] = s.getPropertyValue(`--mn-${c.id}`).trim() || FALLBACK_MINERAL[c.id] || FALLBACK_ACCENT
    }
    return out
  }, [])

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

  /* 卫星底图：延后到首帧之后生成，避免打开页面时白屏 */
  const [texture, setTexture] = useState<EarthTexture | null>(null)
  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      const tex = buildEarthTexture(worldLand?.land ?? [])
      if (!cancelled) setTexture(tex)
    }, 40)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  /* 星空 */
  const starsRef = useRef<{ x: number; y: number; r: number; a: number }[]>([])
  const starKeyRef = useRef('')
  const ensureStars = useCallback((w: number, h: number) => {
    const key = `${w}x${h}`
    if (starKeyRef.current === key) return starsRef.current
    starKeyRef.current = key
    const rnd = mulberry32(20261202)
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
    const dpr = Math.min(qualityRef.current === 'draft' ? 1.4 : 2, window.devicePixelRatio || 1)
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

    const proj = (lon: number, lat: number): GlobePoint => {
      if (!isGlobe) {
        return { x: cx + wrapLon(lon - v.lon) * pxPerDeg, y: cy - (lat - v.lat) * pxPerDeg, visible: true, depth: 1 }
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

    /* ---------- 1. 背景 ---------- */
    if (isGlobe) {
      const bg = ctx.createRadialGradient(cx, cy - R * 0.15, Math.min(w, h) * 0.08, cx, cy, Math.max(w, h) * 0.72)
      bg.addColorStop(0, SPACE_1)
      bg.addColorStop(1, SPACE_2)
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      if (!battery) {
        for (const s of ensureStars(w, h)) {
          ctx.globalAlpha = s.a
          ctx.fillStyle = STAR
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r, 0, TAU)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }
      /* 大气层外辉光 */
      const atmo = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R + Math.max(14, R * 0.12))
      atmo.addColorStop(0, 'rgba(120, 190, 255, 0.52)')
      atmo.addColorStop(0.45, 'rgba(90, 160, 240, 0.14)')
      atmo.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.beginPath()
      ctx.arc(cx, cy, R + Math.max(14, R * 0.12), 0, TAU)
      ctx.fillStyle = atmo
      ctx.fill()
      /* 左上太阳方向的冷光晕 */
      const sun = ctx.createRadialGradient(cx - R * 0.55, cy - R * 0.62, 0, cx - R * 0.55, cy - R * 0.62, R * 1.1)
      sun.addColorStop(0, 'rgba(160, 210, 255, 0.08)')
      sun.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = sun
      ctx.fillRect(0, 0, w, h)
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, '#07131f')
      bg.addColorStop(1, '#040b13')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
    }

    /* ---------- 2. 地表 ---------- */
    if (texture) {
      if (!isGlobe) {
        /* 平面：等距圆柱纹理。只取可视范围内的源矩形，避免高倍缩放时把
         * 整幅纹理放大到几十万像素宽（浏览器会先分配再裁剪，代价极高）。 */
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        const lonLeft = v.lon - (w / 2) / pxPerDeg
        const lonRight = v.lon + (w / 2) / pxPerDeg
        const latBottom = Math.max(-90, v.lat - (h / 2) / pxPerDeg)
        const latTop = Math.min(90, v.lat + (h / 2) / pxPerDeg)
        for (const off of [-1, 0, 1]) {
          const worldL = -180 + off * 360
          const worldR = 180 + off * 360
          const x0 = Math.max(lonLeft, worldL)
          const x1 = Math.min(lonRight, worldR)
          if (x1 <= x0 || latTop <= latBottom) continue
          const sx = ((x0 - worldL) / 360) * texture.width
          const sw = ((x1 - x0) / 360) * texture.width
          const sy = ((90 - latTop) / 180) * texture.height
          const sh = ((latTop - latBottom) / 180) * texture.height
          const dx = cx + (x0 - v.lon) * pxPerDeg
          const dy = cy - (latTop - v.lat) * pxPerDeg
          ctx.drawImage(
            texture.canvas,
            sx, sy, Math.max(0.5, sw), Math.max(0.5, sh),
            dx, dy, (x1 - x0) * pxPerDeg, (latTop - latBottom) * pxPerDeg,
          )
        }
      } else {
        /* 球面：逐像素反投影采样纹理，叠加朗伯光照、海面高光与大气边缘 */
        const step = qualityRef.current === 'draft' ? 2 : 1
        const sw = Math.max(1, Math.ceil(w / step))
        const sh = Math.max(1, Math.ceil(h / step))
        let sc = sphereRef.current
        if (!sc) {
          sc = document.createElement('canvas')
          sphereRef.current = sc
        }
        if (sc.width !== sw || sc.height !== sh) {
          sc.width = sw
          sc.height = sh
        }
        const sctx = sc.getContext('2d')
        if (sctx) {
          const img = sctx.createImageData(sw, sh)
          const out = img.data
          const tex = texture.data
          const landMask = texture.land
          const TW = texture.width
          const TH = texture.height
          const p0 = rad(v.lat)
          const lon0 = rad(v.lon)
          const sinP0 = Math.sin(p0)
          const cosP0 = Math.cos(p0)
          const invR = 1 / R
          const yStart = Math.max(0, Math.floor((cy - R) / step))
          const yEnd = Math.min(sh, Math.ceil((cy + R) / step) + 1)
          const xStart = Math.max(0, Math.floor((cx - R) / step))
          const xEnd = Math.min(sw, Math.ceil((cx + R) / step) + 1)
          for (let py = yStart; py < yEnd; py++) {
            const dy = (py * step + step / 2 - cy) * invR
            if (Math.abs(dy) > 1) continue
            const dy2 = dy * dy
            for (let px = xStart; px < xEnd; px++) {
              const dx = (px * step + step / 2 - cx) * invR
              const rho2 = dx * dx + dy2
              if (rho2 > 1) continue
              const rho = Math.sqrt(rho2)
              const c = Math.asin(Math.min(1, rho))
              const cosC = Math.cos(c)
              const latR = Math.asin(clamp(sinP0 * cosC - cosP0 * dy, -1, 1))
              const lonR = lon0 + Math.atan2(dx, cosP0 * cosC + sinP0 * dy)
              let tx = Math.floor(((lonR * 180) / Math.PI + 180) / 360 * TW)
              tx = ((tx % TW) + TW) % TW
              let ty = Math.floor(((90 - (latR * 180) / Math.PI) / 180) * TH)
              if (ty < 0) ty = 0
              else if (ty >= TH) ty = TH - 1
              const ti = (ty * TW + tx) * 4
              const nz = Math.sqrt(Math.max(0, 1 - rho2))
              const light = 0.52 + 0.56 * Math.max(0, -0.42 * dx - 0.3 * dy + 0.86 * nz)
              const edge = rho > 0.952 ? Math.pow((rho - 0.952) / 0.048, 2) : 0
              const isLand = landMask[ty * TW + tx] === 1
              const spec = isLand
                ? 0
                : Math.pow(clamp(0.62 * nz - 0.34 * dx - 0.26 * dy, 0, 1), 26) * 46
              const oi = (py * sw + px) * 4
              out[oi] = clamp(tex[ti] * light + edge * 64 + spec * 0.18, 0, 255)
              out[oi + 1] = clamp(tex[ti + 1] * light + edge * 124 + spec * 0.58, 0, 255)
              out[oi + 2] = clamp(tex[ti + 2] * light + edge * 184 + spec, 0, 255)
              out[oi + 3] = 255
            }
          }
          sctx.putImageData(img, 0, 0)
          ctx.imageSmoothingEnabled = true
          ctx.drawImage(sc, 0, 0, sw, sh, 0, 0, sw * step, sh * step)
        }
      }
    }

    /* ---------- 2.5 高倍地形细节 ----------
     * 从约 4.5× 开始淡入，1:100 万附近完全接管。draft 模式下隔像素生成，
     * 交互结束后再补一张全分辨率。 */
    if (!isGlobe && texture && v.zoom >= 4.5) {
      const step = qualityRef.current === 'draft' ? 2 : 1
      const alpha = clamp((v.zoom - 4.5) / 8, 0, 1)
      if (alpha > 0.02) {
        /* 屏幕空间陆地掩膜：高倍时用矢量海岸线判定陆海，
         * 避免直接采样 13 公里/像素的底图掩膜造成方块状海岸。 */
        let viewMask: Uint8Array | null = null
        let viewCoast: Uint8Array | null = null
        if (!maskRef.current) maskRef.current = document.createElement('canvas')
        const mc = maskRef.current
        mc.width = w
        mc.height = h
        const mctx = mc.getContext('2d')
        if (mctx) {
          mctx.fillStyle = '#000'
          mctx.fillRect(0, 0, w, h)
          mctx.fillStyle = '#fff'
          for (const ring of worldLand?.land ?? []) {
            if (ring.length < 3) continue
            const un = unwrapRing(ring)
            const shift = Math.round((v.lon - un[0][0]) / 360) * 360
            mctx.beginPath()
            traceFlatRing(mctx, un, shift, v.lon, v.lat, pxPerDeg, cx, cy)
            mctx.fill()
          }
          mctx.fillStyle = '#000'
          for (const l of LAKES) {
            mctx.beginPath()
            mctx.ellipse(
              cx + (l.lon - v.lon) * pxPerDeg,
              cy - (l.lat - v.lat) * pxPerDeg,
              Math.max(1, l.rx * pxPerDeg),
              Math.max(1, l.ry * pxPerDeg),
              l.rot ?? 0,
              0,
              TAU,
            )
            mctx.fill()
          }
          const md = mctx.getImageData(0, 0, w, h).data
          let arr = maskDataRef.current
          if (!arr || arr.length !== w * h) {
            arr = new Uint8Array(w * h)
            maskDataRef.current = arr
          }
          for (let i = 0; i < arr.length; i++) arr[i] = md[i * 4] > 127 ? 1 : 0
          viewMask = arr

          /* 近岸浅水：把陆地掩膜模糊后作为浅水强度 */
          if (!coastRef.current) coastRef.current = document.createElement('canvas')
          const cc = coastRef.current
          cc.width = w
          cc.height = h
          const cctx = cc.getContext('2d')
          if (cctx) {
            cctx.clearRect(0, 0, w, h)
            cctx.filter = 'blur(16px)'
            cctx.drawImage(mc, 0, 0)
            cctx.filter = 'none'
            const cd = cctx.getImageData(0, 0, w, h).data
            let ca = coastDataRef.current
            if (!ca || ca.length !== w * h) {
              ca = new Uint8Array(w * h)
              coastDataRef.current = ca
            }
            for (let i = 0; i < ca.length; i++) ca[i] = cd[i * 4]
            viewCoast = ca
          }
        }

        if (!detailRef.current) detailRef.current = document.createElement('canvas')
        const detail = renderTerrainDetail(
          detailRef.current, texture, v.lon, v.lat, pxPerDeg, w, h, cx, cy, step, viewMask, viewCoast,
        )
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(detail, 0, 0, detail.width, detail.height, 0, 0, detail.width * step, detail.height * step)
        ctx.restore()
      }
    }

    /* ---------- 2.6 高倍海岸线：矢量叠加，避免纹理放大后发虚 ---------- */
    if (!isGlobe && texture) {
      ctx.save()
      ctx.lineJoin = 'round'
      ctx.strokeStyle = 'rgba(196, 228, 222, 0.30)'
      ctx.lineWidth = 1.1
      for (const ring of worldLand?.land ?? []) {
        if (ring.length < 3) continue
        const un = unwrapRing(ring)
        const shift = Math.round((v.lon - un[0][0]) / 360) * 360
        ctx.beginPath()
        traceFlatRing(ctx, un, shift, v.lon, v.lat, pxPerDeg, cx, cy)
        ctx.stroke()
      }
      ctx.restore()
    }

    /* ---------- 3. 经纬网 ---------- */
    const gridStep = isGlobe
      ? 30
      : v.zoom < 4
        ? 30
        : v.zoom < 10
          ? 10
          : v.zoom < 30
            ? 5
            : v.zoom < 120
              ? 1
              : v.zoom < 500
                ? 0.5
                : v.zoom < 1500
                  ? 0.2
                  : 0.1

    const strokeGeo = (pts: [number, number][], strong: boolean) => {
      ctx.strokeStyle = strong ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.085)'
      ctx.lineWidth = strong ? 0.8 : 0.55
      ctx.beginPath()
      let started = false
      for (const [lon, lat] of pts) {
        const p = proj(lon, lat)
        if (!p.visible) {
          started = false
          continue
        }
        if (!started) {
          ctx.moveTo(p.x, p.y)
          started = true
        } else {
          ctx.lineTo(p.x, p.y)
        }
      }
      ctx.stroke()
    }

    if (isGlobe) {
      for (let lon = -180; lon < 180; lon += 30) {
        const pts: [number, number][] = []
        for (let lat = -85; lat <= 85; lat += 3) pts.push([lon, lat])
        strokeGeo(pts, lon === 0)
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        const pts: [number, number][] = []
        for (let lon = -180; lon <= 180; lon += 3) pts.push([lon, lat])
        strokeGeo(pts, lat === 0)
      }
    } else {
      const lonSpan = w / pxPerDeg
      const latSpan = h / pxPerDeg
      const lonFrom = Math.ceil((v.lon - lonSpan / 2) / gridStep) * gridStep
      const lonTo = v.lon + lonSpan / 2
      const latFrom = Math.max(-85, Math.ceil((v.lat - latSpan / 2) / gridStep) * gridStep)
      const latTo = Math.min(85, v.lat + latSpan / 2)
      for (let lon = lonFrom; lon <= lonTo; lon += gridStep) {
        const x = cx + (lon - v.lon) * pxPerDeg
        ctx.strokeStyle = Math.abs(lon) < 1e-9 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.085)'
        ctx.lineWidth = 0.6
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, h)
        ctx.stroke()
        /* 经度标注：避开左上徽标与右上缩放按钮 */
        if (x > 150 && x < w - 70) {
          ctx.font = '400 10px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillStyle = 'rgba(255,255,255,.52)'
          ctx.strokeStyle = 'rgba(0,0,0,.55)'
          ctx.lineWidth = 2.5
          const txt = `${Math.abs(lon).toFixed(gridStep < 1 ? 1 : 0)}°${lon >= 0 ? 'E' : 'W'}`
          ctx.strokeText(txt, x, 12)
          ctx.fillText(txt, x, 12)
        }
      }
      for (let lat = latFrom; lat <= latTo; lat += gridStep) {
        const y = cy - (lat - v.lat) * pxPerDeg
        ctx.strokeStyle = Math.abs(lat) < 1e-9 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.085)'
        ctx.lineWidth = 0.6
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
        ctx.stroke()
        /* 纬度标注：避开左上徽标与左下比例尺 */
        if (y > 48 && y < h - 30) {
          ctx.font = '400 10px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillStyle = 'rgba(255,255,255,.52)'
          ctx.strokeStyle = 'rgba(0,0,0,.55)'
          ctx.lineWidth = 2.5
          const txt = `${Math.abs(lat).toFixed(gridStep < 1 ? 1 : 0)}°${lat >= 0 ? 'N' : 'S'}`
          ctx.strokeText(txt, 8, y)
          ctx.fillText(txt, 8, y)
        }
      }
    }

    /* ---------- 4. 球体立体化 ---------- */
    if (isGlobe) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, TAU)
      ctx.clip()
      const vig = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R)
      vig.addColorStop(0, 'rgba(0,0,0,0)')
      vig.addColorStop(0.8, 'rgba(0,0,0,0.1)')
      vig.addColorStop(1, 'rgba(0,0,0,0.52)')
      ctx.fillStyle = vig
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
      const sh = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.38, 0, cx - R * 0.34, cy - R * 0.38, R * 1.05)
      sh.addColorStop(0, 'rgba(255,255,255,.12)')
      sh.addColorStop(0.5, 'rgba(255,255,255,0)')
      ctx.fillStyle = sh
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2)
      ctx.restore()

      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, TAU)
      ctx.strokeStyle = RIM
      ctx.globalAlpha = 0.32
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.globalAlpha = 1
      ctx.lineWidth = 1.1
      ctx.stroke()
    }

    /* ---------- 4.5 全球地理标注 ---------- */
    if (isGlobe && v.zoom < 3.4) {
      const fade0 = clamp((3.4 - v.zoom) / 2.2, 0, 1)
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineJoin = 'round'
      for (const label of GEO_LABELS) {
        const p = proj(label.lon, label.lat)
        if (!p.visible || p.depth < 0.22) continue
        const fade = fade0 * clamp((p.depth - 0.22) / 0.45, 0, 1)
        if (fade <= 0.02) continue
        ctx.globalAlpha = fade * (label.sea ? 0.4 : 0.62)
        ctx.font = label.sea
          ? 'italic 500 12px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
          : '500 13px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
        ctx.strokeStyle = 'rgba(0,0,0,.62)'
        ctx.lineWidth = 3
        ctx.strokeText(label.name, p.x, p.y)
        ctx.fillStyle = label.sea ? '#a9dcf0' : '#f1efe7'
        ctx.fillText(label.name, p.x, p.y)
      }
      ctx.restore()
    }

    /* ---------- 5. 矿区范围 ---------- */
    const centerPxPerDeg = isGlobe ? R * (Math.PI / 180) : pxPerDeg
    for (const s of orderedSites) {
      if (s.tier > 2 && v.zoom < 8) continue
      const kmPerPx = 111.32 / centerPxPerDeg
      const rpx = s.radiusKm / Math.max(1e-6, kmPerPx)
      if (!Number.isFinite(rpx) || rpx < 7) continue
      const p = proj(s.lon, s.lat)
      if (!p.visible) continue
      const rr = Math.min(rpx, Math.max(w, h) * 0.9)
      ctx.globalAlpha = s.status === 'later' ? 0.03 : 0.05
      ctx.fillStyle = mineralColors[s.category] ?? FALLBACK_ACCENT
      ctx.beginPath()
      ctx.arc(p.x, p.y, rr, 0, TAU)
      ctx.fill()
      ctx.globalAlpha = s.status === 'later' ? 0.14 : 0.24
      ctx.strokeStyle = mineralColors[s.category] ?? FALLBACK_ACCENT
      ctx.lineWidth = 1
      ctx.setLineDash([4, 4])
      ctx.stroke()
      ctx.setLineDash([])
      ctx.globalAlpha = 1
    }

    /* ---------- 6. 矿点与标签 ---------- */
    const showTier = v.zoom < 1.6 ? 1 : v.zoom < 5 ? 2 : 3
    const labelMinZoom = (tier: number) => (tier === 1 ? 2.4 : tier === 2 ? 6 : 16)
    const placed: { x: number; y: number; w: number; h: number }[] = []
    ctx.font = '500 11px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'

    for (const s of orderedSites) {
      if (s.tier > showTier) continue
      const p = proj(s.lon, s.lat)
      if (!p.visible) continue
      if (isGlobe && p.depth < 0.18) continue
      if (p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) continue
      const shape = CATEGORY_SHAPE[s.category] ?? 'circle'
      const color = mineralColors[s.category] ?? FALLBACK_ACCENT
      const r = (s.tier === 1 ? 6.2 : s.tier === 2 ? 5 : 4) * (isGlobe ? 0.92 : 1)
      const selected = selectedId === s.id
      drawMarker(ctx, p.x, p.y, selected ? r + 1.5 : r, shape, color, s.status === 'later', selected)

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
      ctx.globalAlpha = s.status === 'later' ? 0.68 : 1
      ctx.strokeStyle = 'rgba(0,0,0,.78)'
      ctx.lineWidth = 3
      ctx.strokeText(text, lx, ly)
      ctx.fillStyle = selected ? '#ffffff' : s.status === 'later' ? 'rgba(230,230,230,.75)' : MAP_TEXT
      ctx.fillText(text, lx, ly)
      ctx.globalAlpha = 1
    }

    /* ---------- 6.5 平面视图暗角 ---------- */
    if (!isGlobe) {
      const vig = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.36, cx, cy, Math.max(w, h) * 0.72)
      vig.addColorStop(0, 'rgba(0,0,0,0)')
      vig.addColorStop(1, 'rgba(0,0,0,0.22)')
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, w, h)
    }

    /* ---------- 7. 比例尺 ---------- */
    const kmPerPx = isGlobe
      ? 111.32 / (R * (Math.PI / 180))
      : 111.32 * Math.cos(rad(clamp(v.lat, -80, 80))) / pxPerDeg
    const niceKm = niceDistance(kmPerPx * 92)
    const barPx = niceKm / Math.max(1e-9, kmPerPx)
    const bx = 14
    const by = h - 22
    ctx.save()
    ctx.globalAlpha = 0.84
    ctx.fillStyle = 'rgba(4, 10, 16, 0.68)'
    const panelW = Math.max(barPx + 22, 148)
    ctx.beginPath()
    ctx.roundRect(bx - 6, by - 32, panelW, 42, 8)
    ctx.fill()
    ctx.globalAlpha = 1
    /* 交替黑白段，像地图比例尺 */
    const segments = 4
    for (let i = 0; i < segments; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(245,244,238,.92)' : 'rgba(18,28,36,.95)'
      ctx.fillRect(bx + (barPx / segments) * i, by - 4, barPx / segments, 7)
    }
    ctx.strokeStyle = 'rgba(255,255,255,.72)'
    ctx.lineWidth = 1.1
    ctx.strokeRect(bx, by - 4, barPx, 7)
    ctx.font = '500 10px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillStyle = '#e8e9e6'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(`${Math.round(niceKm)} km`, bx, by - 9)
    ctx.fillStyle = 'rgba(232,233,230,.72)'
    ctx.font = '400 9px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(formatDenominator(3_780_000 * kmPerPx), bx + barPx + 9, by - 9)
    ctx.restore()

    /* ---------- 8. 指北针（平面） ---------- */
    if (!isGlobe) {
      const nx = w - 26
      const ny = 86
      ctx.save()
      ctx.globalAlpha = 0.62
      ctx.strokeStyle = 'rgba(255,255,255,.7)'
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
      ctx.fillStyle = 'rgba(255,255,255,.9)'
      ctx.fill()
      ctx.font = '600 9px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = 'rgba(255,255,255,.78)'
      ctx.fillText('N', nx, ny + 20)
      ctx.restore()
    }

    /* ---------- 9. 操作提示 ---------- */
    ctx.font = '400 11px system-ui, sans-serif'
    ctx.fillStyle = MAP_MUTED
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillText(isGlobe ? '拖动旋转 · 缩放' : '拖动平移 · 缩放 · 点击矿点', w - 10, h - 10)
    ctx.textAlign = 'center'
  }, [size, mineralColors, orderedSites, selectedId, texture, battery, ensureStars])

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
        return { x: cx + wrapLon(lon - v.lon) * pxPerDeg, y: cy - (lat - v.lat) * pxPerDeg, visible: true, depth: 1 }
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
      {!texture && (
        <div className="mn-loading">
          <span className="mn-spinner" aria-hidden="true" />
          <span>正在生成卫星底图…</span>
        </div>
      )}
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
      <div className="mn-hint tiny muted">底图为卫星风示意，不是真实卫星影像 · 矿点坐标为近似位置</div>
    </div>
  )
}

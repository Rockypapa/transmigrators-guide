import { TAU, clipChains, fillPath, prepareRing } from './globe-geometry'
import type { Chain, FillView, PreparedRing, Ring } from './globe-geometry'

/* ================= 共享绘制辅助 =================
 * 疆域图与矿藏图使用同一套球面/平面投影约定：
 * 球面按可见半球裁剪、沿球缘补弧闭合；平面用 ±360° 三绘处理跨反经线。
 * 几何决策都在 globe-geometry 里，这里只负责把结果落笔。
 */

export interface GlobePoint {
  x: number
  y: number
  /** 球面模式下是否位于可见半球 */
  visible: boolean
  /** 朝向观察者的程度（1=正对，0=球缘，<0=背面） */
  depth: number
}

export type Proj = (lon: number, lat: number, off?: number) => GlobePoint

/** 预处理缓存：环对象稳定（seed 里的数组），同一环只展开/切分一次 */
const prepCache = new WeakMap<Ring, PreparedRing>()
export function prep(ring: Ring): PreparedRing {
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
export function fillPrepared(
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
export function strokePrepared(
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
    /* 必须按可见半球裁剪：闭合环也有后半球的点，直接整圈描边会把它们
     * 镜像投影到正面，在海面上留下横跨大洋的假轮廓。 */
    const chains: Chain[] = clipChains(coast.pts, vis)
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
export function strokeChain(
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

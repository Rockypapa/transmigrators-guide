#!/usr/bin/env node
/**
 * 本地世界海岸线数据生成器
 * 输入：Natural Earth 陆地 TopoJSON（world-atlas@2）
 *   高精度（默认推荐）：curl -sL -o /tmp/land-50m.json https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-50m.json
 *   低精度（体积小）：curl -sL -o /tmp/land-110m.json https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json
 * 用法：EPSILON=0.08 node tools/build-world-land.mjs /tmp/land-50m.json
 * 输出：content/maps/world-land.json —— App 离线渲染地球仪/平面图用的陆地多边形（[经度,纬度] 环）
 * 简化：Douglas-Peucker，容差默认 0.22°（约 20km 级）；50m 源建议 0.08°
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const IN = process.argv[2] || '/tmp/land-50m.json'
const OUT = join(ROOT, 'content', 'maps', 'world-land.json')
const EPSILON = Number(process.env.EPSILON ?? 0.22)
/** 从输入文件名推断精度，写进 meta，避免数据与标注不一致 */
const RESOLUTION = /50m/.test(IN) ? '50m' : /110m/.test(IN) ? '110m' : 'custom'

/** TopoJSON 弧线解码：量化增量 → 绝对坐标 */
function decodeArcs(topo) {
  const { scale, translate } = topo.transform
  return topo.arcs.map((arc) => {
    let x = 0
    let y = 0
    return arc.map(([dx, dy]) => {
      x += dx
      y += dy
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]]
    })
  })
}

/** Douglas-Peucker 简化（经纬度平面近似，尺度小误差可接受） */
function simplify(points, eps) {
  if (points.length < 4) return points
  const keep = new Uint8Array(points.length)
  keep[0] = 1
  keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  const sq = (a, b) => {
    let dx = b[0] - a[0]
    let dy = b[1] - a[1]
    const d2 = dx * dx + dy * dy
    if (d2 === 0) return 0
    dx /= Math.sqrt(d2)
    dy /= Math.sqrt(d2)
    let max = 0
    for (let i = 1; i < points.length - 1; i++) {
      const t = (points[i][0] - a[0]) * dx + (points[i][1] - a[1]) * dy
      const px = a[0] + t * dx
      const py = a[1] + t * dy
      const d = Math.hypot(points[i][0] - px, points[i][1] - py)
      if (d > max) max = d
    }
    return max
  }
  // 上面是全量版 O(n^2)，这里改用标准递归分段实现
  const d2 = (p, a, b) => {
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const len = Math.hypot(dx, dy)
    if (len === 0) return Math.hypot(p[0] - a[0], p[1] - a[1])
    return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / len
  }
  const recurse = (i, j) => {
    if (j <= i + 1) return
    let maxD = -1
    let maxI = i
    for (let k = i + 1; k < j; k++) {
      const d = d2(points[k], points[i], points[j])
      if (d > maxD) { maxD = d; maxI = k }
    }
    if (maxD > eps) {
      keep[maxI] = 1
      recurse(i, maxI)
      recurse(maxI, j)
    }
  }
  recurse(0, points.length - 1)
  const out = []
  for (let i = 0; i < points.length; i++) if (keep[i]) out.push(points[i])
  // 闭合环首尾重复点去重
  const n = out.length
  if (n > 1 && Math.abs(out[0][0] - out[n - 1][0]) < 1e-9 && Math.abs(out[0][1] - out[n - 1][1]) < 1e-9) out.pop()
  return out
}

const topo = JSON.parse(readFileSync(IN, 'utf-8'))
const arcs = decodeArcs(topo)

function ringFromArcIdx(idx) {
  // 负索引表示反向使用弧线（TopoJSON 规范：~i 即反向第 i 条）
  const pts = []
  for (const raw of idx) {
    const reversed = raw < 0
    const arc = arcs[reversed ? ~raw : raw]
    const use = reversed ? [...arc].reverse() : arc
    // 跳过首点（与上一段末点重合）
    for (let i = pts.length === 0 ? 0 : 1; i < use.length; i++) pts.push(use[i])
  }
  return pts
}

const rings = []
for (const geom of topo.objects.land.geometries) {
  const polys = geom.type === 'Polygon' ? [geom.arcs] : geom.arcs
  for (const poly of polys) for (const ringIdx of poly) {
    const raw = ringFromArcIdx(ringIdx)
    if (raw.length < 4) continue
    const simplified = simplify(raw, EPSILON)
    if (simplified.length >= 4) {
      rings.push(simplified.map(([lon, lat]) => [
        Math.round(lon * 100) / 100,
        Math.round(lat * 100) / 100,
      ]))
    }
  }
}

const out = {
  meta: {
    name: '世界陆地海岸线（简化）',
    source: `Natural Earth ${RESOLUTION} land (world-atlas@2)`
    license: 'Public Domain',
    note: '仅供历史疆域示意定位，非航海精度；坐标系 WGS84 经纬度',
    ringCount: rings.length,
    pointCount: rings.reduce((a, r) => a + r.length, 0),
  },
  land: rings,
}

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, JSON.stringify(out))
const kb = (JSON.stringify(out).length / 1024).toFixed(1)
console.log(`[world-land] OK rings=${rings.length} points=${out.meta.pointCount} → ${OUT} (${kb} KB)`)

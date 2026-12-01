/**
 * 球面多边形几何工具
 *
 * 为什么单独成文件：地球仪填充的正确性依赖一整套坐标约定（展开 → 切分 → 半球裁剪 →
 * 球缘闭合），散落在绘制代码里极易改错。这里集中实现，并保持纯函数（无 DOM 依赖），
 * 便于用数值用例回归。
 *
 * 三个关键约定：
 * 1. **展开（unwrap）**：所有环在预处理阶段把相邻经度差压到 ±180 以内，得到连续坐标。
 *    正射投影本身用 wrapLon 取值，所以展开后的坐标可以安全参与插值与包含判定。
 * 2. **切分（split）**：跨反经线的环（欧亚大陆、南极洲等）在经纬度平面内会被当成
 *    「横跨整幅世界」的带状多边形，方向与包含关系都失去意义。预处理时按 ±180 切成
 *    若干子环，每个子环再用经线段闭合，从而都是普通多边形。
 * 3. **球缘闭合（arc）**：可见链的端点都在球缘上；链尾到下一链首要沿球缘补弧。
 *    方向不能拍脑袋定，而要用「该弧上球缘是否落在多边形内」来判定（取样 + 反投影）。
 */

export type Ring = [number, number][]

export const TAU = Math.PI * 2
export const rad = (d: number) => (d * Math.PI) / 180
export const deg = (r: number) => (r * 180) / Math.PI

export function wrapLon(d: number): number {
  let x = d
  while (x > 180) x -= 360
  while (x < -180) x += 360
  return x
}

/** 把环的经度展开为连续序列（相邻差 ≤180°） */
export function unwrapRing(ring: Ring): Ring {
  if (ring.length === 0) return []
  const out: Ring = [[ring[0][0], ring[0][1]]]
  for (let i = 1; i < ring.length; i++) {
    let lon = ring[i][0]
    const prev = out[i - 1][0]
    while (lon - prev > 180) lon -= 360
    while (lon - prev < -180) lon += 360
    out.push([lon, ring[i][1]])
  }
  return out
}

/** 有向面积（经纬度平面，y 朝上；正 = 逆时针） */
function signedArea(ring: Ring): number {
  let a = 0
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]
    const q = ring[(i + 1) % ring.length]
    a += p[0] * q[1] - q[0] * p[1]
  }
  return a / 2
}

/** 统一为逆时针（正面积），保证球缘弧方向判据的参考系一致 */
function toCCW(ring: Ring): Ring {
  return signedArea(ring) < 0 ? [...ring].reverse() : ring
}

export interface Box {
  minLon: number
  maxLon: number
  minLat: number
  maxLat: number
  midLon: number
}

export interface PreparedRing {
  /** 平面模式用：展开后的整环（不做切分，跨线由 ±360° 三绘处理） */
  flat: Ring
  /** 可直接填充的环（已切分、已定向） */
  fills: Ring[]
  /** 描边折线；closed=false 表示这段是切分产物，不能闭合成经线段 */
  coasts: { pts: Ring; closed: boolean }[]
  boxes: Box[]
  /** 球心方向 + 角半径：整环落在背面时可整块跳过 */
  vx: number
  vy: number
  vz: number
  sinR: number
  /** 是否跨反经线而被切分（诊断用） */
  wrapped: boolean
}

function boxOf(ring: Ring): Box {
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
  return { minLon, maxLon, minLat, maxLat, midLon: (minLon + maxLon) / 2 }
}

/** 射线法（不做经度平移，调用方负责把点移到环的经度区间） */
export function pointInPolygon(lon: number, lat: number, ring: Ring): boolean {
  let c = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

/** 带包围盒预筛的包含判定（经度先平移到环附近） */
export function ringContains(lon: number, lat: number, ring: Ring, box?: Box): boolean {
  const b = box ?? boxOf(ring)
  const L = lon + Math.round((b.midLon - lon) / 360) * 360
  if (L < b.minLon || L > b.maxLon || lat < b.minLat || lat > b.maxLat) return false
  return pointInPolygon(L, lat, ring)
}

/**
 * 预处理：展开 → （必要时）按 ±180 切分 → 定向 → 计算包围盒与背面粗判参数。
 * 结果缓存由调用方负责（同一对象只需算一次）。
 */
export function prepareRing(raw: Ring): PreparedRing {
  const seq0 = unwrapRing(raw)
  /* 去掉与首点重合的末点（Natural Earth 数据常见） */
  let seq = seq0
  const n0 = seq.length
  if (n0 > 1) {
    const a = seq[0]
    const b = seq[n0 - 1]
    if (Math.abs(a[1] - b[1]) < 1e-9 && Math.abs(wrapLon(a[0] - b[0])) < 1e-9) seq = seq.slice(0, -1)
  }
  const n = seq.length

  /* 球心方向与角半径（用未切分的环，最省事也够用） */
  let sx = 0
  let sy = 0
  let sz = 0
  for (const [lon, lat] of seq) {
    const p = rad(lat)
    const l = rad(lon)
    sx += Math.cos(p) * Math.cos(l)
    sy += Math.cos(p) * Math.sin(l)
    sz += Math.sin(p)
  }
  const norm = Math.hypot(sx, sy, sz) || 1
  const vx = sx / norm
  const vy = sy / norm
  const vz = sz / norm
  let maxAng = 0
  for (const [lon, lat] of seq) {
    const p = rad(lat)
    const l = rad(lon)
    const d = vx * Math.cos(p) * Math.cos(l) + vy * Math.cos(p) * Math.sin(l) + vz * Math.sin(p)
    const a = Math.acos(Math.min(1, Math.max(-1, d)))
    if (a > maxAng) maxAng = a
  }
  const sinR = Math.sin(Math.min(Math.PI, maxAng))

  /* 连续坐标下补一个闭合点，使整圈连续 */
  const last = seq[n - 1]
  const closeLon = last[0] + wrapLon(seq[0][0] - last[0])
  const loop: Ring = [...seq, [closeLon, seq[0][1]]]

  let min = Infinity
  let max = -Infinity
  for (const [lon] of loop) {
    if (lon < min) min = lon
    if (lon > max) max = lon
  }
  const shift = -Math.round((min + max) / 2 / 360) * 360
  const L: Ring = loop.map(([lon, lat]) => [lon + shift, lat])
  min += shift
  max += shift

  /* 未跨经线：单环 */
  if (min >= -180 - 1e-9 && max <= 180 + 1e-9) {
    const ring = toCCW(L.slice(0, -1))
    return {
      flat: ring,
      fills: [ring],
      coasts: [{ pts: ring, closed: true }],
      boxes: [boxOf(ring)],
      vx,
      vy,
      vz,
      sinR,
      wrapped: false,
    }
  }

  /* 在 ±180 处切断 */
  const pieces: Ring[] = []
  let cur: Ring = []
  for (let i = 0; i < L.length - 1; i++) {
    const a = L[i]
    const b = L[i + 1]
    cur.push(a)
    const lo = Math.min(a[0], b[0])
    const hi = Math.max(a[0], b[0])
    const mStart = Math.ceil((lo + 180) / 360)
    const mEnd = Math.floor((hi + 180) / 360)
    for (let m = mStart; m <= mEnd; m++) {
      const bound = -180 + 360 * m
      if (bound <= lo + 1e-12 || bound >= hi - 1e-12) continue
      const t = (bound - a[0]) / (b[0] - a[0])
      const lat = a[1] + (b[1] - a[1]) * t
      cur.push([bound, lat])
      pieces.push(cur)
      cur = [[bound, lat]]
    }
  }
  if (cur.length > 1) pieces.push(cur)
  /* 首段不从边界开始 → 与末段本是一段 */
  if (pieces.length > 1 && Math.abs(Math.abs(pieces[0][0][0]) - 180) > 1e-6) {
    const first = pieces[0]
    const lastP = pieces[pieces.length - 1]
    pieces[0] = [...lastP, ...first]
    pieces.pop()
  }

  const fills: Ring[] = []
  for (const pc of pieces) {
    if (pc.length < 3) continue
    /* 平移到以 +180 为切边，末端补齐经线段 */
    const dLon = pc[0][0] > 0 ? 180 - pc[0][0] : -180 - pc[0][0]
    const shifted: Ring = pc.map(([lon, lat]) => [lon + dLon, lat])
    const s = shifted[0]
    const e = shifted[shifted.length - 1]
    shifted[shifted.length - 1] = [180, e[1]]
    const steps = Math.max(1, Math.ceil(Math.abs(s[1] - e[1]) / 2))
    for (let i = 1; i < steps; i++) shifted.push([180, e[1] + ((s[1] - e[1]) * i) / steps])
    fills.push(toCCW(shifted))
  }
  const coasts = pieces
    .filter((p) => p.length > 1)
    .map((pts) => ({ pts, closed: false }))
  return {
    flat: seq,
    fills,
    coasts,
    boxes: fills.map(boxOf),
    vx,
    vy,
    vz,
    sinR,
    wrapped: true,
  }
}

/** 可见半球判定 */
export function makeVisibility(lon0: number, lat0: number): (lon: number, lat: number) => boolean {
  const p0 = rad(lat0)
  return (lon: number, lat: number) => {
    const p = rad(lat)
    const dl = rad(wrapLon(lon - lon0))
    return Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(dl) > 0
  }
}

export interface Chain {
  pts: Ring
  /** 被地平线截断（端点都在球缘），false = 完整闭合环 */
  open: boolean
}

/** 环与地平线交点：经纬度线性插值 + 二分 */
function horizonCross(a: Ring[number], b: Ring[number], vis: (lon: number, lat: number) => boolean): Ring[number] {
  let lo = 0
  let hi = 1
  const va = vis(a[0], a[1])
  for (let i = 0; i < 22; i++) {
    const m = (lo + hi) / 2
    if (vis(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m) === va) lo = m
    else hi = m
  }
  const m = (lo + hi) / 2
  return [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]
}

/**
 * 半球裁剪：从「隐藏→可见」的那条边开始遍历，保证每条链都**起于球缘、止于球缘**。
 * （旧实现从环首点起算，首链可能从环内顶点开始，闭合时用直线弦横跨球面 → 三角/方块状错误填充。）
 *
 * 同时记录每条链之后的**隐藏尾巴**（球缘以下的顶点）。球缘补弧的方向必须由这条尾巴定：
 * 尾巴是环在背面的实际走向，它在屏幕上的角度就是边界离开球缘时的切线方向。
 */
export function clipRing(
  ring: Ring,
  vis: (lon: number, lat: number) => boolean,
): { chains: Chain[]; tails: Ring[] } {
  const n = ring.length
  if (n < 3) return { chains: [], tails: [] }
  let start = -1
  let anyVisible = false
  let anyHidden = false
  for (let i = 0; i < n; i++) {
    const v = vis(ring[i][0], ring[i][1])
    if (v) anyVisible = true
    else anyHidden = true
    if (!v && vis(ring[(i + 1) % n][0], ring[(i + 1) % n][1])) start = i
  }
  if (!anyHidden) return { chains: [{ pts: ring, open: false }], tails: [[]] }
  if (!anyVisible) return { chains: [], tails: [] }
  if (start < 0) start = 0

  const chains: Chain[] = []
  const tails: Ring[] = []
  let cur: Ring = []
  let tail: Ring = []
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n
    const a = ring[i]
    const b = ring[(i + 1) % n]
    const va = vis(a[0], a[1])
    const vb = vis(b[0], b[1])
    if (!va && vb) {
      cur = [horizonCross(a, b, vis)]
      continue
    }
    if (va) cur.push(a)
    else tail.push(a)
    if (va && !vb) {
      cur.push(horizonCross(a, b, vis))
      chains.push({ pts: cur, open: true })
      tails.push(tail)
      cur = []
      tail = []
    }
  }
  /* 末链的尾巴在下一轮的起点之前：把它接到首链前面 */
  if (chains.length > 0 && tail.length > 0) {
    tails[0] = [...tail, ...tails[0]]
  }
  return { chains, tails }
}

/** 只要可见链（描边用） */
export function clipChains(ring: Ring, vis: (lon: number, lat: number) => boolean): Chain[] {
  return clipRing(ring, vis).chains
}

/** 球面模式下填充一条已预处理子环所需的一切外部量 */
export interface FillView {
  cx: number
  cy: number
  R: number
  lon0: number
  lat0: number
  project: (lon: number, lat: number) => [number, number]
  vis: (lon: number, lat: number) => boolean
}

export interface FillPath {
  /** 整条可见半球被这个环包含：直接填满圆盘 */
  disc: boolean
  /** 依次 moveTo/lineTo 的屏幕坐标（闭合由 fill 自动完成） */
  pts: number[]
}

/** 反投影：屏幕像素 → 经纬度（圆外返回 null）。屏幕 y 朝下，公式已按此取符号 */
export function unprojectPoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  R: number,
  lon0: number,
  lat0: number,
): [number, number] | null {
  const dx = (px - cx) / R
  const dy = (py - cy) / R
  const rho = Math.hypot(dx, dy)
  if (rho > 1) return null
  const c = Math.asin(Math.min(1, rho))
  const p0 = rad(lat0)
  /* dx/dy 已是归一化量：sin c = rho，故 sin c/rho 恒为 1，不能再除一次 R */
  const lat = deg(Math.asin(Math.max(-1, Math.min(1, Math.sin(p0) * Math.cos(c) - Math.cos(p0) * dy))))
  const lon = wrapLon(lon0 + deg(Math.atan2(dx, Math.cos(p0) * Math.cos(c) + Math.sin(p0) * dy)))
  return [lon, lat]
}

/** 沿球缘从 a0 扫到 a1 的采样点（方向由 d 的正负给出） */
function arcPoints(a0: number, d: number, cx: number, cy: number, R: number): number[] {
  const steps = Math.max(4, Math.ceil(Math.abs(d) / 0.04))
  const rr = R * 1.002
  const out: number[] = []
  for (let i = 1; i <= steps; i++) {
    const a = a0 + (d * i) / steps
    out.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  return out
}

/**
 * 球缘补弧该往哪边走。
 *
 * 判据（按可靠性排序）：
 * 1. **闭合路径的缠绕方向**：环已统一为经纬度平面内的逆时针，投影到屏幕（y 朝下）后
 *    正确的那条闭合路径鞋带面积为负。两个候选方向只有一个能为负 → 直接定案。
 *    这一步是全局判据，不受"球缘只是擦过多边形"的局部噪声影响。
 * 2. 全局判据失效（两个候选同号，通常出现在退化细条上）时，看**隐藏尾巴**：
 *    环离开球缘后继续往哪边转，弧就往哪边扫。
 * 3. 都不行 → 取短弧。
 */
/** 归一化到 (-π, π] */
function wrapPi(a: number): number {
  let x = a % TAU
  if (x > Math.PI) x -= TAU
  if (x <= -Math.PI) x += TAU
  return x
}

/**
 * 隐藏段在球缘上"对应"的扫过量：环离开球缘后走到背面，再从另一侧回来，
 * 这段隐藏路径在屏幕上的方向角累积变化，就是它替换掉的那段球缘弧。
 *
 * 为什么不用别的判据：两端点在球缘上几乎重合时（北美洲顶部那种小缺口），
 * 切向/覆盖率/绕向都会把"走整圈"当成合理答案，结果把半球填掉；
 * 而隐藏点本身的累积扫过量为 0，天然给出短弧。南美洲在非洲视角下要大绕一圈，
 * 累积扫过量也自然接近 2π。
 */
function hiddenSweep(a0: number, a1: number, tail: Ring, view: FillView): number | null {
  let prev = a0
  let sum = 0
  let seen = false
  for (const [lon, lat] of tail) {
    const [x, y] = view.project(lon, lat)
    const r = Math.hypot(x - view.cx, y - view.cy) / view.R
    /* 贴边点的角度≈a0，噪声大，跳过；接近对跖点（屏幕圆心）时方向无意义，放弃判据 */
    if (r > 0.9995) continue
    if (r < 0.12) return null
    const a = Math.atan2(y - view.cy, x - view.cx)
    sum += wrapPi(a - prev)
    prev = a
    seen = true
  }
  if (!seen) return null
  sum += wrapPi(a1 - prev)
  return sum
}

/** 球缘上屏幕角 a 对应的经纬度（精确地平圈，避免用略靠内的点近似） */
function horizonLonLat(a: number, view: FillView): [number, number] {
  const p0 = rad(view.lat0)
  const sinP0 = Math.sin(p0)
  const cosP0 = Math.cos(p0)
  const lat = deg(Math.asin(Math.max(-1, Math.min(1, -cosP0 * Math.sin(a)))))
  const lon = wrapLon(view.lon0 + deg(Math.atan2(Math.cos(a), sinP0 * Math.sin(a))))
  return [lon, lat]
}

/**
 * 球缘补弧是否整体落在环内。
 *
 * 可见区域 = 圆盘 ∩ 多边形，其圆盘边界段必然位于多边形内部；
 * 因此两条候选弧中只有一条会整体落在环内。这个判据是全局的，
 * 不依赖隐藏尾巴的投影方向——欧亚大陆在太平洋视角下恰好会让
 * hiddenSweep 失效（尾巴接近对跖点），旧代码会把整片太平洋填成陆地。
 *
 * 两者相切时两条弧都可能只部分在环内，此时返回 false，
 * 由 hiddenSweep 与短弧作为兜底。
 */
function arcInside(ring: Ring, box: Box, view: FillView, a0: number, d: number): boolean {
  const N = 6
  for (let k = 1; k <= N; k++) {
    const a = a0 + (d * k) / (N + 1)
    const [lon, lat] = horizonLonLat(a, view)
    if (!ringContains(lon, lat, ring, box)) return false
  }
  return true
}

/**
 * 构造一个已预处理子环在球面模式下的填充路径。
 *
 * 可见区域 = 环 ∩ 圆盘：边界 = 环的可见段 + 圆盘的球缘段。
 * 球缘段的方向**逐弧不同**（同一个环上可以有的向东、有的向西），
 * 必须由该弧替换掉的那段隐藏路径决定，见 hiddenSweep。
 */
export function fillPath(ring: Ring, box: Box, view: FillView): FillPath {
  const { chains, tails } = clipRing(ring, view.vis)
  const keep: boolean[] = chains.map((c) => c.pts.length >= 2)
  const use = chains.filter((c) => c.pts.length >= 2)
  const useTails = tails.filter((_, i) => keep[i])

  if (use.length === 0) {
    const center = unprojectPoint(view.cx, view.cy, view.cx, view.cy, view.R, view.lon0, view.lat0)
    const disc = !!center && ringContains(center[0], center[1], ring, box)
    return { disc, pts: [] }
  }

  const chainPts = use.map((c) => {
    const out: number[] = []
    for (const [lon, lat] of c.pts) {
      const [x, y] = view.project(lon, lat)
      out.push(x, y)
    }
    return out
  })

  if (use.length === 1 && !use[0].open) return { disc: false, pts: chainPts[0] }

  const pts: number[] = []
  for (let i = 0; i < chainPts.length; i++) {
    pts.push(...chainPts[i])
    const j = (i + 1) % chainPts.length
    const a0 = Math.atan2(chainPts[i][chainPts[i].length - 1] - view.cy, chainPts[i][chainPts[i].length - 2] - view.cx)
    const a1 = Math.atan2(chainPts[j][1] - view.cy, chainPts[j][0] - view.cx)
    const dPos = ((a1 - a0) % TAU + TAU) % TAU
    const dNeg = dPos - TAU
    /* 优先用「补弧整体在环内」判定方向；相切时退回隐藏尾巴/短弧 */
    const posInside = arcInside(ring, box, view, a0, dPos)
    const negInside = arcInside(ring, box, view, a0, dNeg)
    let d: number
    if (posInside !== negInside) {
      d = posInside ? dPos : dNeg
    } else {
      const sweep = hiddenSweep(a0, a1, useTails[i] ?? [], view)
      d = sweep === null ? (Math.abs(dPos) <= Math.abs(dNeg) ? dPos : dNeg) : sweep >= 0 ? dPos : dNeg
    }
    pts.push(...arcPoints(a0, d, view.cx, view.cy, view.R))
  }
  return { disc: false, pts }
}




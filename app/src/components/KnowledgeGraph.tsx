import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { getGoldenFinger, kEdges, kNeighbors, kNodes, knowledge } from '../data/access'
import type { KEdge, KNode } from '../data/access'
import { IconSearch } from './Layout'

/* ================= 力导向布局（自研，零依赖） ================= */

const VIEW_W = 960
/* 81 个节点在 4:3 画布里太挤：改接近正方形，手机竖屏换算下来多出三分之一面积 */
const VIEW_H = 880
/* 初始圆环半径 = 110 + 序号×85；成品节点有 18 个，放最内圈会挤成一坨，
 * 所以让 product 排到最后（最外圈），再由弹簧力把它拉向自己的前置知识 */
const CAT_ORDER = ['energy', 'tool', 'material', 'process', 'bio', 'product']

interface SimNode {
  id: string
  x: number
  y: number
  node: KNode
  deg: number
}

function simulate(nodes: KNode[], edges: KEdge[]): SimNode[] {
  const deg = new Map<string, number>()
  for (const e of edges) {
    deg.set(e.from, (deg.get(e.from) ?? 0) + 1)
    deg.set(e.to, (deg.get(e.to) ?? 0) + 1)
  }
  /* 初始位形：按分类分簇的圆环 */
  const groups = new Map<string, number>()
  CAT_ORDER.forEach((c, i) => groups.set(c, i))
  const byCat = new Map<string, KNode[]>()
  for (const n of nodes) {
    const arr = byCat.get(n.cat) ?? []
    arr.push(n)
    byCat.set(n.cat, arr)
  }
  const sims: SimNode[] = []
  let gi = 0
  for (const [cat, arr] of byCat) {
    const gIdx = groups.get(cat) ?? gi
    gi++
    arr.forEach((n, i) => {
      const a = (i / Math.max(1, arr.length)) * Math.PI * 2 + gIdx * 0.7
      const r = 110 + gIdx * 85
      sims.push({
        id: n.id,
        x: VIEW_W / 2 + Math.cos(a) * r,
        y: VIEW_H / 2 + Math.sin(a) * r * 0.72,
        node: n,
        deg: deg.get(n.id) ?? 0,
      })
    })
  }
  const idx = new Map(sims.map((s, i) => [s.id, i]))
  const vx = sims.map(() => 0)
  const vy = sims.map(() => 0)

  const TICKS = 420
  for (let t = 0; t < TICKS; t++) {
    const cooling = 1 - t / TICKS
    /* 斥力 */
    for (let i = 0; i < sims.length; i++) {
      for (let j = i + 1; j < sims.length; j++) {
        const dx = sims[i].x - sims[j].x
        const dy = sims[i].y - sims[j].y
        const d2 = dx * dx + dy * dy + 0.01
        const d = Math.sqrt(d2)
        const f = Math.min(6, 13000 / d2) * cooling
        const fx = (dx / d) * f
        const fy = (dy / d) * f
        vx[i] += fx
        vy[i] += fy
        vx[j] -= fx
        vy[j] -= fy
      }
    }
    /* 弹簧（边） */
    for (const e of edges) {
      const i = idx.get(e.from)
      const j = idx.get(e.to)
      if (i === undefined || j === undefined) continue
      const dx = sims[j].x - sims[i].x
      const dy = sims[j].y - sims[i].y
      const d = Math.max(1, Math.hypot(dx, dy))
      const f = (d - 92) * 0.035
      const fx = (dx / d) * f
      const fy = (dy / d) * f
      vx[i] += fx
      vy[i] += fy
      vx[j] -= fx
      vy[j] -= fy
    }
    /* 向心力 + 积分 + 阻尼 */
    for (let i = 0; i < sims.length; i++) {
      vx[i] += (VIEW_W / 2 - sims[i].x) * 0.006
      vy[i] += (VIEW_H / 2 - sims[i].y) * 0.006
      vx[i] *= 0.82
      vy[i] *= 0.82
      const sp = Math.hypot(vx[i], vy[i])
      if (sp > 9) { vx[i] = (vx[i] / sp) * 9; vy[i] = (vy[i] / sp) * 9 }
      sims[i].x += vx[i]
      sims[i].y += vy[i]
    }
  }
  /* 归一化到视图内（留边距） */
  const pad = 56
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const s of sims) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x)
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y)
  }
  const k = Math.min((VIEW_W - pad * 2) / Math.max(1, maxX - minX), (VIEW_H - pad * 2) / Math.max(1, maxY - minY))
  for (const s of sims) {
    s.x = pad + (s.x - minX) * k
    s.y = pad + (s.y - minY) * k
  }
  return sims
}

/* ================= 组件 ================= */

const EDGE_STYLE: Record<string, { color: string; dash?: string; arrow: boolean }> = {
  prereq: { color: 'var(--accent)', arrow: true },
  tool: { color: 'var(--text-3)', arrow: true },
  alt: { color: 'var(--teal)', dash: '6 4', arrow: false },
  product: { color: 'var(--kg-edge)', arrow: true },
}

export function KnowledgeGraph({
  focusId,
  onFocusConsumed,
  onOpenGolden,
}: {
  /** 外部（科技条目详情页）请求聚焦的节点 */
  focusId?: string | null
  onFocusConsumed?: () => void
  /** 打开科技条目（product 节点） */
  onOpenGolden?: (id: string) => void
}) {
  const sims = useMemo(() => simulate(kNodes, kEdges), [])
  const byId = useMemo(() => new Map(sims.map((s) => [s.id, s])), [sims])

  const [selected, setSelected] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [hiddenCats, setHiddenCats] = useState<Set<string>>(new Set())
  const [view, setView] = useState({ tx: 0, ty: 0, scale: 1 })
  const svgRef = useRef<SVGSVGElement>(null)
  const panRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null)

  /* 外部聚焦：focusId 形如 "nodeId#nonce"，nonce 保证重复聚焦同节点也生效 */
  useEffect(() => {
    if (!focusId) return
    const id = focusId.split('#')[0]
    if (id && byId.has(id)) setSelected(id)
    onFocusConsumed?.()
  }, [focusId, byId, onFocusConsumed])

  const q = query.trim().toLowerCase()
  const visible = useMemo(() => {
    const set = new Set<string>()
    for (const s of sims) {
      if (hiddenCats.has(s.node.cat)) continue
      set.add(s.id)
    }
    return set
  }, [sims, hiddenCats])

  const matchSet = useMemo(() => {
    if (!q) return null
    const set = new Set<string>()
    for (const s of sims) {
      if (s.node.name.toLowerCase().includes(q) || s.node.summary.toLowerCase().includes(q)) set.add(s.id)
    }
    return set
  }, [q, sims])

  /* 邻居高亮集合 */
  const highlight = useMemo(() => {
    if (!selected) return null
    const set = new Set<string>([selected])
    for (const e of kEdges) {
      if (e.from === selected) set.add(e.to)
      if (e.to === selected) set.add(e.from)
    }
    return set
  }, [selected])

  /* 滚轮缩放（锚定光标） */
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const mx = ((e.clientX - rect.left) / rect.width) * VIEW_W
      const my = ((e.clientY - rect.top) / rect.height) * VIEW_H
      setView((v) => {
        const scale = Math.min(3, Math.max(0.45, v.scale * Math.exp(-e.deltaY * 0.0012)))
        const wx = (mx - v.tx) / v.scale
        const wy = (my - v.ty) / v.scale
        return { scale, tx: mx - wx * scale, ty: my - wy * scale }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  /* 拖拽平移 */
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('.kg-node')) return
    panRef.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty }
    ;(e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = panRef.current
    if (!p) return
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return
    const kx = VIEW_W / rect.width
    const ky = VIEW_H / rect.height
    setView((v) => ({ ...v, tx: p.tx + (e.clientX - p.x) * kx, ty: p.ty + (e.clientY - p.y) * ky }))
  }
  const endPan = () => { panRef.current = null }

  const catName = useCallback((id: string) => knowledge?.categories.find((c) => c.id === id)?.name ?? id, [])

  const sel = selected ? byId.get(selected) : null
  const selNeighbors = selected ? kNeighbors(selected) : []

  /* 81 个节点全标名字会互相压字：默认只标成品（菱形）、选中及其邻居、搜索命中，
   * 放大到 1.35 倍后全部显示；其余节点靠 hover title 与点击详情兜底。 */
  const labelAll = view.scale > 1.35
  const hasLabel = (s: SimNode) =>
    labelAll ||
    s.node.cat === 'product' ||
    s.id === selected ||
    (highlight?.has(s.id) ?? false) ||
    (matchSet?.has(s.id) ?? false)

  if (kNodes.length === 0) {
    return <div className="empty"><span>知识图谱数据缺失，请先运行内容管线</span></div>
  }

  return (
    <div className="kg-layout">
      <div className="kg-main card">
        <div className="kg-toolbar">
          <div className="filter-input">
            <IconSearch />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="检索知识节点：名称 / 简介"
              aria-label="检索知识节点"
            />
          </div>
          <button className="btn btn-ghost" onClick={() => { setView({ tx: 0, ty: 0, scale: 1 }); setSelected(null) }}>
            重置视图
          </button>
        </div>
        <div className="filter-chips kg-cats" role="group" aria-label="分类筛选">
          {(knowledge?.categories ?? []).map((c) => {
            const off = hiddenCats.has(c.id)
            return (
              <button
                key={c.id}
                className={`chip chip-btn${off ? '' : ' chip-accent'}`}
                aria-pressed={!off}
                onClick={() =>
                  setHiddenCats((cur) => {
                    const next = new Set(cur)
                    if (next.has(c.id)) next.delete(c.id)
                    else next.add(c.id)
                    return next
                  })
                }
              >
                <span className="legend-swatch" style={{ background: `var(--kg-${c.id})` }} />
                {c.name}
              </button>
            )
          })}
        </div>

        <svg
          ref={svgRef}
          className="kg-svg"
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          role="img"
          aria-label={`科技条目前置知识图谱：${kNodes.length} 个节点，${kEdges.length} 条关系。点击节点查看详情`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPan}
          onPointerCancel={endPan}
        >
          <defs>
            <marker id="kg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--text-3)" />
            </marker>
            <marker id="kg-arrow-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--accent)" />
            </marker>
          </defs>
          <g transform={`translate(${view.tx} ${view.ty}) scale(${view.scale})`}>
            {/* 边 */}
            {kEdges.map((e, i) => {
              const a = byId.get(e.from)
              const b = byId.get(e.to)
              if (!a || !b) return null
              if (!visible.has(a.id) || !visible.has(b.id)) return null
              const st = EDGE_STYLE[e.type] ?? EDGE_STYLE.prereq
              const dim = highlight ? !(highlight.has(a.id) && highlight.has(b.id)) : false
              const searchDim = matchSet ? !(matchSet.has(a.id) || matchSet.has(b.id)) : false
              return (
                <line
                  key={i}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={st.color}
                  strokeWidth={e.type === 'prereq' ? 1.4 : 1}
                  strokeDasharray={st.dash}
                  opacity={dim || searchDim ? 0.12 : 0.75}
                  markerEnd={st.arrow ? (e.type === 'prereq' ? 'url(#kg-arrow-a)' : 'url(#kg-arrow)') : undefined}
                />
              )
            })}
            {/* 节点 */}
            {sims.map((s) => {
              if (!visible.has(s.id)) return null
              const isSel = selected === s.id
              const dim = highlight ? !highlight.has(s.id) : false
              const searchDim = matchSet ? !matchSet.has(s.id) : false
              const r = s.node.cat === 'product' ? 15 : 9 + Math.min(6, s.deg * 0.9)
              return (
                <g
                  key={s.id}
                  className={`kg-node${isSel ? ' selected' : ''}`}
                  transform={`translate(${s.x} ${s.y})`}
                  opacity={dim || searchDim ? 0.22 : 1}
                  role="button"
                  tabIndex={0}
                  aria-label={`${s.node.name}（${catName(s.node.cat)}）`}
                  onClick={() => setSelected(s.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(s.id) } }}
                >
                  <title>{`${s.node.name} · ${catName(s.node.cat)}`}</title>
                  {s.node.cat === 'product' ? (
                    <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={4} transform="rotate(45)"
                      fill="var(--kg-product)" stroke={isSel ? 'var(--accent)' : 'var(--card)'} strokeWidth={isSel ? 2.5 : 1.5} />
                  ) : (
                    <circle r={r} fill={`var(--kg-${s.node.cat})`} stroke={isSel ? 'var(--accent)' : 'var(--card)'} strokeWidth={isSel ? 2.5 : 1.5} />
                  )}
                  <text y={r + 13} textAnchor="middle" className="kg-label" opacity={hasLabel(s) ? 1 : 0}>{s.node.name}</text>
                </g>
              )
            })}
          </g>
        </svg>

        <div className="kg-legend">
          {Object.entries(knowledge?.edgeTypes ?? {}).map(([k, label]) => {
            const st = EDGE_STYLE[k]
            if (!st) return null
            return (
              <span key={k} className="legend-item">
                <svg width="26" height="10" aria-hidden="true">
                  <line x1="1" y1="5" x2="25" y2="5" stroke={st.color} strokeWidth="1.6" strokeDasharray={st.dash} />
                </svg>
                {label}
              </span>
            )
          })}
          <span className="tiny muted">拖动平移 · 缩放到 1.35 倍显示全部节点名 · 点节点看详情</span>
        </div>
      </div>

      <div className="kg-side">
        {sel ? (
          <div className="card power-detail">
            <div className="power-detail-head">
              <strong>{sel.node.name}</strong>
              <span className="chip" style={{ background: `var(--kg-${sel.node.cat})`, color: 'var(--bg)' }}>{catName(sel.node.cat)}</span>
            </div>
            <p className="tiny muted mt4">{sel.node.era}</p>
            <p className="mt8">{sel.node.summary}</p>

            {sel.node.obtain.length > 0 && (
              <>
                <div className="section-title mt16">就地取材 · 多样化方案</div>
                <ol className="kg-obtain mt8">
                  {sel.node.obtain.map((o, i) => <li key={i}>{o}</li>)}
                </ol>
              </>
            )}

            {sel.node.steps.length > 0 && (
              <>
                <div className="section-title mt16">制作步骤</div>
                <ol className="kg-steps mt8">
                  {sel.node.steps.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              </>
            )}

            {sel.node.params.length > 0 && (
              <>
                <div className="section-title mt16">关键参数</div>
                <ul className="change-list mt8">
                  {sel.node.params.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </>
            )}

            {sel.node.risks.length > 0 && (
              <>
                <div className="section-title mt16">风险与失败排查</div>
                <ul className="change-list mt8">
                  {sel.node.risks.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </>
            )}

            {selNeighbors.length > 0 && (
              <>
                <div className="section-title mt16">关联知识（{selNeighbors.length}）</div>
                <div className="kg-neighbors mt8">
                  {selNeighbors.map(({ node, edge }) => (
                    <button key={node.id + edge.type} className="power-row" onClick={() => setSelected(node.id)}>
                      <span className="tiny muted">{knowledge?.edgeTypes[edge.type] ?? edge.type}</span>
                      <span className="power-name">{node.name}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            <p className="tiny muted mt16">出处：{sel.node.source}</p>
            {sel.node.cat === 'product' && getGoldenFinger(sel.id) && onOpenGolden && (
              <button className="btn btn-ghost mt8" onClick={() => onOpenGolden(sel.id)}>
                打开科技条目《{getGoldenFinger(sel.id)?.title}》
              </button>
            )}
          </div>
        ) : (
          <div className="card">
            <div className="section-title">怎么用这张图</div>
            <ul className="change-list mt8">
              <li>节点 = 一项知识/材料/工具/工艺；菱形 = 科技成品</li>
              <li>实线箭头 = 前置知识（不会 A 就做不了 B）</li>
              <li>灰色箭头 = 工具设备；青色虚线 = 替代方案（就地取材的备选）</li>
              <li>点任意节点看详情：就地取材方案、步骤、参数、风险</li>
              <li>从科技条目详情页的「前置知识」区可直达对应节点</li>
            </ul>
            <p className="map-note mt8">{knowledge?.meta.note ?? ''}</p>
          </div>
        )}
      </div>
    </div>
  )
}

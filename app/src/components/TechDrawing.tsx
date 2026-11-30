import { useEffect, useId, useState } from 'react'
import type { TechDrawing as TechDrawingData } from '../data/access'

/**
 * 器具类条目的设计图纸：蓝图底格 + 编号引线 + 部件表。
 * 图形本身存在 content/golden-finger/drawings/*.json 的 body 字段里（构建时已校验无脚本），
 * 这里只负责注入、编号气泡、放大查看与部件表。
 */

function DrawingSvg({
  d,
  uid,
  className,
}: {
  d: TechDrawingData
  uid: string
  className?: string
}) {
  const grid = `tdg-${uid}`
  const hatch = `tdh-${uid}`
  const arrow = `tda-${uid}`
  const [, , w, h] = d.view.trim().split(/\s+/).map(Number)
  /* 占位符换成实例内唯一的 pattern / marker id，避免同页多个 SVG 互相抢定义 */
  const body = d.body.replace(/__H__/g, hatch).replace(/__A__/g, arrow)

  return (
    <svg
      className={`td-svg${className ? ` ${className}` : ''}`}
      viewBox={d.view}
      role="img"
      aria-label={`${d.title}（结构示意图，部件编号与下方清单对应）`}
    >
      <defs>
        <pattern id={grid} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="var(--td-grid)" strokeWidth="1" />
        </pattern>
        <pattern id={hatch} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="var(--td-paper)" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="var(--td-ink-2)" strokeWidth="1.6" strokeOpacity="0.85" />
        </pattern>
        <marker id={arrow} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 Z" fill="var(--td-dim)" />
        </marker>
      </defs>
      <rect x="0" y="0" width={w} height={h} fill={`url(#${grid})`} />
      <g dangerouslySetInnerHTML={{ __html: body }} />
      {d.callouts.map((c) => (
        <g key={c.no} className="td-callout">
          <line x1={c.x} y1={c.y} x2={c.tx} y2={c.ty} />
          <circle className="td-dot" cx={c.x} cy={c.y} r="2.5" />
          <circle className="td-ball" cx={c.tx} cy={c.ty} r="11" />
          <text className="td-num" x={c.tx} y={c.ty + 4} textAnchor="middle">{c.no}</text>
        </g>
      ))}
    </svg>
  )
}

export function TechDrawing({ d }: { d: TechDrawingData }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [open, setOpen] = useState(false)
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <figure className="td-fig">
      <div className="td-bar">
        <span className="td-tag">图纸</span>
        <div className="td-bar-main">
          <div className="td-title">{d.title}</div>
          <div className="tiny muted">{d.scale}</div>
        </div>
        <button className="td-open" onClick={() => { setZoom(1); setOpen(true) }}>放大</button>
      </div>

      <div className="td-canvas">
        <DrawingSvg d={d} uid={uid} />
      </div>

      <p className="td-intro">{d.intro}</p>

      <ol className="td-parts">
        {d.parts.map((p) => (
          <li key={p.no}>
            <span className="td-no">{p.no}</span>
            <span className="td-pname">{p.name}</span>
            <span className="td-pspec">{p.spec}</span>
          </li>
        ))}
      </ol>

      {d.notes && d.notes.length > 0 && (
        <ul className="td-notes">
          {d.notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}

      {open && (
        <div className="td-modal" role="dialog" aria-modal="true" aria-label={`${d.title} · 大图`}>
          <div className="td-modal-back" onClick={() => setOpen(false)} />
          <div className="td-modal-box">
            <div className="td-modal-head">
              <strong>{d.title}</strong>
              <div className="td-zoom">
                <button aria-label="缩小" onClick={() => setZoom((z) => Math.max(1, z - 0.5))}>−</button>
                <span>{Math.round(zoom * 100)}%</span>
                <button aria-label="放大" onClick={() => setZoom((z) => Math.min(3, z + 0.5))}>＋</button>
                <button onClick={() => setOpen(false)}>关闭</button>
              </div>
            </div>
            <div className="td-modal-body">
              <div className="td-modal-canvas" style={{ width: `${zoom * 100}%` }}>
                <DrawingSvg d={d} uid={`${uid}m`} />
              </div>
            </div>
            <p className="tiny muted td-modal-foot">放大后左右拖动查看细节 · 编号与部件表对应</p>
          </div>
        </div>
      )}
    </figure>
  )
}

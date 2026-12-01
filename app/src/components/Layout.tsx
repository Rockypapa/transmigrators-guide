import { useRef } from 'react'
import type { ReactNode } from 'react'

/* ---------- 图标（01-视觉方向 §6.1：24 网格，stroke 1.8，currentColor） ---------- */
const svgProps = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

export const IconHome = () => (
  <svg {...svgProps}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></svg>
)
export const IconTimeline = () => (
  <svg {...svgProps}><path d="M4 6h16" /><path d="M4 12h10" /><path d="M4 18h13" /><circle cx="18.5" cy="12" r="2" /></svg>
)
export const IconMap = () => (
  <svg {...svgProps}><path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4Z" /><path d="M9 4v13" /><path d="M15 6.5v13" /></svg>
)
export const IconFlask = () => (
  <svg {...svgProps}><path d="M9 3h6" /><path d="M10 3v5.2L5.4 17a3.4 3.4 0 0 0 3 5h7.2a3.4 3.4 0 0 0 3-5L14 8.2V3" /><path d="M7.5 14h9" /></svg>
)
/** 求生指南 · 火焰 */
export const IconFlame = () => (
  <svg {...svgProps}><path d="M12 3c1.5 3 5 5.4 5 9a5 5 0 0 1-10 0c0-2.2 1.2-3.8 2.7-5.3" /><path d="M12 12c1.4 1.4 2 2.7 2 3.8a2 2 0 1 1-4 0c0-1.1.6-2.4 2-3.8Z" /></svg>
)
export const IconSettings = () => (
  <svg {...svgProps}><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v0a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z" /></svg>
)
export const IconSearch = () => (
  <svg {...svgProps}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
)
export const IconBack = () => (
  <svg {...svgProps}><path d="M15 18l-6-6 6-6" /></svg>
)
export const IconChevL = () => (
  <svg {...svgProps}><path d="M15 18l-6-6 6-6" /></svg>
)
export const IconChevR = () => (
  <svg {...svgProps}><path d="M9 6l6 6-6 6" /></svg>
)
export const IconChevD = () => (
  <svg {...svgProps}><path d="M6 9l6 6 6-6" /></svg>
)
export const IconBattery = () => (
  <svg {...svgProps}><rect x="2" y="8" width="17" height="9" rx="2" /><path d="M22 11v3" /><path d="M5.5 11v3" /><path d="M9 11v3" /><path d="M12.5 11v3" /></svg>
)
export const IconBook = () => (
  <svg {...svgProps}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5Z" /><path d="M20 18v3H6.5A2.5 2.5 0 0 1 4 18.5" /></svg>
)
export const IconGlobe = () => (
  <svg {...svgProps}><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z" /></svg>
)
/** 知识百科 · 书册 */
export const IconLibrary = () => (
  <svg {...svgProps}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" /><path d="M9 6h7" /><path d="M9 10h7" /></svg>
)
/** 疾病医学 · 心跳 */
export const IconPulse = () => (
  <svg {...svgProps}><path d="M20.8 5.6a5.4 5.4 0 0 0-7.7 0L12 6.7l-1.1-1.1a5.4 5.4 0 1 0-7.7 7.7L12 22l8.8-8.7a5.4 5.4 0 0 0 0-7.7Z" /><path d="M3.8 12h4.4l1.4-2.8 2.8 5.6 2-4h5.8" /></svg>
)
/** 矿藏图鉴 · 矿石晶体 */
export const IconMineral = () => (
  <svg {...svgProps}><path d="M12 3 5 9l2.5 10h9L19 9l-7-6Z" /><path d="M5 9h14" /><path d="m12 3-2 6 2 10 2-10-2-6Z" /></svg>
)
/** 文化经商 · 天平 */
export const IconTrade = () => (
  <svg {...svgProps}><path d="M12 4v17" /><path d="M7 21h10" /><path d="M4 7h16" /><path d="M4 7 1.6 12.2a3.2 3.2 0 0 0 4.8 0L4 7Z" /><path d="M20 7l-2.4 5.2a3.2 3.2 0 0 0 4.8 0L20 7Z" /></svg>
)
export const IconFlash = () => (
  <svg {...svgProps}><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2Z" /></svg>
)
/** 路线图 · 旗帜（规划中入口） */
export const IconRoadmap = () => (
  <svg {...svgProps}><path d="M5 21V4" /><path d="M5 4.5h12.5L15 8.5l2.5 4H5" /></svg>
)
/** 固定对比 · 图钉 */
export const IconPin = () => (
  <svg {...svgProps}><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z" /><circle cx="12" cy="10.5" r="2.2" /></svg>
)
/** 自动演进 · 播放 */
export const IconPlay = () => (
  <svg {...svgProps}><path d="M8 5.5v13l11-6.5-11-6.5Z" /></svg>
)
/** 自动演进 · 暂停 */
export const IconPause = () => (
  <svg {...svgProps}><path d="M9 5v14" /><path d="M15 5v14" /></svg>
)
/** 清除 */
export const IconClose = () => (
  <svg {...svgProps}><path d="M6 6l12 12" /><path d="M18 6 6 18" /></svg>
)

/* ---------- 布局组件 ---------- */
export function TopBar({ title, left, right }: { title: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="topbar" aria-label="页面标题与操作">
      {left}
      <div className="topbar-title">{title}</div>
      {right}
    </header>
  )
}

export interface TabDef {
  id: string
  label: string
  icon: () => ReactNode
}

export function TabBar({ tabs, active, onChange }: { tabs: TabDef[]; active: string; onChange: (id: string) => void }) {
  return (
    <nav className="tabbar" aria-label="主导航">
      {tabs.map((t) => (
        <button
          key={t.id}
          className={`tabbar-item${active === t.id ? ' active' : ''}`}
          aria-current={active === t.id ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          <t.icon />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  )
}

/**
 * SideRail（>840 桌面档，01-视觉方向 v1.1 §4.4）
 * 宽 72px + safe-area-left，高 100dvh 固定左侧；与 TabBar 互斥（CSS 控制显隐）。
 * 项高 56px、图标 22px + 标签 11px（与 TabBar 同构）；激活 = accent；设置项钉底。
 */
export function SideRail({ tabs, active, onChange }: { tabs: TabDef[]; active: string; onChange: (id: string) => void }) {
  return (
    <nav className="side-rail" aria-label="主导航">
      {/* 顶部 24px 罗盘标识位（预留空位，不放装饰，避免与 hero 罗盘环重复） */}
      <div className="rail-head" aria-hidden="true" />
      {tabs.map((t) => (
        <button
          key={t.id}
          className={`rail-item${active === t.id ? ' active' : ''}${t.id === 'settings' ? ' rail-pin-bottom' : ''}`}
          aria-current={active === t.id ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          <t.icon />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  )
}

/* ---------- 分段控件（role=tablist，←/→ 键盘切换） ---------- */
export interface SegItem {
  id: string
  label: string
  count?: number
}

export function SegmentedControl({
  items,
  value,
  onChange,
  idPrefix,
  label,
}: {
  items: SegItem[]
  value: string
  onChange: (id: string) => void
  idPrefix: string
  label: string
}) {
  const ref = useRef<HTMLDivElement>(null)

  const move = (dir: 1 | -1) => {
    const i = items.findIndex((it) => it.id === value)
    const next = items[(i + dir + items.length) % items.length]
    onChange(next.id)
    // 焦点跟随（§7.3）
    requestAnimationFrame(() => {
      ref.current?.querySelector<HTMLButtonElement>(`#${idPrefix}-tab-${next.id}`)?.focus()
    })
  }

  return (
    <div className="segmented" role="tablist" aria-label={label} ref={ref}>
      {items.map((it) => (
        <button
          key={it.id}
          id={`${idPrefix}-tab-${it.id}`}
          className="segmented-btn"
          role="tab"
          aria-selected={value === it.id}
          aria-controls={`${idPrefix}-panel`}
          tabIndex={value === it.id ? 0 : -1}
          onClick={() => onChange(it.id)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); move(1) }
            if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1) }
          }}
        >
          {it.label}
          {it.count !== undefined && <span className="seg-count">{it.count}</span>}
        </button>
      ))}
    </div>
  )
}

/** 分段控件内容面板（与 SegmentedControl 配对） */
export function SegmentedPanel({ idPrefix, active, children }: { idPrefix: string; active: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={`${idPrefix}-panel`} aria-labelledby={`${idPrefix}-tab-${active}`}>
      {children}
    </div>
  )
}

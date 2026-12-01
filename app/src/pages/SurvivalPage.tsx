import { useEffect, useMemo, useState } from 'react'
import { Markdown } from '../components/Markdown'
import {
  getSurvival,
  stars,
  survivalCategories,
  survivalCategoryName,
  survivalCounts,
  survivalGuides,
  survivalNote,
} from '../data/access'
import type { SurvivalCategory, SurvivalGuide } from '../data/access'
import { IconChevD, IconSearch } from '../components/Layout'
import { prefersReducedMotion } from '../motion'
import type { SurvivalFilterState } from '../App'

const SECTION_TONE: { re: RegExp; tone: 'red' | 'teal' | 'accent' }[] = [
  { re: /危险|错误|风险/, tone: 'red' },
  { re: /就地取材|操作要点|立即行动/, tone: 'teal' },
]

function toneOf(heading: string): 'red' | 'teal' | 'accent' {
  return SECTION_TONE.find((t) => t.re.test(heading))?.tone ?? 'accent'
}

/** 72 小时生存链：首页与列表顶部共用的顺序提示 */
const SURVIVAL_CHAIN = ['停', '保暖', '找水', '生火', '庇护', '信号']

function SurvivalCard({
  g,
  onSelect,
  onExpand,
}: {
  g: SurvivalGuide
  onSelect: (id: string) => void
  onExpand: (id: string) => void
}) {
  return (
    <li className="gf-item">
      <button className="card card-tap gf-card" data-focus-key={`survival-${g.id}`} onClick={() => onSelect(g.id)}>
        <div className="gf-title-row">
          <div className="gf-title">{g.title}</div>
          {g.priority >= 5 && <span className="gf-flag">首要</span>}
        </div>
        <div className="gf-era" title={g.scene}>适用：{g.scene}</div>
        <p className="gf-sub">{g.subtitle}</p>
        <div className="gf-stats">
          <span className="gf-stat">优先<b>{stars(g.priority)}</b></span>
          <span className="gf-stat">上手<b>{stars(g.difficulty)}</b></span>
          <span className="gf-stat">风险<b>{stars(g.risk)}</b></span>
        </div>
        <div className="gf-tags">
          {g.tags.map((t) => (
            <span key={t} className="chip">{t}</span>
          ))}
        </div>
      </button>
      <button className="gf-more" aria-haspopup="dialog" onClick={() => onExpand(g.id)}>
        展开
      </button>
    </li>
  )
}

function CategoryHead({ category, count }: { category: SurvivalCategory; count: number }) {
  return (
    <div className="domain-head">
      <span className="domain-mark" aria-hidden="true">{category.mark}</span>
      <span className="domain-name">{category.name}</span>
      <span className="domain-count">{count} 篇</span>
      <p className="domain-desc">{category.desc}</p>
    </div>
  )
}

export function SurvivalPage({
  filter,
  onFilterChange,
  onSelect,
  onChain,
}: {
  filter: SurvivalFilterState
  onFilterChange: (f: SurvivalFilterState) => void
  onSelect: (id: string) => void
  /** 首页生存链跳到「行程规划」 */
  onChain: (id: string) => void
}) {
  const counts = useMemo(() => survivalCounts(), [])

  const filtered = useMemo(() => {
    const q = filter.q.trim().toLowerCase()
    return survivalGuides.filter((g) => {
      if (filter.category !== 'all' && g.category !== filter.category) return false
      if (!q) return true
      return (
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        survivalCategoryName(g.category).includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q)) ||
        g.scene.toLowerCase().includes(q)
      )
    })
  }, [filter])

  const [expandedId, setExpandedId] = useState<string | null>(null)
  const expanded = expandedId ? survivalGuides.find((g) => g.id === expandedId) ?? null : null

  useEffect(() => {
    if (!expandedId) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setExpandedId(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expandedId])

  const filtering = filter.category !== 'all' || filter.q.trim() !== ''
  const clear = () => onFilterChange({ category: 'all', q: '' })
  const groups = survivalCategories
    .map((c) => ({ category: c, items: filtered.filter((g) => g.category === c.id) }))
    .filter((grp) => grp.items.length > 0)

  return (
    <>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div className="setting-label">生存基座</div>
          <span className="tiny muted">{survivalCategories.length} 个门类 · {survivalGuides.length} 篇</span>
        </div>
        <p className="setting-desc mt8">{survivalNote}</p>
        <div className="survival-chain" role="group" aria-label="72 小时生存链">
          {SURVIVAL_CHAIN.map((step, i) => (
            <span key={step} className="survival-chain-item">
              <span className="survival-chain-step">{step}</span>
              {i < SURVIVAL_CHAIN.length - 1 && <span className="survival-chain-arrow" aria-hidden="true">→</span>}
            </span>
          ))}
        </div>
        <button className="link-btn mt8" onClick={() => onChain('jihua')}>
          先看《72 小时优先级与行程规划》 →
        </button>
      </div>

      <div className="filter-bar">
        <div className="filter-chips tech-filters" role="group" aria-label="求生门类筛选">
          <button
            className="chip chip-btn"
            aria-pressed={filter.category === 'all'}
            onClick={() => onFilterChange({ ...filter, category: 'all' })}
          >
            全部
            <span className="seg-count">{survivalGuides.length}</span>
          </button>
          {counts.map(({ category, count }) => (
            <button
              key={category.id}
              className="chip chip-btn"
              aria-pressed={filter.category === category.id}
              onClick={() => onFilterChange({ ...filter, category: filter.category === category.id ? 'all' : category.id })}
            >
              {category.name}
              <span className="seg-count">{count}</span>
            </button>
          ))}
        </div>
        <div className="filter-input">
          <IconSearch />
          <input
            value={filter.q}
            onChange={(e) => onFilterChange({ ...filter, q: e.target.value })}
            placeholder="页内检索：名称 / 门类 / 标签 / 场景"
            aria-label="按名称、门类、标签、场景检索生存基座条目"
          />
        </div>
        <div className="count-row">
          <span>
            {survivalGuides.length} 篇{filtering ? ` · 筛选后 ${filtered.length} 篇` : ''}
          </span>
          {filtering && <button className="link-btn" onClick={clear}>清除筛选</button>}
        </div>
      </div>

      {groups.map(({ category, items }) => (
        <section key={category.id} className="tech-group">
          <CategoryHead category={category} count={items.length} />
          <ul className="gf-list">
            {items.map((g) => (
              <SurvivalCard key={g.id} g={g} onSelect={onSelect} onExpand={setExpandedId} />
            ))}
          </ul>
        </section>
      ))}

      {expanded && (
        <>
          <div className="gf-pop-backdrop" onClick={() => setExpandedId(null)} />
          <div className="gf-pop" role="dialog" aria-modal="true" aria-label={`${expanded.title} 速查`}>
            <div className="gf-pop-head">
              <strong>{expanded.title}</strong>
              <button className="link-btn" onClick={() => setExpandedId(null)}>收起</button>
            </div>
            <p className="gf-pop-sub">{expanded.subtitle}</p>
            <div className="gf-pop-block">
              <span className="gf-pop-label">{survivalCategoryName(expanded.category)} · 适用场景</span>
              <p>{expanded.scene}</p>
            </div>
            {expanded.sections[0] && (
              <div className="gf-pop-block">
                <span className="gf-pop-label">{expanded.sections[0].heading}</span>
                <p>{expanded.sections[0].body}</p>
              </div>
            )}
            <div className="gf-pop-stats">
              <span className="gf-stat">优先级<b>{stars(expanded.priority)}</b></span>
              <span className="gf-stat">上手<b>{stars(expanded.difficulty)}</b></span>
              <span className="gf-stat">风险<b>{stars(expanded.risk)}</b></span>
            </div>
            <div className="row-wrap mt8">
              {expanded.tags.map((t) => (
                <span key={t} className="chip">{t}</span>
              ))}
            </div>
            <button
              className="btn btn-ghost mt8"
              onClick={() => {
                setExpandedId(null)
                onSelect(expanded.id)
              }}
            >
              查看完整条目
            </button>
          </div>
        </>
      )}

      {filtered.length === 0 && (
        <div className="empty">
          <span>没有匹配的求生条目</span>
          <button className="btn btn-ghost" onClick={clear}>清除筛选</button>
        </div>
      )}

      <div className="card">
        <p className="map-note">
          荒野求生内容仅供科普与应急参考。真实环境千变万化，遇到危险时优先呼救、跟随当地人、保存体力；
          不要为了验证技巧而主动冒险。
        </p>
      </div>
    </>
  )
}

export function SurvivalDetail({
  id,
  onBack,
  onSurvival,
}: {
  id: string
  onBack: () => void
  onSurvival: (id: string) => void
}) {
  const g = getSurvival(id)
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({})
  const [active, setActive] = useState(0)
  const [progress, setProgress] = useState(0)

  const POS_KEY = `czzn.sv.pos.${id}`

  useEffect(() => {
    if (!g) return
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const h = document.documentElement
        const max = h.scrollHeight - h.clientHeight
        setProgress(max > 0 ? Math.min(1, Math.max(0, h.scrollTop / max)) : 0)
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [g])

  useEffect(() => {
    if (!g) return
    try {
      const saved = Number(localStorage.getItem(POS_KEY))
      if (saved > 0) requestAnimationFrame(() => window.scrollTo({ top: saved, behavior: 'instant' }))
    } catch { /* ignore */ }
    return () => {
      try { localStorage.setItem(POS_KEY, String(window.scrollY)) } catch { /* ignore */ }
    }
  }, [g, POS_KEY])

  useEffect(() => {
    if (!g) return
    const els = g.sections.map((_, i) => document.getElementById(`sv-sec-${i}`)).filter((el): el is HTMLElement => el !== null)
    if (els.length === 0) return
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(Number(visible[0].target.id.replace('sv-sec-', '')))
      },
      { rootMargin: '-140px 0px -55% 0px', threshold: 0 },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [g])

  if (!g) {
    return (
      <div className="empty">
        <span>未找到该求生条目</span>
        <button className="btn btn-ghost" onClick={onBack}>返回</button>
      </div>
    )
  }

  const allCollapsed = g.sections.every((_, i) => collapsed[i])
  const toggleAll = () => {
    if (allCollapsed) setCollapsed({})
    else setCollapsed(Object.fromEntries(g.sections.map((_, i) => [i, true])))
  }

  const scrollToSection = (i: number) => {
    document.getElementById(`sv-sec-${i}`)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }

  const related = survivalGuides
    .filter((x) => x.id !== g.id)
    .map((x) => ({
      x,
      overlap: (x.category === g.category ? 2 : 0) + x.tags.filter((t) => g.tags.includes(t)).length,
    }))
    .filter((r) => r.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap || b.x.priority - a.x.priority)
    .slice(0, 4)
    .map((r) => r.x)

  return (
    <div className="detail-cols with-related">
      <aside className="detail-aside">
        <div className="card">
          <div className="gf-title">{g.title}</div>
          <div className="gf-sub mt4">{g.subtitle}</div>
          <div className="row-wrap mt8">
            <span className="chip chip-accent">{survivalCategoryName(g.category)}</span>
            <span className="chip">优先级 {stars(g.priority)}</span>
            <span className="chip">上手 {stars(g.difficulty)}</span>
            <span className="chip chip-red">风险 {stars(g.risk)}</span>
          </div>
          <div className="tiny muted mt8">适用：{g.scene}</div>
          <div className="row-wrap mt8">
            {g.tags.map((t) => (
              <span key={t} className="chip">{t}</span>
            ))}
          </div>
        </div>

        <div className="toc-sticky">
          <div className="toc-chips" role="group" aria-label="章节目录">
            {g.sections.map((s, i) => (
              <button
                key={s.heading}
                className="toc-chip"
                aria-current={active === i ? 'true' : undefined}
                onClick={() => scrollToSection(i)}
              >
                {s.heading}
              </button>
            ))}
          </div>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="tiny muted">{active + 1} / {g.sections.length} 章</span>
            <button className="link-btn" onClick={toggleAll}>
              {allCollapsed ? '全部展开' : '全部折叠'}
            </button>
          </div>
          <div className="reading-progress" role="progressbar" aria-label="阅读进度" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="reading-progress-bar" style={{ transform: `scaleX(${progress})` }} />
          </div>
        </div>
      </aside>

      <div className="detail-main">
        {g.sections.map((s, i) => {
          const isCollapsed = collapsed[i] === true
          const tone = toneOf(s.heading)
          return (
            <section key={s.heading} id={`sv-sec-${i}`} className={`gf-section sec-${tone}${isCollapsed ? ' collapsed' : ''}`}>
              <div className="gf-section-head">
                <h3>{s.heading}</h3>
                <button
                  className="fold-btn"
                  aria-expanded={!isCollapsed}
                  aria-label={`${isCollapsed ? '展开' : '收起'}章节：${s.heading}`}
                  onClick={() => setCollapsed((c) => ({ ...c, [i]: !c[i] }))}
                >
                  <IconChevD />
                </button>
              </div>
              {!isCollapsed && <Markdown source={s.body} />}
            </section>
          )
        })}
      </div>

      <aside className="detail-related">
        <div className="card">
          <div className="section-title">同类条目</div>
          <p className="tiny muted mt4">{survivalCategoryName(g.category)} · 先看优先级高的：</p>
          <div className="row-wrap mt8">
            {survivalGuides
              .filter((x) => x.category === g.category && x.id !== g.id)
              .sort((a, b) => b.priority - a.priority)
              .slice(0, 4)
              .map((x) => (
                <button
                  key={x.id}
                  className="chip chip-btn"
                  data-focus-key={`survival-${x.id}`}
                  onClick={() => onSurvival(x.id)}
                >
                  {x.title}
                </button>
              ))}
          </div>
        </div>
        <div className="card">
          <p className="map-note">
            内容以「先保命、再改善」为原则。遇到无法控制的危险，优先求救与撤离；不要为了验证技巧而冒险。
          </p>
        </div>
        {related.length > 0 && (
          <>
            <div className="section-title">相关条目</div>
            {related.map((r) => (
              <button
                key={r.id}
                className="card card-tap gf-card"
                data-focus-key={`survival-${r.id}`}
                onClick={() => onSurvival(r.id)}
              >
                <div className="gf-title" style={{ fontSize: 14 }}>{r.title}</div>
                <div className="gf-sub">{r.subtitle}</div>
                <div className="row-wrap">
                  <span className="chip">{survivalCategoryName(r.category)}</span>
                  {r.tags.slice(0, 2).map((t) => (
                    <span key={t} className="chip">{t}</span>
                  ))}
                </div>
              </button>
            ))}
          </>
        )}
      </aside>
    </div>
  )
}

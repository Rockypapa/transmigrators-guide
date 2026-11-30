import { useEffect, useMemo, useState } from 'react'
import { Markdown } from '../components/Markdown'
import {
  getMedical,
  medicalCategories,
  medicalCategoryName,
  medicalCounts,
  medicalGuides,
  medicalNote,
  stars,
} from '../data/access'
import type { MedicalCategory, MedicalGuide } from '../data/access'
import { IconChevD, IconSearch } from '../components/Layout'
import { prefersReducedMotion } from '../motion'
import type { MedicalFilterState } from '../App'

const SECTION_TONE: { re: RegExp; tone: 'red' | 'teal' | 'accent' }[] = [
  { re: /错误|禁忌|风险|伦理/, tone: 'red' },
  { re: /处置|用料|用药|取材/, tone: 'teal' },
]

function toneOf(heading: string): 'red' | 'teal' | 'accent' {
  return SECTION_TONE.find((t) => t.re.test(heading))?.tone ?? 'accent'
}

/** 医学急救顺序：识别 → 分流 → 救命 → 用药 → 预防 */
const MEDICAL_CHAIN = ['识别', '分流', '救命', '用药', '预防']

function MedicalCard({
  m,
  onSelect,
  onExpand,
}: {
  m: MedicalGuide
  onSelect: (id: string) => void
  onExpand: (id: string) => void
}) {
  return (
    <li className="gf-item">
      <button className="card card-tap gf-card" data-focus-key={`medical-${m.id}`} onClick={() => onSelect(m.id)}>
        <div className="gf-title-row">
          <div className="gf-title">{m.title}</div>
          {m.priority >= 5 && <span className="gf-flag">首要</span>}
        </div>
        <div className="gf-era" title={m.scene}>适用：{m.scene}</div>
        <p className="gf-sub">{m.subtitle}</p>
        <div className="gf-stats">
          <span className="gf-stat">优先<b>{stars(m.priority)}</b></span>
          <span className="gf-stat">上手<b>{stars(m.difficulty)}</b></span>
          <span className="gf-stat">风险<b>{stars(m.risk)}</b></span>
        </div>
        <div className="gf-tags">
          {m.tags.map((t) => (
            <span key={t} className="chip">{t}</span>
          ))}
        </div>
      </button>
      <button className="gf-more" aria-haspopup="dialog" onClick={() => onExpand(m.id)}>
        展开
      </button>
    </li>
  )
}

function CategoryHead({ category, count }: { category: MedicalCategory; count: number }) {
  return (
    <div className="domain-head">
      <span className="domain-mark" aria-hidden="true">{category.mark}</span>
      <span className="domain-name">{category.name}</span>
      <span className="domain-count">{count} 篇</span>
      <p className="domain-desc">{category.desc}</p>
    </div>
  )
}

export function MedicalPage({
  filter,
  onFilterChange,
  onSelect,
  onFirst,
}: {
  filter: MedicalFilterState
  onFilterChange: (f: MedicalFilterState) => void
  onSelect: (id: string) => void
  /** 跳到急救评估 */
  onFirst: (id: string) => void
}) {
  const counts = useMemo(() => medicalCounts(), [])

  const filtered = useMemo(() => {
    const q = filter.q.trim().toLowerCase()
    return medicalGuides.filter((m) => {
      if (filter.category !== 'all' && m.category !== filter.category) return false
      if (!q) return true
      return (
        m.title.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        medicalCategoryName(m.category).includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q)) ||
        m.scene.toLowerCase().includes(q)
      )
    })
  }, [filter])

  const [expandedId, setExpandedId] = useState<string | null>(null)
  const expanded = expandedId ? medicalGuides.find((m) => m.id === expandedId) ?? null : null

  useEffect(() => {
    if (!expandedId) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setExpandedId(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expandedId])

  const filtering = filter.category !== 'all' || filter.q.trim() !== ''
  const clear = () => onFilterChange({ category: 'all', q: '' })
  const groups = medicalCategories
    .map((c) => ({ category: c, items: filtered.filter((m) => m.category === c.id) }))
    .filter((grp) => grp.items.length > 0)

  return (
    <>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div className="setting-label">疾病医学</div>
          <span className="tiny muted">{medicalCategories.length} 个门类 · {medicalGuides.length} 篇</span>
        </div>
        <p className="setting-desc mt8">{medicalNote}</p>
        <div className="survival-chain" role="group" aria-label="医学急救顺序">
          {MEDICAL_CHAIN.map((step, i) => (
            <span key={step} className="survival-chain-item">
              <span className="survival-chain-step">{step}</span>
              {i < MEDICAL_CHAIN.length - 1 && <span className="survival-chain-arrow" aria-hidden="true">→</span>}
            </span>
          ))}
        </div>
        <button className="link-btn mt8" onClick={() => onFirst('jijiu-pinggu')}>
          先看《急救评估与休克处置》 →
        </button>
      </div>

      <div className="filter-bar">
        <div className="filter-chips tech-filters" role="group" aria-label="医学门类筛选">
          <button
            className="chip chip-btn"
            aria-pressed={filter.category === 'all'}
            onClick={() => onFilterChange({ ...filter, category: 'all' })}
          >
            全部
            <span className="seg-count">{medicalGuides.length}</span>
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
            aria-label="按名称、门类、标签、场景检索疾病医学"
          />
        </div>
        <div className="count-row">
          <span>
            {medicalGuides.length} 篇{filtering ? ` · 筛选后 ${filtered.length} 篇` : ''}
          </span>
          {filtering && <button className="link-btn" onClick={clear}>清除筛选</button>}
        </div>
      </div>

      {groups.map(({ category, items }) => (
        <section key={category.id} className="tech-group">
          <CategoryHead category={category} count={items.length} />
          <ul className="gf-list">
            {items.map((m) => (
              <MedicalCard key={m.id} m={m} onSelect={onSelect} onExpand={setExpandedId} />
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
              <span className="gf-pop-label">{medicalCategoryName(expanded.category)} · 适用场景</span>
              <p>{expanded.scene}</p>
            </div>
            {expanded.sections[0] && (
              <div className="gf-pop-block">
                <span className="gf-pop-label">{expanded.sections[0].heading}</span>
                <p>{expanded.sections[0].body}</p>
              </div>
            )}
            <div className="gf-pop-stats">
              <span className="gf-stat">优先<b>{stars(expanded.priority)}</b></span>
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
          <span>没有匹配的医学条目</span>
          <button className="btn btn-ghost" onClick={clear}>清除筛选</button>
        </div>
      )}

      <div className="card">
        <p className="map-note">
          医学内容仅供科普与历史情境参考，不能替代现代诊断与治疗。真实世界请优先就医；
          涉及剂量、抗生素与手术的操作，必须由专业人员复核。
        </p>
      </div>
    </>
  )
}

export function MedicalDetail({
  id,
  onBack,
  onMedical,
}: {
  id: string
  onBack: () => void
  onMedical: (id: string) => void
}) {
  const m = getMedical(id)
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({})
  const [active, setActive] = useState(0)
  const [progress, setProgress] = useState(0)

  const POS_KEY = `czzn.md.pos.${id}`

  useEffect(() => {
    if (!m) return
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
  }, [m])

  useEffect(() => {
    if (!m) return
    try {
      const saved = Number(localStorage.getItem(POS_KEY))
      if (saved > 0) requestAnimationFrame(() => window.scrollTo({ top: saved, behavior: 'instant' }))
    } catch { /* ignore */ }
    return () => {
      try { localStorage.setItem(POS_KEY, String(window.scrollY)) } catch { /* ignore */ }
    }
  }, [m, POS_KEY])

  useEffect(() => {
    if (!m) return
    const els = m.sections.map((_, i) => document.getElementById(`md-sec-${i}`)).filter((el): el is HTMLElement => el !== null)
    if (els.length === 0) return
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(Number(visible[0].target.id.replace('md-sec-', '')))
      },
      { rootMargin: '-140px 0px -55% 0px', threshold: 0 },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [m])

  if (!m) {
    return (
      <div className="empty">
        <span>未找到该医学条目</span>
        <button className="btn btn-ghost" onClick={onBack}>返回</button>
      </div>
    )
  }

  const allCollapsed = m.sections.every((_, i) => collapsed[i])
  const toggleAll = () => {
    if (allCollapsed) setCollapsed({})
    else setCollapsed(Object.fromEntries(m.sections.map((_, i) => [i, true])))
  }

  const scrollToSection = (i: number) => {
    document.getElementById(`md-sec-${i}`)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }

  const related = medicalGuides
    .filter((x) => x.id !== m.id)
    .map((x) => ({
      x,
      overlap: (x.category === m.category ? 2 : 0) + x.tags.filter((t) => m.tags.includes(t)).length,
    }))
    .filter((r) => r.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap || b.x.priority - a.x.priority)
    .slice(0, 4)
    .map((r) => r.x)

  return (
    <div className="detail-cols with-related">
      <aside className="detail-aside">
        <div className="card">
          <div className="gf-title">{m.title}</div>
          <div className="gf-sub mt4">{m.subtitle}</div>
          <div className="row-wrap mt8">
            <span className="chip chip-accent">{medicalCategoryName(m.category)}</span>
            <span className="chip">优先 {stars(m.priority)}</span>
            <span className="chip">上手 {stars(m.difficulty)}</span>
            <span className="chip chip-red">风险 {stars(m.risk)}</span>
          </div>
          <div className="tiny muted mt8">适用：{m.scene}</div>
          <div className="row-wrap mt8">
            {m.tags.map((t) => (
              <span key={t} className="chip">{t}</span>
            ))}
          </div>
        </div>

        <div className="toc-sticky">
          <div className="toc-chips" role="group" aria-label="章节目录">
            {m.sections.map((s, i) => (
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
            <span className="tiny muted">{active + 1} / {m.sections.length} 章</span>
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
        {m.sections.map((s, i) => {
          const isCollapsed = collapsed[i] === true
          const tone = toneOf(s.heading)
          return (
            <section key={s.heading} id={`md-sec-${i}`} className={`gf-section sec-${tone}${isCollapsed ? ' collapsed' : ''}`}>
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
          <div className="section-title">同门类条目</div>
          <p className="tiny muted mt4">{medicalCategoryName(m.category)} · 先看优先级高的：</p>
          <div className="row-wrap mt8">
            {medicalGuides
              .filter((x) => x.category === m.category && x.id !== m.id)
              .sort((a, b) => b.priority - a.priority)
              .slice(0, 4)
              .map((x) => (
                <button
                  key={x.id}
                  className="chip chip-btn"
                  data-focus-key={`medical-${x.id}`}
                  onClick={() => onMedical(x.id)}
                >
                  {x.title}
                </button>
              ))}
          </div>
        </div>
        <div className="card">
          <p className="map-note">
            医学内容仅供科普与历史情境参考。真实世界请优先就医，不要自行使用处方药或进行侵入性操作。
          </p>
        </div>
        {related.length > 0 && (
          <>
            <div className="section-title">相关条目</div>
            {related.map((r) => (
              <button
                key={r.id}
                className="card card-tap gf-card"
                data-focus-key={`medical-${r.id}`}
                onClick={() => onMedical(r.id)}
              >
                <div className="gf-title" style={{ fontSize: 14 }}>{r.title}</div>
                <div className="gf-sub">{r.subtitle}</div>
                <div className="row-wrap">
                  <span className="chip">{medicalCategoryName(r.category)}</span>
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

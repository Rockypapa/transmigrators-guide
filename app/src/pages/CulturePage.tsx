import { useEffect, useMemo, useState } from 'react'
import { Markdown } from '../components/Markdown'
import {
  cultureCategories,
  cultureCategoryName,
  cultureCounts,
  cultureGuides,
  cultureMarketNote,
  cultureMarketSources,
  cultureMoney,
  cultureNote,
  culturePrices,
  culturePriceMultiple,
  cultureRoutes,
  cultureSources,
  getCulture,
  stars,
} from '../data/access'
import type { CultureCategory, CultureGuide } from '../data/access'
import { IconChevD, IconSearch, SegmentedControl, SegmentedPanel } from '../components/Layout'
import { prefersReducedMotion } from '../motion'
import type { CultureFilterState } from '../App'

const SECTION_TONE: { re: RegExp; tone: 'red' | 'teal' | 'accent' }[] = [
  { re: /红线|错误|退路|风险|禁忌/, tone: 'red' },
  { re: /行动|数字|门道/, tone: 'teal' },
]

function toneOf(heading: string): 'red' | 'teal' | 'accent' {
  return SECTION_TONE.find((t) => t.re.test(heading))?.tone ?? 'accent'
}

/** 文化经商的落地顺序：先认规矩，再认钱，最后才谈赚多少 */
const CULTURE_CHAIN = ['规矩', '神', '钱', '路', '货', '人']

const VIEWS = [
  { id: 'list', label: '条目' },
  { id: 'money', label: '币制' },
  { id: 'prices', label: '价差' },
  { id: 'routes', label: '路线' },
] as const

function CultureCard({
  g,
  onSelect,
  onExpand,
}: {
  g: CultureGuide
  onSelect: (id: string) => void
  onExpand: (id: string) => void
}) {
  return (
    <li className="gf-item">
      <button className="card card-tap gf-card" data-focus-key={`culture-${g.id}`} onClick={() => onSelect(g.id)}>
        <div className="gf-title-row">
          <div className="gf-title">{g.title}</div>
          {g.priority >= 5 && <span className="gf-flag">必读</span>}
        </div>
        <div className="gf-era" title={g.scene}>适用：{g.scene}</div>
        <p className="gf-sub">{g.subtitle}</p>
        <div className="gf-stats">
          <span className="gf-stat">紧要<b>{stars(g.priority)}</b></span>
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

function CategoryHead({ category, count }: { category: CultureCategory; count: number }) {
  return (
    <div className="domain-head">
      <span className="domain-mark" aria-hidden="true">{category.mark}</span>
      <span className="domain-name">{category.name}</span>
      <span className="domain-count">{count} 篇</span>
      <p className="domain-desc">{category.desc}</p>
    </div>
  )
}

/* ---------- 三张结构化表：币制 / 价差 / 路线 ---------- */

function MoneyList() {
  return (
    <>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div className="section-title">币制档案</div>
          <span className="tiny muted">{cultureMoney.length} 条</span>
        </div>
        <p className="setting-desc mt8">
          先认钱，再谈价。每条给出主币、辅币、成色与<strong>购买力锚点</strong>（米价与日工钱）——
          换算时用锚点，不要直接用汇率。
        </p>
      </div>
      {cultureMoney.map((m) => (
        <div key={m.id} className="card cul-record">
          <div className="cul-record-head">
            <b>{m.name}</b>
            <span className="chip chip-accent">{m.era}</span>
            <span className="chip">{m.region}</span>
          </div>
          <dl className="cul-kv">
            <div><dt>主币</dt><dd>{m.main}</dd></div>
            {m.sub && <div><dt>辅币 / 并用</dt><dd>{m.sub}</dd></div>}
            {m.fineness && <div><dt>成色与计量</dt><dd>{m.fineness}</dd></div>}
            <div><dt>购买力锚点</dt><dd>{m.anchor}</dd></div>
          </dl>
          <p className="cul-note">{m.note}</p>
          {m.source && <p className="tiny muted">出处：{m.source}</p>}
        </div>
      ))}
    </>
  )
}

function PriceList() {
  const sorted = useMemo(() => [...culturePrices].sort((a, b) => b.multipleMax - a.multipleMax), [])
  return (
    <>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div className="section-title">跨时空价差</div>
          <span className="tiny muted">{sorted.length} 类商品</span>
        </div>
        <p className="setting-desc mt8">
          按价差上限排序。<strong>价差是毛利，不是净利</strong>：还要扣运费、税、损耗与资金占用。
          表中是数量级，不是报价单。
        </p>
      </div>
      {sorted.map((p) => (
        <div key={p.id} className="card cul-record">
          <div className="cul-record-head">
            <b>{p.good}</b>
            <span className="chip chip-accent">价差 {culturePriceMultiple(p)}</span>
            <span className="chip">{p.era}</span>
          </div>
          <div className="cul-route-line">
            <span className="cul-place">{p.origin}</span>
            <span className="cul-arrow" aria-hidden="true">→</span>
            <span className="cul-place">{p.dest}</span>
          </div>
          <dl className="cul-kv">
            <div><dt>产地价</dt><dd>{p.fromPrice}</dd></div>
            <div><dt>销地价</dt><dd>{p.toPrice}</dd></div>
            <div><dt>体积与保存</dt><dd>{p.bulk}</dd></div>
            <div><dt>主要风险</dt><dd>{p.risk}</dd></div>
          </dl>
          <p className="cul-note">{p.note}</p>
          {p.source && <p className="tiny muted">出处：{p.source}</p>}
        </div>
      ))}
    </>
  )
}

function RouteList() {
  return (
    <>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div className="section-title">贸易路线</div>
          <span className="tiny muted">{cultureRoutes.length} 条</span>
        </div>
        <p className="setting-desc mt8">
          里程与耗时都按<strong>单程、含交易等待</strong>估算；季节窗口决定一年能跑几趟。
          没有一条路线需要你从头走到尾——分段接力才是常态。
        </p>
      </div>
      {cultureRoutes.map((r) => (
        <div key={r.id} className="card cul-record">
          <div className="cul-record-head">
            <b>{r.name}</b>
            <span className="chip chip-accent">约 {r.km.toLocaleString('zh-CN')} km</span>
            <span className="chip">{r.days}</span>
          </div>
          <div className="cul-route-line">
            <span className="cul-place">{r.origin}</span>
            <span className="cul-arrow" aria-hidden="true">→</span>
            <span className="cul-place">{r.dest}</span>
          </div>
          <dl className="cul-kv">
            <div><dt>季节窗口</dt><dd>{r.season}</dd></div>
            <div><dt>主要货</dt><dd>{r.goods}</dd></div>
            <div><dt>主要风险</dt><dd>{r.risk}</dd></div>
          </dl>
          <p className="cul-note">{r.note}</p>
          {r.source && <p className="tiny muted">出处：{r.source}</p>}
        </div>
      ))}
    </>
  )
}

export function CulturePage({
  filter,
  onFilterChange,
  onSelect,
  onFirst,
}: {
  filter: CultureFilterState
  onFilterChange: (f: CultureFilterState) => void
  onSelect: (id: string) => void
  /** 跳到首要条目 */
  onFirst: (id: string) => void
}) {
  const counts = useMemo(() => cultureCounts(), [])

  const filtered = useMemo(() => {
    const q = filter.q.trim().toLowerCase()
    return cultureGuides.filter((g) => {
      if (filter.category !== 'all' && g.category !== filter.category) return false
      if (!q) return true
      return (
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        cultureCategoryName(g.category).includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q)) ||
        g.scene.toLowerCase().includes(q)
      )
    })
  }, [filter])

  const [expandedId, setExpandedId] = useState<string | null>(null)
  const expanded = expandedId ? cultureGuides.find((g) => g.id === expandedId) ?? null : null

  useEffect(() => {
    if (!expandedId) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setExpandedId(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expandedId])

  const filtering = filter.category !== 'all' || filter.q.trim() !== ''
  const clear = () => onFilterChange({ ...filter, category: 'all', q: '' })
  const groups = cultureCategories
    .map((c) => ({ category: c, items: filtered.filter((g) => g.category === c.id) }))
    .filter((grp) => grp.items.length > 0)

  const viewItems = VIEWS.map((v) => ({
    ...v,
    count:
      v.id === 'list' ? cultureGuides.length
        : v.id === 'money' ? cultureMoney.length
          : v.id === 'prices' ? culturePrices.length
            : cultureRoutes.length,
  }))

  return (
    <>
      <div className="card card-emphasis cul-hero">
        <div className="kb-hero-head">
          <span className="kb-hero-mark cul-hero-mark" aria-hidden="true">商</span>
          <div>
            <div className="setting-label">文化经商</div>
            <p className="setting-desc mt4">{cultureNote}</p>
          </div>
        </div>
        <div className="survival-chain" role="group" aria-label="文化经商落地顺序">
          {CULTURE_CHAIN.map((step, i) => (
            <span key={step} className="survival-chain-item">
              <span className="survival-chain-step">{step}</span>
              {i < CULTURE_CHAIN.length - 1 && <span className="survival-chain-arrow" aria-hidden="true">→</span>}
            </span>
          ))}
        </div>
        <div className="row-wrap mt8">
          <span className="chip chip-accent">{cultureCategories.length} 门类 · {cultureGuides.length} 篇</span>
          <span className="chip">币制 {cultureMoney.length} 条</span>
          <span className="chip">价差 {culturePrices.length} 类</span>
          <span className="chip">路线 {cultureRoutes.length} 条</span>
        </div>
        <button className="link-btn mt8" onClick={() => onFirst('jian-guan')}>
          先看《见官与跪拜》 →
        </button>
      </div>

      <SegmentedControl
        idPrefix="culture"
        label="文化经商视图"
        value={filter.view}
        onChange={(v) => onFilterChange({ ...filter, view: v as CultureFilterState['view'] })}
        items={viewItems}
      />

      <SegmentedPanel idPrefix="culture" active={filter.view}>
        {filter.view === 'list' && (
          <>
            <div className="filter-bar">
              <div className="filter-chips tech-filters" role="group" aria-label="文化经商门类筛选">
                <button
                  className="chip chip-btn"
                  aria-pressed={filter.category === 'all'}
                  onClick={() => onFilterChange({ ...filter, category: 'all' })}
                >
                  全部
                  <span className="seg-count">{cultureGuides.length}</span>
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
                  aria-label="按名称、门类、标签、场景检索文化经商"
                />
              </div>
              <div className="count-row">
                <span>
                  {cultureGuides.length} 篇{filtering ? ` · 筛选后 ${filtered.length} 篇` : ''}
                </span>
                {filtering && <button className="link-btn" onClick={clear}>清除筛选</button>}
              </div>
            </div>

            {groups.map(({ category, items }) => (
              <section key={category.id} className="tech-group">
                <CategoryHead category={category} count={items.length} />
                <ul className="gf-list">
                  {items.map((g) => (
                    <CultureCard key={g.id} g={g} onSelect={onSelect} onExpand={setExpandedId} />
                  ))}
                </ul>
              </section>
            ))}

            {filtered.length === 0 && (
              <div className="empty">
                <span>没有匹配的文化经商条目</span>
                <button className="btn btn-ghost" onClick={clear}>清除筛选</button>
              </div>
            )}
          </>
        )}

        {filter.view === 'money' && <MoneyList />}
        {filter.view === 'prices' && <PriceList />}
        {filter.view === 'routes' && <RouteList />}
      </SegmentedPanel>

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
              <span className="gf-pop-label">{cultureCategoryName(expanded.category)} · 适用场景</span>
              <p>{expanded.scene}</p>
            </div>
            {expanded.sections[0] && (
              <div className="gf-pop-block">
                <span className="gf-pop-label">{expanded.sections[0].heading}</span>
                <p>{expanded.sections[0].body}</p>
              </div>
            )}
            <div className="gf-pop-stats">
              <span className="gf-stat">紧要<b>{stars(expanded.priority)}</b></span>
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

      <div className="card">
        <p className="map-note">{cultureMarketNote}</p>
        <p className="tiny muted mt8">
          资料：{[...cultureSources, ...cultureMarketSources].join('；')}
        </p>
      </div>
    </>
  )
}

export function CultureDetail({
  id,
  onBack,
  onCulture,
}: {
  id: string
  onBack: () => void
  onCulture: (id: string) => void
}) {
  const g = getCulture(id)
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({})
  const [active, setActive] = useState(0)
  const [progress, setProgress] = useState(0)

  const POS_KEY = `czzn.cul.pos.${id}`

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
    const els = g.sections.map((_, i) => document.getElementById(`cul-sec-${i}`)).filter((el): el is HTMLElement => el !== null)
    if (els.length === 0) return
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(Number(visible[0].target.id.replace('cul-sec-', '')))
      },
      { rootMargin: '-140px 0px -55% 0px', threshold: 0 },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [g])

  if (!g) {
    return (
      <div className="empty">
        <span>未找到该文化经商条目</span>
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
    document.getElementById(`cul-sec-${i}`)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }

  const related = cultureGuides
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
            <span className="chip chip-accent">{cultureCategoryName(g.category)}</span>
            <span className="chip">紧要 {stars(g.priority)}</span>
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
            <section key={s.heading} id={`cul-sec-${i}`} className={`gf-section sec-${tone}${isCollapsed ? ' collapsed' : ''}`}>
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
          <p className="tiny muted mt4">{cultureCategoryName(g.category)} · 先看紧要度高的：</p>
          <div className="row-wrap mt8">
            {cultureGuides
              .filter((x) => x.category === g.category && x.id !== g.id)
              .sort((a, b) => b.priority - a.priority)
              .slice(0, 4)
              .map((x) => (
                <button
                  key={x.id}
                  className="chip chip-btn"
                  data-focus-key={`culture-${x.id}`}
                  onClick={() => onCulture(x.id)}
                >
                  {x.title}
                </button>
              ))}
          </div>
        </div>
        <div className="card">
          <p className="map-note">
            价格、汇率、里程、税率都是史料区间与数量级，不是报价单。真实交易请按当地当季米价与工钱重新折算；
            涉及专卖品（盐、铁、茶、硝）与跨境贸易时，先弄清当代法令。
          </p>
        </div>
        {related.length > 0 && (
          <>
            <div className="section-title">相关条目</div>
            {related.map((r) => (
              <button
                key={r.id}
                className="card card-tap gf-card"
                data-focus-key={`culture-${r.id}`}
                onClick={() => onCulture(r.id)}
              >
                <div className="gf-title" style={{ fontSize: 14 }}>{r.title}</div>
                <div className="gf-sub">{r.subtitle}</div>
                <div className="row-wrap">
                  <span className="chip">{cultureCategoryName(r.category)}</span>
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

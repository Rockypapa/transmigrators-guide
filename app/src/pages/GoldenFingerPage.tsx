import { useEffect, useMemo, useState } from 'react'
import { Markdown } from '../components/Markdown'
import { KnowledgeGraph } from '../components/KnowledgeGraph'
import { TechDrawing } from '../components/TechDrawing'
import {
  domainName,
  drawingFor,
  getGoldenFinger,
  getTechCatalogItem,
  goldenFingers,
  kEdges,
  kNodes,
  prereqsForGf,
  stars,
  techCatalog,
  techCatalogMeta,
  techCounts,
  techDependents,
  techDomains,
  techDrawings,
  techFeasibility,
  techFeasibilityDef,
  techFeasibilityName,
  techNote,
  techPrereqItems,
} from '../data/access'
import type { TechCatalogItem, TechDomain, TechFeasibility } from '../data/access'
import { IconChevD, IconSearch } from '../components/Layout'
import { prefersReducedMotion } from '../motion'
import type { GoldenFilterState } from '../App'

const SECTION_TONE: { re: RegExp; tone: 'red' | 'teal' | 'accent' }[] = [
  { re: /风险|失败|排查|安全/, tone: 'red' },
  { re: /变现|利润|材料/, tone: 'teal' },
]

function toneOf(heading: string): 'red' | 'teal' | 'accent' {
  return SECTION_TONE.find((t) => t.re.test(heading))?.tone ?? 'accent'
}

/** 可行性 → chip 配色：红色只留给「需工业基础 / 仅参考」 */
function feasChipClass(f: TechFeasibility): string {
  if (f === 'hand') return 'chip-teal'
  if (f === 'workshop') return ''
  if (f === 'workshop-plus') return 'chip-accent'
  return 'chip-red'
}

const DIFFICULTY_LABEL = ['', '入门', '简易', '中等', '困难', '工业门槛']
const DIFFICULTY_DESC = [
  '',
  '一人、常见原料，几天到几周即可完成。',
  '需要专用工具、模具或小窑，1-3 人协作。',
  '需要稳定原料与专业工序，数周到数月。',
  '需要多工种协作与较大设备，数月到数年。',
  '多数需要工业基础或完整现代体系；先看可行性标签，不要硬上。',
]

/* ---------- 列表卡：统一目录条目（详解 / 科技节点） ---------- */

function CatalogCard({
  item,
  onOpenEntry,
  onOpenNode,
}: {
  item: TechCatalogItem
  onOpenEntry: (id: string) => void
  onOpenNode: (id: string) => void
}) {
  const isEntry = item.kind === 'entry'
  return (
    <li className={`gf-item${item.feasibility === 'reference' ? ' tech-card-ref' : ''}`}>
      <button
        className="card card-tap gf-card gf-card--auto tech-card"
        data-focus-key={isEntry ? `golden-${item.id}` : `technode-${item.id}`}
        onClick={() => (isEntry && item.entryId ? onOpenEntry(item.entryId) : onOpenNode(item.id))}
      >
        <div className="gf-title-row">
          <div className="gf-title">{item.name}</div>
          {isEntry && <span className="gf-flag">详解</span>}
          {item.hasDrawing && <span className="gf-flag">图纸</span>}
          {item.feasibility === 'reference' && <span className="gf-flag gf-flag-ref">仅参考</span>}
        </div>
        <div className="gf-era" title={item.era}>{item.era}</div>
        <p className="gf-sub tech-card-sub">{item.summary}</p>
        <div className="gf-stats">
          <span className="gf-stat">难度<b>{stars(item.difficulty)}</b></span>
          <span className="gf-stat">门类<b>{domainName(item.domain)}</b></span>
          {isEntry && item.profit != null && <span className="gf-stat">利润<b>{stars(item.profit)}</b></span>}
        </div>
        <div className="row-wrap tech-card-tags">
          <span className={`chip ${feasChipClass(item.feasibility)}`}>{techFeasibilityName(item.feasibility)}</span>
          {item.tags.slice(0, 3).map((t) => (
            <span key={t} className="chip">{t}</span>
          ))}
        </div>
      </button>
    </li>
  )
}

/** 板块标题：单字印章 + 名称 + 条目数 + 一句话说明 */
function DomainHead({ domain, count }: { domain: TechDomain; count: number }) {
  return (
    <div className="domain-head">
      <span className="domain-mark" aria-hidden="true">{domain.mark}</span>
      <span className="domain-name">{domain.name}</span>
      <span className="domain-count">{count} 项</span>
      <p className="domain-desc">{domain.desc}</p>
    </div>
  )
}

/** 难度分组标题：数字印章 + 难度档 + 条目数 */
function DifficultyHead({ level, count }: { level: number; count: number }) {
  return (
    <div className="domain-head">
      <span className="domain-mark" aria-hidden="true">{level}</span>
      <span className="domain-name">难度 {level} · {DIFFICULTY_LABEL[level]}</span>
      <span className="domain-count">{count} 项</span>
      <p className="domain-desc">{DIFFICULTY_DESC[level]}</p>
    </div>
  )
}

export function GoldenFingerPage({
  filter,
  onFilterChange,
  onSelect,
  onSelectNode,
  view,
  onViewChange,
  kgFocusId,
  onKgFocusConsumed,
}: {
  filter: GoldenFilterState
  onFilterChange: (f: GoldenFilterState) => void
  onSelect: (id: string) => void
  /** 打开科技树节点详情 */
  onSelectNode: (id: string) => void
  /** 科技 tab 内视图：总目录 / 知识图谱 */
  view: 'list' | 'graph'
  onViewChange: (v: 'list' | 'graph') => void
  /** 外部请求聚焦的图谱节点（来自条目详情页） */
  kgFocusId: string | null
  onKgFocusConsumed: () => void
}) {
  const counts = useMemo(() => techCounts(), [])

  const filtered = useMemo(() => {
    const q = filter.q.trim().toLowerCase()
    return techCatalog.filter((item) => {
      if (filter.domain !== 'all' && item.domain !== filter.domain) return false
      if (filter.feasibility !== 'all' && item.feasibility !== filter.feasibility) return false
      if (filter.drawingOnly && !item.hasDrawing) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        domainName(item.domain).includes(q) ||
        item.era.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q)) ||
        (item.caution ?? '').toLowerCase().includes(q)
      )
    })
  }, [filter])

  if (view === 'graph') {
    return (
      <>
        <div className="segmented mode-switch" role="tablist" aria-label="科技板块视图">
          <button role="tab" aria-selected={false} className="segmented-btn" onClick={() => onViewChange('list')}>科技总目录</button>
          <button role="tab" aria-selected={true} className="segmented-btn" onClick={() => onViewChange('graph')}>知识图谱</button>
        </div>
        <KnowledgeGraph
          focusId={kgFocusId}
          onFocusConsumed={onKgFocusConsumed}
          onOpenGolden={(id) => { onViewChange('list'); onSelect(id) }}
        />
        <p className="map-note mt8">
          图谱展示 {kNodes.length} 个前置知识节点 / {kEdges.length} 条关系；M5 科技树里程碑与「仅参考」技术请在「科技总目录」查看。
        </p>
      </>
    )
  }

  const filtering = filter.domain !== 'all' || filter.feasibility !== 'all' || filter.drawingOnly || filter.q.trim() !== ''
  const clear = () => onFilterChange({ ...filter, domain: 'all', feasibility: 'all', drawingOnly: false, q: '' })
  const sort = filter.sort ?? 'domain'

  const domainGroups = techDomains
    .map((d) => ({ domain: d, items: filtered.filter((x) => x.domain === d.id) }))
    .filter((grp) => grp.items.length > 0)
  const difficultyGroups = [1, 2, 3, 4, 5]
    .map((level) => ({ level, items: filtered.filter((x) => x.difficulty === level) }))
    .filter((grp) => grp.items.length > 0)

  return (
    <>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div className="setting-label">科技总目录</div>
          <span className="tiny muted">{techDomains.length} 个门类 · {techCatalogMeta.total} 项</span>
        </div>
        <p className="setting-desc mt8">{techNote}</p>
        <div className="row-wrap mt8">
          <span className="chip chip-accent">详解 {techCatalogMeta.entries} 篇</span>
          <span className="chip">科技节点 {techCatalogMeta.nodes} 个</span>
          <span className="chip">图纸 {techDrawings.length} 张</span>
          <span className="chip">知识图谱 {kNodes.length} 节点</span>
        </div>
      </div>

      <div className="card tech-reality">
        <div className="row">
          <span className="tech-reality-mark" aria-hidden="true">!</span>
          <div className="setting-label">先看可行性，再动手</div>
        </div>
        <p className="setting-desc mt8">
          <b>徒手 / 作坊 / 工场</b> 是普通穿越者可以尝试的范围；<b>需工业基础</b> 只能依托已有工业或长期建设；
          <b>仅作参考</b> 表示需要完整现代工业体系——芯片、计算机、合成氨这类东西，普通人无法徒手复现，
          本目录只讲原理、时间线与前置条件。
        </p>
        <div className="row-wrap mt8">
          {techFeasibility.map((f) => (
            <span key={f.id} className={`chip ${feasChipClass(f.id)}`}>
              {f.name} <span className="seg-count">{techCatalogMeta.feasibility[f.id] ?? 0}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="segmented mode-switch mt8" role="tablist" aria-label="科技板块视图">
        <button role="tab" aria-selected={true} className="segmented-btn" onClick={() => onViewChange('list')}>科技总目录</button>
        <button role="tab" aria-selected={false} className="segmented-btn" onClick={() => onViewChange('graph')}>
          知识图谱
        </button>
      </div>

      <div className="filter-bar">
        <div className="filter-chips tech-filters" role="group" aria-label="门类筛选">
          <button
            className="chip chip-btn"
            aria-pressed={filter.domain === 'all'}
            onClick={() => onFilterChange({ ...filter, domain: 'all' })}
          >
            全部门类
            <span className="seg-count">{techCatalogMeta.total}</span>
          </button>
          {counts.map(({ domain, count }) => (
            <button
              key={domain.id}
              className="chip chip-btn"
              aria-pressed={filter.domain === domain.id}
              onClick={() => onFilterChange({ ...filter, domain: filter.domain === domain.id ? 'all' : domain.id })}
            >
              {domain.name}
              <span className="seg-count">{count}</span>
            </button>
          ))}
        </div>

        <div className="filter-chips tech-filters" role="group" aria-label="可行性筛选">
          <button
            className="chip chip-btn"
            aria-pressed={filter.feasibility === 'all'}
            onClick={() => onFilterChange({ ...filter, feasibility: 'all' })}
          >
            可行性：全部
          </button>
          {techFeasibility.map((f) => (
            <button
              key={f.id}
              className="chip chip-btn"
              aria-pressed={filter.feasibility === f.id}
              onClick={() => onFilterChange({ ...filter, feasibility: filter.feasibility === f.id ? 'all' : f.id })}
            >
              {f.name}
              <span className="seg-count">{techCatalogMeta.feasibility[f.id] ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="filter-chips tech-filters" role="group" aria-label="图纸筛选">
          <button
            className="chip chip-btn"
            aria-pressed={filter.drawingOnly}
            onClick={() => onFilterChange({ ...filter, drawingOnly: !filter.drawingOnly })}
          >
            只看有图纸
            <span className="seg-count">{techDrawings.length}</span>
          </button>
        </div>

        <div className="filter-input">
          <IconSearch />
          <input
            value={filter.q}
            onChange={(e) => onFilterChange({ ...filter, q: e.target.value })}
            placeholder="页内检索：名称 / 门类 / 标签 / 时代 / 能力边界"
            aria-label="按名称、门类、标签、时代检索科技目录"
          />
        </div>

        <div className="count-row">
          <span>
            {filtered.length} 项{filtering ? ` / 共 ${techCatalogMeta.total} 项` : ''}
          </span>
          <div className="row" style={{ gap: 6 }}>
            <button
              className="chip chip-btn"
              aria-pressed={sort === 'domain'}
              onClick={() => onFilterChange({ ...filter, sort: 'domain' })}
            >
              按门类
            </button>
            <button
              className="chip chip-btn"
              aria-pressed={sort === 'difficulty'}
              onClick={() => onFilterChange({ ...filter, sort: 'difficulty' })}
            >
              按难度
            </button>
            {filtering && <button className="link-btn" onClick={clear}>清除筛选</button>}
          </div>
        </div>
      </div>

      {sort === 'domain'
        ? domainGroups.map(({ domain, items }) => (
            <section key={domain.id} className="tech-group">
              <DomainHead domain={domain} count={items.length} />
              <ul className="gf-list">
                {items.map((item) => (
                  <CatalogCard key={item.id} item={item} onOpenEntry={onSelect} onOpenNode={onSelectNode} />
                ))}
              </ul>
            </section>
          ))
        : difficultyGroups.map(({ level, items }) => (
            <section key={level} className="tech-group">
              <DifficultyHead level={level} count={items.length} />
              <ul className="gf-list">
                {items.map((item) => (
                  <CatalogCard key={item.id} item={item} onOpenEntry={onSelect} onOpenNode={onSelectNode} />
                ))}
              </ul>
            </section>
          ))}

      {filtered.length === 0 && (
        <div className="empty">
          <span>没有匹配的科技条目</span>
          <button className="btn btn-ghost" onClick={clear}>清除筛选</button>
        </div>
      )}
    </>
  )
}

/* ---------- 科技树节点详情 ---------- */

function NodeList({
  title,
  items,
  ordered,
  danger,
  note,
}: {
  title: string
  items: string[]
  ordered?: boolean
  danger?: boolean
  note?: string
}) {
  return (
    <section className="card">
      <h3 className={`tech-node-h${danger ? ' tech-node-h-danger' : ''}`}>{title}</h3>
      {note && <p className="tiny muted mt4">{note}</p>}
      {ordered ? (
        <ol className={`tech-node-list${danger ? ' tech-node-danger' : ''}`}>
          {items.map((x, i) => <li key={i}>{x}</li>)}
        </ol>
      ) : (
        <ul className={`tech-node-list${danger ? ' tech-node-danger' : ''}`}>
          {items.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      )}
    </section>
  )
}

export function TechNodeDetail({
  id,
  onBack,
  onSelectNode,
  onSelectEntry,
  onOpenKnowledge,
}: {
  id: string
  onBack: () => void
  onSelectNode: (id: string) => void
  onSelectEntry: (id: string) => void
  onOpenKnowledge: (nodeId: string) => void
}) {
  const item = getTechCatalogItem(id)
  if (!item || item.kind !== 'node') {
    return (
      <div className="empty">
        <span>未找到该科技节点</span>
        <button className="btn btn-ghost" onClick={onBack}>返回</button>
      </div>
    )
  }

  const prereqs = techPrereqItems(id)
  const dependents = techDependents(id)
  const drawing = drawingFor(item.id)
  const feas = techFeasibilityDef(item.feasibility)
  const related = techCatalog
    .filter((x) => x.id !== id && x.domain === item.domain)
    .sort((a, b) => Math.abs(a.difficulty - item.difficulty) - Math.abs(b.difficulty - item.difficulty))
    .slice(0, 4)
  const open = (x: TechCatalogItem) => {
    if (x.kind === 'entry' && x.entryId) onSelectEntry(x.entryId)
    else onSelectNode(x.id)
  }

  return (
    <div className="detail-cols with-related">
      <aside className="detail-aside">
        <div className="card">
          <div className="gf-title">{item.name}</div>
          <div className="gf-sub mt4">{item.subtitle}</div>
          <div className="row-wrap mt8">
            <span className="chip chip-accent">{domainName(item.domain)}</span>
            <span className="chip">难度 {stars(item.difficulty)}</span>
            <span className={`chip ${feasChipClass(item.feasibility)}`}>{techFeasibilityName(item.feasibility)}</span>
            {drawing && <span className="chip">附设计图纸</span>}
          </div>
          <div className="tiny muted mt8">{item.era}</div>
          {item.source && <div className="tiny muted mt8">出处：{item.source}</div>}
          {item.tags.length > 0 && (
            <div className="row-wrap mt8">
              {item.tags.map((t) => <span key={t} className="chip">{t}</span>)}
            </div>
          )}
          {feas && <p className="setting-desc mt8">{feas.desc}</p>}
        </div>

        <div className="card">
          <div className="section-title">阅读提示</div>
          <p className="tiny muted mt4">
            节点详情是「这项技术怎么做 / 为什么做不了」的速查卡；八节长文详解请从同门类或前置节点进入。
          </p>
        </div>
      </aside>

      <div className="detail-main">
        {item.caution && (
          <section className={`card tech-caution${item.feasibility === 'reference' ? ' tech-caution-ref' : ''}`}>
            <div className="row">
              <span className="tech-caution-mark" aria-hidden="true">!</span>
              <strong>能力边界</strong>
            </div>
            <p className="mt8">{item.caution}</p>
          </section>
        )}

        <section className="card">
          <h3 className="tech-node-h">一句话</h3>
          <p className="tech-node-p">{item.summary}</p>
        </section>

        {drawing && (
          <section className="card">
            <h3 className="tech-node-h">设计图纸</h3>
            <TechDrawing d={drawing} />
          </section>
        )}

        {item.obtain.length > 0 && <NodeList title="就地取材 · 替代方案" items={item.obtain} ordered />}
        {item.steps.length > 0 && (
          <NodeList
            title={item.feasibility === 'industrial' ? '工艺概览 · 理解门槛' : '制作步骤'}
            items={item.steps}
            ordered
            note={
              item.feasibility === 'industrial'
                ? '以下流程只用于理解工艺门槛与前置条件；普通穿越者无法小规模复现，不要照此尝试。'
                : undefined
            }
          />
        )}
        {item.params.length > 0 && <NodeList title="关键参数" items={item.params} />}
        {item.risks.length > 0 && <NodeList title="风险与失败排查" items={item.risks} danger />}

        {item.feasibility === 'reference' && item.steps.length === 0 && (
          <section className="card">
            <h3 className="tech-node-h">为什么不给制作路径</h3>
            <p className="tech-node-p">
              这个节点需要完整现代工业体系，已经超出普通穿越者的能力边界。列出它，是为了让你理解技术从哪来、需要什么前置，
              而不是鼓励尝试。
            </p>
          </section>
        )}
      </div>

      <aside className="detail-related">
        {prereqs.length > 0 && (
          <div className="card">
            <div className="section-title">前置节点（{prereqs.length}）</div>
            <p className="tiny muted mt4">不会这些，这项技术免谈。点节点看详情：</p>
            <div className="row-wrap mt8">
              {prereqs.map((x) => (
                <button key={x.id} className="chip chip-btn chip-accent" onClick={() => open(x)}>
                  {x.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {dependents.length > 0 && (
          <div className="card">
            <div className="section-title">后续应用（{dependents.length}）</div>
            <div className="row-wrap mt8">
              {dependents.slice(0, 10).map((x) => (
                <button key={x.id} className="chip chip-btn" onClick={() => open(x)}>
                  {x.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {item.kgId && (
          <div className="card">
            <p className="map-note">这个节点在前置知识图谱里有完整的关系网与就地取材方案。</p>
            <button className="btn btn-ghost mt8" onClick={() => onOpenKnowledge(item.kgId!)}>
              在知识图谱中查看
            </button>
          </div>
        )}

        <div className="card">
          <p className="map-note">
            科技节点内容为穿越生存知识整理；涉及高温、火药、电与化学的部分仅供科普，请勿在无防护条件下尝试。
          </p>
        </div>

        {related.length > 0 && (
          <>
            <div className="section-title">同门类技术</div>
            {related.map((x) => (
              <button key={x.id} className="card card-tap" onClick={() => open(x)}>
                <div className="gf-title" style={{ fontSize: 14 }}>{x.name}</div>
                <div className="gf-sub">{x.summary}</div>
                <div className="row-wrap">
                  <span className="chip">{stars(x.difficulty)}</span>
                  <span className={`chip ${feasChipClass(x.feasibility)}`}>{techFeasibilityName(x.feasibility)}</span>
                </div>
              </button>
            ))}
          </>
        )}
      </aside>
    </div>
  )
}

/* ---------- 详解详情：长文阅读三件套（目录锚点 / 进度条 / 位置恢复） ---------- */

export function GoldenFingerDetail({
  id,
  onBack,
  onGolden,
  onOpenKnowledge,
}: {
  id: string
  onBack: () => void
  onGolden: (id: string) => void
  /** 打开知识图谱并聚焦节点 */
  onOpenKnowledge: (nodeId: string) => void
}) {
  const g = getGoldenFinger(id)
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({})
  const [active, setActive] = useState(0)
  const [progress, setProgress] = useState(0)

  const POS_KEY = `czzn.gf.pos.${id}`

  /* 阅读进度：scroll 驱动 transform scaleX（rAF 节流） */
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

  /* 位置恢复：localStorage 记 scrollTop */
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

  /* 目录高亮：IntersectionObserver 跟踪当前章节 */
  useEffect(() => {
    if (!g) return
    const els = [
      document.getElementById('gf-sec--1'),
      ...g.sections.map((_, i) => document.getElementById(`gf-sec-${i}`)),
    ].filter((el): el is HTMLElement => el !== null)
    if (els.length === 0) return
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) {
          const idx = Number(visible[0].target.id.replace('gf-sec-', ''))
          setActive(idx)
        }
      },
      { rootMargin: '-140px 0px -55% 0px', threshold: 0 },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [g])

  if (!g) {
    return (
      <div className="empty">
        <span>未找到该条目</span>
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
    const el = document.getElementById(`gf-sec-${i}`)
    el?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }

  /* 图纸在正文之前，自成一个锚点（不参与章节序号） */
  const scrollToDrawing = () => {
    setActive(-1)
    document.getElementById('gf-sec--1')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }

  /* 相关推荐：同门类或 tags 重叠 ≥1，≤3 篇 */
  const related = goldenFingers
    .filter((x) => x.id !== g.id)
    .map((x) => ({
      x,
      overlap: (x.domain === g.domain ? 1 : 0) + x.tags.filter((t) => g.tags.includes(t)).length,
    }))
    .filter((r) => r.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, 3)
    .map((r) => r.x)

  /* 前置知识：图谱中指向本篇的 prereq/tool 节点 */
  const prereqs = prereqsForGf(g.id)

  /* 器具类条目附设计图纸（没有图纸的条目这一段不渲染） */
  const drawing = drawingFor(g.id)

  return (
    <div className="detail-cols with-related">
      <aside className="detail-aside">
        <div className="card">
          <div className="gf-title">{g.title}</div>
          <div className="gf-sub mt4">{g.subtitle}</div>
          <div className="row-wrap mt8">
            <span className="chip chip-accent">{domainName(g.domain)}</span>
            <span className="chip">难度 {stars(g.difficulty)}</span>
            <span className={`chip ${feasChipClass(g.feasibility)}`}>{techFeasibilityName(g.feasibility)}</span>
            <span className="chip chip-teal">利润 {stars(g.profit)}</span>
            <span className="chip chip-red">风险 {stars(g.risk)}</span>
            {drawing && <span className="chip">附设计图纸</span>}
          </div>
          <div className="tiny muted mt8">{g.era}</div>
          <div className="row-wrap mt8">
            {g.tags.map((t) => (
              <span key={t} className="chip">{t}</span>
            ))}
          </div>
        </div>

        <div className="toc-sticky">
          <div className="toc-chips" role="group" aria-label="章节目录">
            {drawing && (
              <button
                className="toc-chip"
                aria-current={active === -1 ? 'true' : undefined}
                onClick={scrollToDrawing}
              >
                设计图纸
              </button>
            )}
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
            <span className="tiny muted">
              {active < 0 ? '设计图纸' : `${active + 1} / ${g.sections.length} 章`}
            </span>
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
        {drawing && (
          <section id="gf-sec--1" className="gf-section sec-accent">
            <div className="gf-section-head">
              <h3>设计图纸</h3>
            </div>
            <TechDrawing d={drawing} />
          </section>
        )}
        {g.sections.map((s, i) => {
          const isCollapsed = collapsed[i] === true
          const tone = toneOf(s.heading)
          return (
            <section key={s.heading} id={`gf-sec-${i}`} className={`gf-section sec-${tone}${isCollapsed ? ' collapsed' : ''}`}>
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
        {prereqs.length > 0 && (
          <div className="card">
            <div className="section-title">前置知识（{prereqs.length}）</div>
            <p className="tiny muted mt4">不会这些，这项技术免谈。点节点进图谱看就地取材方案：</p>
            <div className="row-wrap mt8">
              {prereqs.map((n) => (
                <button
                  key={n.id}
                  className="chip chip-btn chip-accent"
                  data-focus-key={`knode-${n.id}`}
                  onClick={() => onOpenKnowledge(n.id)}
                >
                  {n.name}
                </button>
              ))}
            </div>
            <button
              className="btn btn-ghost mt8"
              onClick={() => onOpenKnowledge(g.id)}
            >
              查看完整知识图谱
            </button>
          </div>
        )}
        <div className="card">
          <p className="map-note">
            条目内容为穿越生存知识整理，涉及医药与危险工艺的部分仅供科普参考。真实历史落地请配合 M2 时间线核实年代与地域。
          </p>
        </div>
        {related.length > 0 && (
          <>
            <div className="section-title">相关技术</div>
            {related.map((r) => (
              <button
                key={r.id}
                className="card card-tap gf-card"
                data-focus-key={`golden-${r.id}`}
                onClick={() => onGolden(r.id)}
              >
                <div className="gf-title" style={{ fontSize: 14 }}>{r.title}</div>
                <div className="gf-sub">{r.subtitle}</div>
                <div className="row-wrap">
                  <span className="chip">{domainName(r.domain)}</span>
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

import { useMemo, useState } from 'react'
import {
  continentName,
  continents,
  fmtRange,
  fmtYear,
  findEraByYear,
  getEra,
  getPolity,
  polities,
  polityTypeName,
  regionName,
  timelineMeta,
} from '../data/access'
import { IconGlobe, IconSearch, SegmentedControl, SegmentedPanel } from '../components/Layout'
import type { Dynasty, Monarch } from '../data/access'
import type { TimelineFilterState } from '../App'

/** 年代快捷跳转：把滑块移到该区间（不改变地区筛选） */
const PERIOD_PRESETS: { id: string; label: string; from: number; to: number }[] = [
  { id: 'all', label: '全部时段', from: timelineMeta.range.start, to: timelineMeta.range.end },
  { id: 'ancient', label: '上古', from: -3500, to: -500 },
  { id: 'classical', label: '古典', from: -500, to: 500 },
  { id: 'medieval', label: '中世纪', from: 500, to: 1500 },
  { id: 'early-modern', label: '近代', from: 1500, to: 1800 },
  { id: 'modern', label: '现代', from: 1800, to: 2000 },
]

function rangePct(v: number, min: number, max: number): number {
  return ((v - min) / (max - min)) * 100
}

function DualRange({
  min,
  max,
  step,
  from,
  to,
  onChange,
}: {
  min: number
  max: number
  step: number
  from: number
  to: number
  onChange: (from: number, to: number) => void
}) {
  return (
    <div className="range-wrap">
      <div className="range-readout">
        <span>{fmtYear(from)}</span>
        <span className="range-sep">至</span>
        <span>{fmtYear(to)}</span>
      </div>
      <div className="range">
        <div className="range-track" aria-hidden="true">
          <div
            className="range-fill"
            style={{ left: `${rangePct(from, min, max)}%`, right: `${100 - rangePct(to, min, max)}%` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={from}
          aria-label="起始年代"
          onChange={(e) => onChange(Math.min(Number(e.target.value), to), to)}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={to}
          aria-label="结束年代"
          onChange={(e) => onChange(from, Math.max(Number(e.target.value), from))}
        />
      </div>
    </div>
  )
}

export function TimelinePage({
  filter,
  onFilterChange,
  onSelect,
}: {
  filter: TimelineFilterState
  onFilterChange: (f: TimelineFilterState) => void
  onSelect: (id: string) => void
}) {
  const activeContinent = continents.find((c) => c.id === filter.continent)
  const regionOptions = activeContinent?.regions ?? []

  const visible = useMemo(() => {
    const q = filter.q.trim().toLowerCase()
    return polities.filter((p) => {
      if (filter.continent !== 'all' && p.continent !== filter.continent) return false
      if (filter.region !== 'all' && p.region !== filter.region) return false
      /* 与所选年代区间有交集即保留（政权存续跨越区间边界也算） */
      if (p.end < filter.from || p.start > filter.to) return false
      if (!q) return true
      const haystack = [
        p.name,
        p.fullName ?? '',
        p.nameEn ?? '',
        (p.aliases ?? []).join(' '),
        p.capital,
        p.founder,
        p.royal ?? '',
        p.summary,
        ...p.monarchs.map((m) => `${m.title ?? ''} ${m.name} ${(m.eraNames ?? []).map((e) => e.name).join(' ')}`),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [filter])

  /** 按「大洲 → 子区域」分组；选中大洲时按子区域分组，否则按大洲分组 */
  const groupMap = new Map<string, { key: string; label: string; items: Dynasty[] }>()
  for (const p of visible) {
    const key = filter.continent === 'all' ? p.continent : p.region
    const label =
      filter.continent === 'all' ? continentName(p.continent) : regionName(p.continent, p.region)
    if (!groupMap.has(key)) groupMap.set(key, { key, label, items: [] })
    groupMap.get(key)!.items.push(p)
  }
  const order = filter.continent === 'all' ? continents.map((c) => c.id) : regionOptions.map((r) => r.id)
  const groups = [...groupMap.values()].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))

  const filtering =
    filter.continent !== 'all' ||
    filter.region !== 'all' ||
    filter.q.trim() !== '' ||
    filter.from !== timelineMeta.range.start ||
    filter.to !== timelineMeta.range.end
  const clear = () =>
    onFilterChange({
      continent: 'all',
      region: 'all',
      q: '',
      from: timelineMeta.range.start,
      to: timelineMeta.range.end,
    })

  return (
    <>
      <div className="card">
        <div className="setting-label">{timelineMeta.name}</div>
        <p className="setting-desc mt8">{timelineMeta.note}</p>
        <div className="count-row mt8">
          <span>
            {timelineMeta.counts.polities} 个政权 · {timelineMeta.counts.monarchs} 位君主/统治者
            {timelineMeta.counts.world > 0 ? ` · 中国 ${timelineMeta.counts.china} / 世界 ${timelineMeta.counts.world}` : ''}
          </span>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-chips" role="group" aria-label="大洲筛选">
          <button
            className="chip chip-btn"
            aria-pressed={filter.continent === 'all'}
            onClick={() => onFilterChange({ ...filter, continent: 'all', region: 'all' })}
          >
            全部大洲
          </button>
          {continents.map((c) => (
            <button
              key={c.id}
              className="chip chip-btn"
              aria-pressed={filter.continent === c.id}
              onClick={() =>
                onFilterChange({
                  ...filter,
                  continent: filter.continent === c.id ? 'all' : c.id,
                  region: 'all',
                })
              }
            >
              {c.name}
              <span className="seg-count">{timelineMeta.counts.continents[c.id] ?? 0}</span>
            </button>
          ))}
        </div>

        {regionOptions.length > 0 && (
          <div className="filter-chips filter-chips-sub" role="group" aria-label="子区域筛选">
            <button
              className="chip chip-btn chip-sub"
              aria-pressed={filter.region === 'all'}
              onClick={() => onFilterChange({ ...filter, region: 'all' })}
            >
              全部地区
            </button>
            {regionOptions.map((r) => (
              <button
                key={r.id}
                className="chip chip-btn chip-sub"
                aria-pressed={filter.region === r.id}
                onClick={() =>
                  onFilterChange({ ...filter, region: filter.region === r.id ? 'all' : r.id })
                }
              >
                {r.name}
              </button>
            ))}
          </div>
        )}

        <DualRange
          min={timelineMeta.range.start}
          max={timelineMeta.range.end}
          step={timelineMeta.range.step}
          from={filter.from}
          to={filter.to}
          onChange={(from, to) => onFilterChange({ ...filter, from, to })}
        />

        <div className="filter-chips" role="group" aria-label="年代快捷筛选">
          {PERIOD_PRESETS.map((p) => (
            <button
              key={p.id}
              className="chip chip-btn"
              aria-pressed={filter.from === p.from && filter.to === p.to}
              onClick={() => onFilterChange({ ...filter, from: p.from, to: p.to })}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="filter-input">
          <IconSearch />
          <input
            value={filter.q}
            onChange={(e) => onFilterChange({ ...filter, q: e.target.value })}
            placeholder="检索：政权 / 都城 / 君主 / 年号"
            aria-label="按政权、都城、君主、年号检索"
          />
        </div>

        <div className="count-row">
          <span>
            {timelineMeta.counts.polities} 个政权{filtering ? ` · 筛选后 ${visible.length} 个` : ''}
          </span>
          {filtering && (
            <button className="link-btn" onClick={clear}>
              清除筛选
            </button>
          )}
        </div>
      </div>

      {groups.map((g) => (
        <section key={g.key} className="polity-group">
          <div className="polity-group-head">
            <span>{g.label}</span>
            <span className="polity-group-count">{g.items.length}</span>
          </div>
          <ul className="timeline-list">
            {g.items.map((d) => (
              <li key={d.id}>
                <button
                  className="card card-tap dynasty-card"
                  data-focus-key={`dynasty-${d.id}`}
                  onClick={() => onSelect(d.id)}
                >
                  <div className="dynasty-head">
                    <span className="dynasty-name">{d.name}</span>
                    <span className="dynasty-years">{fmtRange(d.start, d.end)}</span>
                    <span className="chip chip-accent polity-type-chip">{polityTypeName(d.type)}</span>
                  </div>
                  <div className="dynasty-meta">
                    <span>{regionName(d.continent, d.region)}</span>
                    <span>都：{d.capital}</span>
                    {d.royal && <span>姓：{d.royal}</span>}
                    {d.monarchs.length > 0 && <span>{d.monarchs.length} 位君主</span>}
                    {d.monarchs.length === 0 && <span className="muted">君主待补</span>}
                  </div>
                  <div className="dynasty-summary">{d.summary}</div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {visible.length === 0 && (
        <div className="empty">
          <span>没有匹配的政权</span>
          <button className="btn btn-ghost" onClick={clear}>
            清除筛选
          </button>
        </div>
      )}

      <p className="tiny muted timeline-foot">
        来源：{timelineMeta.sources.join('；')}
      </p>
    </>
  )
}

function reignText(m: Monarch): string {
  return fmtRange(m.reignStart, m.reignEnd)
}

function MonarchCard({ m }: { m: Monarch }) {
  const eras = m.eraNames ?? []
  return (
    <details className="monarch-card">
      <summary className="monarch-summary">
        <span className="monarch-title">{m.title ?? '君主'}</span>
        <span className="monarch-name">{m.name}</span>
        <span className="monarch-years">{reignText(m)}</span>
        {eras.length > 0 && (
          <span className="monarch-era">年号 {eras.map((e) => e.name).join(' / ')}</span>
        )}
      </summary>
      <div className="monarch-body">
        {eras.length > 0 && (
          <div className="monarch-row">
            <span className="monarch-label">年号</span>
            <span>
              {eras.map((e) => `${e.name}（${fmtYear(e.start)}–${fmtYear(e.end)}）`).join('；')}
            </span>
          </div>
        )}
        {m.achievements && m.achievements.length > 0 && (
          <div className="monarch-row">
            <span className="monarch-label">政绩</span>
            <ul className="monarch-list">
              {m.achievements.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        )}
        {m.evaluation && (
          <div className="monarch-row">
            <span className="monarch-label">后世评价</span>
            <span className="monarch-quote">{m.evaluation}</span>
          </div>
        )}
        {m.officials && m.officials.length > 0 && (
          <div className="monarch-row">
            <span className="monarch-label">重要大臣</span>
            <ul className="monarch-list">
              {m.officials.map((o, i) => (
                <li key={i}>
                  <strong>{o.name}</strong>（{o.role}）{o.note ? `：${o.note}` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}
        {m.events && m.events.length > 0 && (
          <div className="monarch-row">
            <span className="monarch-label">在位大事</span>
            <ul className="monarch-list">
              {m.events.map((e, i) => (
                <li key={i}>
                  <span className="monarch-event-year">{fmtYear(e.year)}</span> {e.title}
                  {e.note ? `：${e.note}` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}
        {m.note && <p className="monarch-note">{m.note}</p>}
      </div>
    </details>
  )
}

export function DynastyDetail({
  id,
  onBack,
  onOpenEra,
  onGoGolden,
}: {
  id: string
  onBack: () => void
  onOpenEra: (eraId: string) => void
  onGoGolden: () => void
}) {
  const [tab, setTab] = useState<'monarchs' | 'events' | 'info'>('monarchs')
  const d = getPolity(id)

  if (!d) {
    return (
      <div className="empty">
        <span>未找到该政权</span>
        <button className="btn btn-ghost" onClick={onBack}>
          返回
        </button>
      </div>
    )
  }

  const sortedEvents = [...d.events].sort((a, b) => a.year - b.year)
  const monarchs = [...d.monarchs].sort((a, b) => a.reignStart - b.reignStart)
  /* 合并型条目按子政权分组（如三国 → 曹魏 / 蜀汉 / 孙吴）。此处不用 useMemo，
   * 因为它位于早返回之后，id 变化时会造成 Hook 顺序不一致。 */
  const groupMap = new Map<string, Monarch[]>()
  for (const m of monarchs) {
    const key = m.polity ?? ''
    if (!groupMap.has(key)) groupMap.set(key, [])
    groupMap.get(key)!.push(m)
  }
  const monarchGroups = [...groupMap.entries()]
  const hasSubPolities = monarchGroups.some(([k]) => k !== '')
  /** 同期疆域：仅中国政权有对应时代；世界政权隐藏该入口 */
  const targetEra = d.scope === 'china' ? getEra(d.id) ?? findEraByYear(d.start) : null

  return (
    <div className="detail-cols">
      <aside className="detail-aside">
        <div className="card">
          <div className="dynasty-head">
            <span className="dynasty-name">{d.name}</span>
            <span className="dynasty-years">{fmtRange(d.start, d.end)}</span>
          </div>
          {d.fullName && d.fullName !== d.name && <div className="polity-fullname">{d.fullName}</div>}
          {d.nameEn && <div className="polity-en">{d.nameEn}</div>}
          <div className="dynasty-meta mt8">
            <span>
              {continentName(d.continent)} · {regionName(d.continent, d.region)}
            </span>
            <span>{polityTypeName(d.type)}</span>
          </div>
          <div className="dynasty-meta mt8">
            <span>开国：{d.founder}</span>
            {d.royal && <span>皇族：{d.royal}</span>}
            <span>都城：{d.capital}</span>
          </div>
          <p className="dynasty-summary mt8">{d.summary}</p>
          {targetEra && (
            <button className="btn btn-ghost mt16" onClick={() => onOpenEra(targetEra.id)}>
              <IconGlobe />
              查看同期疆域格局 · {targetEra.name}
            </button>
          )}
        </div>
      </aside>

      <div className="detail-main">
        <SegmentedControl
          idPrefix="dynasty"
          label="政权内容分段"
          value={tab}
          onChange={(v) => setTab(v as 'monarchs' | 'events' | 'info')}
          items={[
            { id: 'monarchs', label: '君主世系', count: monarchs.length },
            { id: 'events', label: '大事记', count: sortedEvents.length },
            { id: 'info', label: '政权档案' },
          ]}
        />

        <SegmentedPanel idPrefix="dynasty" active={tab}>
          {tab === 'monarchs' ? (
            monarchs.length === 0 ? (
              <div className="empty">该政权君主/统治者信息待补</div>
            ) : hasSubPolities ? (
              <div className="monarch-groups">
                {monarchGroups.map(([group, list]) => (
                  <section key={group || 'main'} className="monarch-group">
                    <div className="polity-group-head">
                      <span>{group || '本政权'}</span>
                      <span className="polity-group-count">{list.length}</span>
                    </div>
                    {list.map((m, i) => (
                      <MonarchCard key={`${m.name}-${m.reignStart}-${i}`} m={m} />
                    ))}
                  </section>
                ))}
              </div>
            ) : (
              <div className="monarch-groups">
                {monarchs.map((m, i) => (
                  <MonarchCard key={`${m.name}-${m.reignStart}-${i}`} m={m} />
                ))}
              </div>
            )
          ) : tab === 'events' ? (
            sortedEvents.length === 0 ? (
              <div className="empty">该政权暂无收录大事</div>
            ) : (
              <div className="card">
                <div className="event-list">
                  {sortedEvents.map((e, i) => {
                    const imp = e.importance ?? 2
                    return (
                      <div className="event-item has-mark" key={i}>
                        <span
                          className={`event-mark${imp >= 4 ? ' solid' : imp === 3 ? ' ring' : ''}`}
                          aria-hidden="true"
                        />
                        <div className="event-year">{fmtYear(e.year)}</div>
                        <div>
                          <div className="event-title">{e.title}</div>
                          <div className="event-note">{e.note}</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          ) : (
            <div className="card">
              <div className="event-item wide-year">
                <div className="event-year">起止</div>
                <div>{fmtRange(d.start, d.end)}</div>
              </div>
              <div className="event-item wide-year">
                <div className="event-year">都城</div>
                <div>{d.capital}</div>
              </div>
              <div className="event-item wide-year">
                <div className="event-year">类型</div>
                <div>
                  {polityTypeName(d.type)} · {continentName(d.continent)} / {regionName(d.continent, d.region)}
                </div>
              </div>
              {d.royal && (
                <div className="event-item wide-year">
                  <div className="event-year">皇族</div>
                  <div>{d.royal}</div>
                </div>
              )}
              <div className="event-item wide-year">
                <div className="event-year">开国者</div>
                <div>{d.founder}</div>
              </div>
              <div className="event-item wide-year">
                <div className="event-year">君主数</div>
                <div>{d.monarchs.length} 位</div>
              </div>
              {d.sources && d.sources.length > 0 && (
                <div className="event-item wide-year">
                  <div className="event-year">来源</div>
                  <div>{d.sources.join('；')}</div>
                </div>
              )}
              {d.disputed && (
                <p className="monarch-note">
                  说明：该政权部分年代、范围或政治形态在学界存在争议，本条目采用通行说法并作标注。
                </p>
              )}
            </div>
          )}
        </SegmentedPanel>

        <button className="link-btn" style={{ alignSelf: 'center' }} onClick={onGoGolden}>
          配合科技板块核实年代与地域 →
        </button>
      </div>
    </div>
  )
}

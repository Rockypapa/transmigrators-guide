import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { ChinaMap } from '../components/ChinaMap'
import { WorldGlobe } from '../components/WorldGlobe'
import {
  controlTypes,
  eras,
  eraHolderColor,
  eraHolderGroups,
  eraRegionHolder,
  eraRegionOffice,
  fmtRange,
  getDynasty,
  globalControlLabels,
  globalPeriods,
  mapNote,
  mapRegions,
} from '../data/access'
import type { ControlType, Era, GlobalPower } from '../data/access'
import { IconChevL, IconChevR, IconPause, IconPin, IconPlay } from '../components/Layout'
import { toast } from '../components/Toast'
import { numericColumns, numClass } from '../num-col'

const LEGEND: { type: ControlType; label: string; dashed?: boolean }[] = [
  { type: 'core', label: controlTypes.core },
  { type: 'vassal', label: controlTypes.vassal },
  { type: 'sphere', label: controlTypes.sphere, dashed: true },
  { type: 'foreign', label: controlTypes.foreign },
  { type: 'none', label: controlTypes.none },
]

const GLOBAL_LEGEND: { type: GlobalPower['control']; label: string; dashed?: boolean }[] = [
  { type: 'core', label: globalControlLabels.core },
  { type: 'vassal', label: globalControlLabels.vassal },
  { type: 'sphere', label: globalControlLabels.sphere, dashed: true },
  { type: 'contested', label: globalControlLabels.contested },
]

const DEFAULT_ERA = 'tang'

/** >16 个标签时 vassal/sphere 文字标签已收起（02 §5），在图例旁注明 */
const SOFT_LABELS_HIDDEN = mapRegions.length > 16

function regionRows(era: Era): { id: string; name: string; type: ControlType; holder: string | null; office: string | null }[] {
  return mapRegions.map((r) => ({
    id: r.id,
    name: r.name.replace('（华北）', ''),
    type: era.control[r.id] ?? 'none',
    holder: eraRegionHolder(era, r.id),
    office: eraRegionOffice(era, r.id),
  }))
}

const POWER_TYPE_LABEL: Record<string, string> = {
  empire: '帝国',
  kingdom: '王国',
  republic: '共和国',
  'city-states': '城邦',
  khanate: '汗国',
  caliphate: '哈里发国',
  dynasty: '王朝',
  tribe: '部族',
  colony: '殖民地',
  union: '联盟实体',
  region: '地区',
}

/* ================= 全球史地视图 ================= */

function GlobalMap({
  periodId,
  onPeriodChange,
}: {
  /** 会话：当前全球时期 id（App 持有，切 tab 不丢） */
  periodId: string | null
  onPeriodChange: (id: string) => void
}) {
  const periods = globalPeriods
  /**
   * 时期索引**由父级 periodId 派生**，组件内不再保存副本。
   *
   * 之前是「本地 index + 双向同步」：本地 setIndex 后写父级，父级再把 id 回传，
   * 两个写入源在拖动时间轴时会互相覆盖，表现为数值来回跳（34↔19）与画面闪动。
   * 单一数据源从结构上消除这类竞态。
   */
  const derivedIndex = useMemo(() => {
    if (periodId) {
      const i = periods.findIndex((p) => p.id === periodId)
      if (i >= 0) return i
    }
    return periods.length > 0 ? periods.length - 1 : 0
  }, [periodId, periods])

  const [legendDim, setLegendDim] = useState<GlobalPower['control'] | null>(null)
  const [selected, setSelected] = useState<GlobalPower | null>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [descOpen, setDescOpen] = useState(false)
  const [canExpand, setCanExpand] = useState(false)
  const descRef = useRef<HTMLParagraphElement>(null)
  const descMeasureRef = useRef<HTMLSpanElement>(null)
  const switchTimer = useRef(0)

  const changePeriod = useCallback(
    (next: number | ((i: number) => number)) => {
      const cur = derivedIndex
      const target = Math.min(periods.length - 1, Math.max(0, typeof next === 'function' ? next(cur) : next))
      /* 拖到两端继续拖时值不再变化：直接返回，避免反复触发过渡导致闪动 */
      if (target === cur) return
      const p = periods[target]
      if (!p) return
      setSelected(null)
      setSwitching(true)
      window.clearTimeout(switchTimer.current)
      switchTimer.current = window.setTimeout(() => setSwitching(false), 140)
      onPeriodChange(p.id)
    },
    [derivedIndex, periods, onPeriodChange],
  )

  useEffect(() => () => window.clearTimeout(switchTimer.current), [])

  /* 概述弹层：Esc 关闭（遮罩点击与「收起」按钮各自处理） */
  useEffect(() => {
    if (!descOpen) return
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setDescOpen(false) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [descOpen])

  /* 首次挂载把默认时期写入会话（之后一切以父级 id 为准） */
  useEffect(() => {
    if (periodId) return
    const p = periods[periods.length - 1]
    if (p) onPeriodChange(p.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* 概述是否超出行数 → 决定是否显示「展开」。用隐藏的同款文本量高度，避免 line-clamp 下 scrollHeight 失真 */
  useEffect(() => {
    setDescOpen(false)
    const measure = () => {
      const m = descMeasureRef.current
      const el = descRef.current
      if (!m || !el) return
      setCanExpand(m.offsetHeight > el.clientHeight + 2)
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (descRef.current) ro.observe(descRef.current)
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [derivedIndex, periods.length])

  /* 自动演进 */
  useEffect(() => {
    if (!playing) return
    const t = window.setInterval(() => {
      if (derivedIndex >= periods.length - 1) {
        setPlaying(false)
        return
      }
      changePeriod(derivedIndex + 1)
    }, 1500)
    return () => window.clearInterval(t)
  }, [playing, derivedIndex, periods.length, changePeriod])

  const index = derivedIndex
  const period = periods[index]

  /* Esc 恢复图例 */
  useEffect(() => {
    if (!legendDim) return
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setLegendDim(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [legendDim])

  /* 移动端手势：水平滑动切时期 */
  const touch = useRef<{ x: number } | null>(null)
  /* 在地球仪上滑动是「旋转地球」，不能同时当成「切换时期」的手势 */
  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest?.('.globe-wrap')) { touch.current = null; return }
    touch.current = { x: e.touches[0].clientX }
  }
  const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touch.current) return
    const dx = e.changedTouches[0].clientX - touch.current.x
    touch.current = null
    if (Math.abs(dx) > 48) changePeriod((i) => (dx < 0 ? i + 1 : i - 1))
  }

  const onSliderKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const last = periods.length - 1
    if (e.key === 'PageUp') { e.preventDefault(); changePeriod((i) => i - 3) }
    if (e.key === 'PageDown') { e.preventDefault(); changePeriod((i) => i + 3) }
    if (e.key === 'Home') { e.preventDefault(); changePeriod(0) }
    if (e.key === 'End') { e.preventDefault(); changePeriod(last) }
  }

  if (!period) {
    return (
      <div className="empty">
        <p>全球史资料整理中</p>
        <p className="tiny muted">上古 / 中古 / 近代三段疆域数据正在汇编，完成后即可在时间轴上拖动查看。</p>
      </div>
    )
  }

  const disputed = period.powers.filter((p) => p.disputed)
  const fillPct = ((index / (periods.length - 1)) * 100).toFixed(1)
  const sliderStyle = { '--fill': `${fillPct}%` } as CSSProperties

  return (
    <>
      <div className="map-layout">
        <div className="map-main">
          <div className="map-info">
            <div className="card era-card">
              <div className="era-head">
                <span className="era-name">{period.title}</span>
                <span className="era-years">{period.label}</span>
              </div>
              <div className={`era-desc-wrap${descOpen ? ' expanded' : ''}`}>
                <p className="era-desc" ref={descRef}>{period.summary}</p>
                <span className="era-desc era-desc-measure" ref={descMeasureRef} aria-hidden="true">{period.summary}</span>
                {(canExpand || descOpen) && (
                  <button
                    className="era-desc-more"
                    onClick={() => setDescOpen((v) => !v)}
                    aria-expanded={descOpen}
                  >
                    {descOpen ? '收起' : '展开全文'}
                  </button>
                )}
              </div>
              <div className="era-slider mt16">
                <button className="era-nav-btn" onClick={() => changePeriod((i) => i - 1)} disabled={index === 0} aria-disabled={index === 0} aria-label="上一个时期">
                  <IconChevL />
                </button>
                <input
                  type="range"
                  min={0}
                  max={periods.length - 1}
                  step={1}
                  value={index}
                  onChange={(e) => changePeriod(Number(e.target.value))}
                  onKeyDown={onSliderKey}
                  style={sliderStyle}
                  aria-label="全球历史时间轴"
                  aria-valuetext={`${period.label} ${period.title}`}
                />
                <button className="era-nav-btn" onClick={() => changePeriod((i) => i + 1)} disabled={index === periods.length - 1} aria-disabled={index === periods.length - 1} aria-label="下一个时期">
                  <IconChevR />
                </button>
                <button
                  className="era-nav-btn"
                  onClick={() => { setPlaying((p) => !p); if (index === periods.length - 1) changePeriod(0) }}
                  aria-label={playing ? '暂停自动演进' : '自动演进播放'}
                  aria-pressed={playing}
                >
                  {playing ? <IconPause /> : <IconPlay />}
                </button>
              </div>
              <div className="tiny muted" style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
                {index + 1} / {periods.length} · 拖动时间轴看全球势力消长{playing ? ' · 自动演进中' : ''}
              </div>
            </div>
          </div>

          <div className="map-figure globe-figure" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <WorldGlobe
              period={period}
              switching={switching}
              dimType={legendDim}
              selectedId={selected?.id ?? null}
              focusId={focusId}
              onSelectPower={(p) => setSelected(p && p.id ? p : null)}
              onFocusDone={() => setFocusId(null)}
            />
          </div>
        </div>

        <div className="map-side">
          <div className="card">
            <div className="legend">
              {GLOBAL_LEGEND.map((l) => (
                <button
                  key={l.type}
                  className="legend-item"
                  aria-pressed={legendDim === l.type}
                  onClick={() => setLegendDim((cur) => (cur === l.type ? null : l.type))}
                >
                  <span className={`legend-swatch${l.dashed ? ' dashed' : ''}`} style={{ background: `var(--ctl-${l.type})` }} />
                  {l.label}
                </button>
              ))}
            </div>
            <p className="legend-note">
              {legendDim ? `已高亮「${globalControlLabels[legendDim]}」，点击图例或按 Esc 恢复` : '点击图例可高亮对应控制类型 · 点击地图政权查看详情'}
            </p>

            {selected && (
              <>
                <div className="divider" />
                <div className="section-title">政权档案</div>
                <div className="power-detail mt8">
                  <div className="power-detail-head">
                    <strong>{selected.name}</strong>
                    <span className="chip chip-accent">{POWER_TYPE_LABEL[selected.type] ?? selected.type}</span>
                    <span className="chip">{globalControlLabels[selected.control]}</span>
                    {selected.disputed && <span className="chip chip-red">⚠ 疆域争议</span>}
                  </div>
                  <p className="mt8">{selected.note}</p>
                  <p className="tiny muted mt8">出处：{selected.source}</p>
                  <button
                    className="btn btn-ghost mt8"
                    onClick={() => { setFocusId(selected.id); toast(`已定位「${selected.name}」`) }}
                  >
                    在地图上定位
                  </button>
                </div>
              </>
            )}

            <div className="divider" />
            <div className="section-title">本期势力分布</div>
            <p className="tiny muted mt4">
              按控制方式分组 · 填充色表示控制强弱，政权名以标注与列表为准
            </p>
            <div className="power-list mt8">
              {(['core', 'vassal', 'sphere', 'contested'] as const).map((type) => {
                const list = period.powers.filter((p) => p.control === type)
                if (list.length === 0) return null
                return (
                  <div className="power-group" key={type}>
                    <div className="power-group-head">
                      <span className="legend-swatch" style={{ background: `var(--ctl-${type})` }} />
                      <span>{globalControlLabels[type]}</span>
                      <span className="power-group-count">{list.length}</span>
                    </div>
                    {list.map((p) => (
                      <button
                        key={p.id}
                        className="power-row"
                        onClick={() => setSelected(p)}
                      >
                        <span className="power-name">{p.name}</span>
                        {p.disputed && <span className="power-warn" title="疆域有争议或史料不足">⚠</span>}
                        <span className="tiny muted">{POWER_TYPE_LABEL[p.type] ?? p.type}</span>
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>

          {period.changes.length > 0 && (
            <div className="card">
              <div className="section-title">本期边界变化</div>
              <ul className="change-list mt8">
                {period.changes.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </div>
          )}

          {disputed.length > 0 && (
            <div className="card">
              <div className="section-title">争议与资料不足标注</div>
              <p className="tiny muted mt4">以下势力的疆域范围学界有争议或史料不足，地图上以红色虚线框 + ⚠ 标注：</p>
              <ul className="change-list mt8">
                {disputed.map((p) => (
                  <li key={p.id}>
                    <strong>{p.name}</strong>：{p.note}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

/* ================= 页面外壳：全球 / 中国 双模式 ================= */

export function MapPage({
  eraId,
  onEraChange,
  onDynasty,
  globalPeriodId,
  onGlobalPeriodChange,
  lockChina = false,
}: {
  /** 会话 era：null = 尚未选择（回落默认时代）；App 持有，切 tab 不丢 */
  eraId: string | null
  onEraChange: (id: string) => void
  onDynasty: (id: string) => void
  /** 会话全球时期：null 回落最近一期 */
  globalPeriodId: string | null
  onGlobalPeriodChange: (id: string) => void
  /**
   * 从「朝代/时代详情」进入时锁定中国详图。
   * 注意：不能用 `eraId != null` 来判断——eraId 同时承担「会话记忆」，
   * 挂载后 onEraChange 会把它写回非空，那样地图页会在首帧后自动掉进中国详图，
   * 且模式切换器被隐藏，用户再也回不到地球仪。
   */
  lockChina?: boolean
}) {
  const [mode, setMode] = useState<'global' | 'china'>(lockChina ? 'china' : 'global')

  const [index, setIndex] = useState(() => {
    if (eraId) {
      const i = eras.findIndex((e) => e.id === eraId)
      if (i >= 0) return i
    }
    const d = eras.findIndex((e) => e.id === DEFAULT_ERA)
    return d >= 0 ? d : 0
  })
  const [legendDim, setLegendDim] = useState<ControlType | null>(null)
  const [holderDim, setHolderDim] = useState<string | null>(null)
  const [showRegions, setShowRegions] = useState(false)
  const [pinnedId, setPinnedId] = useState<string | null>(null)
  const [switching, setSwitching] = useState(false)
  const switchTimer = useRef(0)

  const changeEra = useCallback((next: number | ((i: number) => number)) => {
    setIndex((i) => {
      const v = typeof next === 'function' ? next(i) : next
      return Math.min(eras.length - 1, Math.max(0, v))
    })
    setSwitching(true)
    window.clearTimeout(switchTimer.current)
    switchTimer.current = window.setTimeout(() => setSwitching(false), 120)
  }, [])

  useEffect(() => () => window.clearTimeout(switchTimer.current), [])

  const era = eras[index]
  const pinnedEra = useMemo(() => (pinnedId ? eras.find((e) => e.id === pinnedId) ?? null : null), [pinnedId])
  const comparing = pinnedEra !== null && pinnedEra.id !== era?.id

  useEffect(() => {
    if (era) onEraChange(era.id)
  }, [era, onEraChange])

  useEffect(() => {
    if (!legendDim && !holderDim) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') { setLegendDim(null); setHolderDim(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [legendDim, holderDim])

  const touch = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touch.current) return
    const t = e.changedTouches[0]
    const dx = t.clientX - touch.current.x
    const dy = t.clientY - touch.current.y
    touch.current = null
    if (Math.abs(dx) > 40 && Math.abs(dy) < 30) changeEra((i) => (dx < 0 ? i + 1 : i - 1))
  }

  const onSliderKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const last = eras.length - 1
    if (e.key === 'PageUp') { e.preventDefault(); changeEra((i) => i - 5) }
    if (e.key === 'PageDown') { e.preventDefault(); changeEra((i) => i + 5) }
    if (e.key === 'Home') { e.preventDefault(); changeEra(0) }
    if (e.key === 'End') { e.preventDefault(); changeEra(last) }
  }

  /* 模式切换（详情上下文锁定中国模式时不显示） */
  const modeSwitch = !lockChina && (
    <div className="segmented mode-switch" role="tablist" aria-label="地图模式">
      <button role="tab" aria-selected={mode === 'global'} className="segmented-btn" onClick={() => setMode('global')}>
        全球疆域
      </button>
      <button role="tab" aria-selected={mode === 'china'} className="segmented-btn" onClick={() => setMode('china')}>
        中国详图
      </button>
    </div>
  )

  if (mode === 'global' && !lockChina) {
    return (
      <>
        {modeSwitch}
        <GlobalMap periodId={globalPeriodId} onPeriodChange={onGlobalPeriodChange} />
      </>
    )
  }

  if (!era) return <div className="empty">暂无地图数据</div>

  const dynasty = getDynasty(era.id)
  const holderGroups = eraHolderGroups(era)
  const fillPct = ((index / (eras.length - 1)) * 100).toFixed(1)
  const sliderStyle = { '--fill': `${fillPct}%` } as CSSProperties

  return (
    <>
      {modeSwitch}
      <div className="map-layout">
        <div className="map-main">
          <div className="map-info">
            <div className="card">
              <div className="era-head">
                <span className="era-name">{era.name}</span>
                <span className="era-years">{fmtRange(era.start, era.end)}</span>
                {dynasty && (
                  <button
                    className="chip chip-accent"
                    data-focus-key={`dynasty-${dynasty.id}`}
                    onClick={() => onDynasty(dynasty.id)}
                  >
                    对应朝代 · {dynasty.name}
                  </button>
                )}
              </div>
              <p className="era-desc">{era.desc}</p>
              <div className="era-slider mt16">
                <button className="era-nav-btn" onClick={() => changeEra((i) => i - 1)} disabled={index === 0} aria-disabled={index === 0} aria-label="上一个时代">
                  <IconChevL />
                </button>
                <input
                  type="range"
                  min={0}
                  max={eras.length - 1}
                  step={1}
                  value={index}
                  onChange={(e) => changeEra(Number(e.target.value))}
                  onKeyDown={onSliderKey}
                  style={sliderStyle}
                  aria-label="时间轴"
                  aria-valuetext={`${era.name} ${fmtRange(era.start, era.end)}`}
                />
                <button className="era-nav-btn" onClick={() => changeEra((i) => i + 1)} disabled={index === eras.length - 1} aria-disabled={index === eras.length - 1} aria-label="下一个时代">
                  <IconChevR />
                </button>
              </div>
              <div className="tiny muted" style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
                {index + 1} / {eras.length} · 拖动时间轴看疆域变迁
                {holderGroups.length > 1 ? ` · 本期 ${holderGroups.length} 个政权/势力` : ''}
              </div>
            </div>

            <button
              className="btn btn-ghost"
              aria-pressed={pinnedId !== null}
              onClick={() => {
                if (pinnedId) {
                  setPinnedId(null)
                  toast('已取消对比')
                } else {
                  setPinnedId(era.id)
                  toast(`已固定「${era.name}」为对比基线，拖动时间轴即可对照`)
                }
              }}
            >
              <IconPin />
              {pinnedId ? '取消固定对比' : '固定对比'}
            </button>

            {pinnedEra && (
              <div className="compare-bar">
                <span className="compare-vs">{pinnedEra.name} ⇄ {comparing ? era.name : '待切换'}</span>
                <span className="tiny muted" style={{ flex: 1 }}>
                  {comparing ? '基线时代已置灰，拖动滑块切换对照时代' : '拖动时间轴切换到另一时代即可并列对照'}
                </span>
                {comparing && (
                  <button className="link-btn" onClick={() => changeEra(Math.max(0, eras.findIndex((e) => e.id === pinnedEra.id)))}>
                    回到基线
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="map-figure" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            {comparing && pinnedEra ? (
              <div className="map-compare">
                <div className="map-col baseline">
                  <div className="map-col-tag">{pinnedEra.name}（基线）</div>
                  <ChinaMap era={pinnedEra} />
                </div>
                <div className="map-col">
                  <div className="map-col-tag">{era.name}</div>
                  <ChinaMap era={era} />
                </div>
              </div>
            ) : (
              <ChinaMap
                era={era}
                switching={switching}
                dimType={legendDim}
                dimHolder={holderDim}
                onRegionTap={(r, type, holder) =>
                  toast(`${r.name.replace('（华北）', '')} · ${holder ? `${holder} · ` : ''}${controlTypes[type]}`)
                }
              />
            )}
          </div>
        </div>

        <div className="map-side">
          <div className="card">
            {holderGroups.length > 1 && (
              <>
                <div className="section-title">本期政权分区</div>
                <div className="legend holder-legend mt8">
                  {holderGroups.map((g) => (
                    <button
                      key={g.name}
                      className="legend-item"
                      aria-pressed={holderDim === g.name}
                      onClick={() => setHolderDim((cur) => (cur === g.name ? null : g.name))}
                    >
                      <span className="legend-swatch" style={{ background: eraHolderColor(g.colorIndex) }} />
                      {g.name}
                      <span className="holder-count">{g.regionIds.length} 区</span>
                    </button>
                  ))}
                </div>
                <p className="legend-note">
                  {holderDim
                    ? `已高亮「${holderDim}」的辖区，点击图例或按 Esc 恢复`
                    : '填充色 = 政权，深浅与描边 = 控制方式 · 点击政权可只看其辖区'}
                </p>
                <div className="divider" />
              </>
            )}
            <div className="section-title">控制方式</div>
            <div className="legend mt8">
              {LEGEND.map((l) => (
                <button
                  key={l.type}
                  className="legend-item"
                  aria-pressed={legendDim === l.type}
                  onClick={() => setLegendDim((cur) => (cur === l.type ? null : l.type))}
                >
                  <span className={`legend-swatch${l.dashed ? ' dashed' : ''}`} style={{ background: `var(--ctl-${l.type})` }} />
                  {l.label}
                </button>
              ))}
            </div>
            <p className="legend-note">
              {legendDim ? `已高亮「${controlTypes[legendDim]}」，点击图例或按 Esc 恢复` : '点按图例可高亮对应控制方式'}
              {SOFT_LABELS_HIDDEN ? ' · 部分次要标签已收起，点按地图区域可查看' : ''}
            </p>
            <div className="divider" />
            <div className="section-title">同期世界</div>
            <div className="world-scroll mt8">
              {era.world.map((w) => (
                <div className="world-card" key={w.name}>
                  <div className="world-name">{w.name}</div>
                  <div className="world-note">{w.note}</div>
                </div>
              ))}
            </div>
            <p className="map-note mt8">{mapNote}</p>
          </div>

          <div className="card">
            <button
              className="row"
              style={{ width: '100%', justifyContent: 'space-between' }}
              aria-expanded={showRegions}
              onClick={() => setShowRegions((s) => !s)}
            >
              <span className="setting-label">区域控制列表</span>
              <span className="tiny muted">{showRegions ? '收起' : '展开'}（键盘 / 读屏可访问）</span>
            </button>
            {showRegions && (() => {
              const rows = regionRows(era)
              const cells = rows.map((r) => [r.name, r.holder ?? '无有效控制', controlTypes[r.type]])
              const numCols = numericColumns(cells)
              return (
                <div className="mt8" style={{ overflowX: 'auto' }}>
                  <table className="region-table">
                    <thead>
                      <tr>
                        <th className={numClass(numCols, 0)}>区域</th>
                        <th className={numClass(numCols, 1)}>所属政权</th>
                        <th className={numClass(numCols, 2)}>控制方式</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id}>
                          <td className={numClass(numCols, 0)}>{r.name}</td>
                          <td className={numClass(numCols, 1)}>
                            {r.holder ?? <span className="muted">无有效控制</span>}
                            {r.office && <div className="tiny muted">{r.office}</div>}
                          </td>
                          <td className={numClass(numCols, 2)}>{controlTypes[r.type]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            })()}
          </div>
        </div>
      </div>
    </>
  )
}

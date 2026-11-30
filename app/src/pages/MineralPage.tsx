import { useEffect, useMemo, useState } from 'react'
import { MineralGlobe } from '../components/MineralGlobe'
import {
  MINERAL_ERA_LABEL,
  MINERAL_MAP_DENOM,
  MINERAL_MAP_LABEL,
  ancientMineralSites,
  getMineralCategory,
  mineralCategories,
  mineralGuide,
  mineralNote,
  mineralSites,
} from '../data/access'
import type { MineralSite } from '../data/access'
import { IconSearch } from '../components/Layout'
import type { MineralFilterState } from '../App'

const SITE_TOTAL = mineralSites.length
const LATER_TOTAL = mineralSites.filter((s) => s.status === 'later').length
const ANCIENT_TOTAL = ancientMineralSites().length

function eraLabel(s: MineralSite): string {
  return s.status === 'later' ? '后世发现' : MINERAL_ERA_LABEL[s.era]
}

function SiteRow({
  site,
  selected,
  onPick,
}: {
  site: MineralSite
  selected: boolean
  onPick: (s: MineralSite) => void
}) {
  const cat = getMineralCategory(site.category)
  return (
    <button
      className={`mn-site-row${selected ? ' selected' : ''}`}
      aria-pressed={selected}
      onClick={() => onPick(site)}
    >
      <span className={`mn-dot mn-dot-${site.category}`} aria-hidden="true" />
      <span className="mn-site-main">
        <span className="mn-site-name">{site.name}</span>
        <span className="mn-site-sub">{site.modern}</span>
      </span>
      <span className="mn-site-tags">
        {cat && <span className="chip">{cat.name}</span>}
        <span className={`chip${site.status === 'later' ? ' chip-red' : ''}`}>{eraLabel(site)}</span>
      </span>
    </button>
  )
}

export function MineralPage({
  filter,
  onFilterChange,
  focusSite,
}: {
  filter: MineralFilterState
  onFilterChange: (f: MineralFilterState) => void
  /** 来自搜索的定位请求：nonce 保证同一矿点重复点击也能定位 */
  focusSite: { id: string; nonce: number } | null
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focus, setFocus] = useState<{ id: string; zoom?: number; denom?: number; nonce: number } | null>(null)

  /* 搜索进来：选中并在图上定位 */
  useEffect(() => {
    if (!focusSite) return
    setSelectedId(focusSite.id)
    setFocus({ id: focusSite.id, zoom: 40, nonce: focusSite.nonce })
  }, [focusSite])

  const filtered = useMemo(() => {
    const q = filter.q.trim().toLowerCase()
    return mineralSites.filter((s) => {
      if (!filter.showLater && s.status === 'later') return false
      if (filter.category !== 'all' && s.category !== filter.category) return false
      if (!q) return true
      const cat = getMineralCategory(s.category)
      return (
        s.name.toLowerCase().includes(q) ||
        s.ancient.toLowerCase().includes(q) ||
        s.modern.toLowerCase().includes(q) ||
        s.material.toLowerCase().includes(q) ||
        s.since.toLowerCase().includes(q) ||
        s.method.toLowerCase().includes(q) ||
        s.note.toLowerCase().includes(q) ||
        (cat?.name ?? '').toLowerCase().includes(q)
      )
    })
  }, [filter])

  /* 选中点被筛选隐藏时，详情与地图高亮自然回落为 null；
   * 不清空 selectedId，重新打开筛选后仍恢复原来的选中。 */
  const selected = selectedId ? filtered.find((s) => s.id === selectedId) ?? null : null

  const pick = (s: MineralSite) => {
    setSelectedId(s.id)
    setFocus((f) => ({ id: s.id, zoom: 40, nonce: (f?.nonce ?? 0) + 1 }))
  }

  const flyTo = (id: string, zoom: number) => {
    setFocus((f) => ({ id, zoom, nonce: (f?.nonce ?? 0) + 1 }))
  }

  /** 按目标比例尺定位：由地图组件按画布宽度反算 zoom，保证跨屏幕约 1:100 万 */
  const flyToScale = (id: string) => {
    setFocus((f) => ({ id, denom: MINERAL_MAP_DENOM, nonce: (f?.nonce ?? 0) + 1 }))
  }

  const filtering = filter.category !== 'all' || filter.q.trim() !== '' || filter.showLater
  const clear = () => onFilterChange({ category: 'all', q: '', showLater: false })
  const activeCat = filter.category === 'all' ? null : getMineralCategory(filter.category)

  return (
    <>
      <div className="card card-emphasis mn-hero">
        <div className="kb-hero-head">
          <span className="kb-hero-mark mn-hero-mark" aria-hidden="true">矿</span>
          <div>
            <div className="setting-label">矿藏图鉴</div>
            <p className="setting-desc mt4">
              一张按矿种分类的全球矿点图。时间假定停在<b>奴隶制社会及以前</b>：
              只标注当时已经能发现、开采或利用露头的矿藏；近代才发现的矿床单独标为「后世」，只作警示。
            </p>
          </div>
        </div>
        <div className="row-wrap mt8">
          <span className="chip chip-accent">{SITE_TOTAL} 处矿点</span>
          <span className="chip">{ANCIENT_TOTAL} 处古代可用</span>
          <span className="chip">{LATER_TOTAL} 处后世警示</span>
          <span className="chip">{mineralCategories.length} 类矿种</span>
          <span className="chip">{MINERAL_MAP_LABEL}</span>
          <span className="chip">全部离线</span>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-chips tech-filters" role="group" aria-label="矿种筛选">
          <button
            className="chip chip-btn"
            aria-pressed={filter.category === 'all'}
            onClick={() => onFilterChange({ ...filter, category: 'all' })}
          >
            全部
            <span className="seg-count">{filtered.length}</span>
          </button>
          {mineralCategories.map((c) => (
            <button
              key={c.id}
              className="chip chip-btn"
              aria-pressed={filter.category === c.id}
              onClick={() => onFilterChange({ ...filter, category: filter.category === c.id ? 'all' : c.id })}
            >
              <span className={`mn-dot mn-dot-${c.id}`} aria-hidden="true" />
              {c.name}
              <span className="seg-count">{mineralSites.filter((s) => s.category === c.id && (filter.showLater || s.status === 'ancient')).length}</span>
            </button>
          ))}
          <button
            className={`chip chip-btn${filter.showLater ? ' chip-red' : ''}`}
            aria-pressed={filter.showLater}
            onClick={() => onFilterChange({ ...filter, showLater: !filter.showLater })}
          >
            后世发现
            <span className="seg-count">{LATER_TOTAL}</span>
          </button>
        </div>
        <div className="filter-input">
          <IconSearch />
          <input
            value={filter.q}
            onChange={(e) => onFilterChange({ ...filter, q: e.target.value })}
            placeholder="检索矿点名 / 古称 / 今地名 / 矿种"
            aria-label="按矿点名、古称、今地名、矿种检索矿藏图鉴"
          />
        </div>
        <div className="count-row">
          <span>
            {filtered.length} 处矿点{filtering ? ' · 已筛选' : ''}
            {activeCat ? ` · 只看${activeCat.name}` : ''}
          </span>
          {filtering && <button className="link-btn" onClick={clear}>清除筛选</button>}
        </div>
      </div>

      <div className="map-layout">
        <div className="map-main">
          <div className="map-figure globe-figure">
            <MineralGlobe
              sites={filtered}
              selectedId={selected?.id ?? null}
              focus={focus}
              onFocusDone={() => { /* 定位请求由 nonce 防重，保留选中状态 */ }}
              onSelect={(s) => setSelectedId(s?.id ?? null)}
            />
          </div>

          <div className="card mn-map-note">
            <p className="map-note">
              拖动旋转地球，滚轮 / 双指缩放；放大到 2.2× 自动切换平面视图。「放大到矿区」会按目标比例尺反算缩放，
              落在约 1:100 万（图上 1 厘米约合 10 公里，屏幕视野约 100–200 公里）。
              矿点坐标为示意位置；底图按现代世界海陆、气候带与地形生成，是卫星风示意，不是真实卫星影像。
            </p>
          </div>

          {selected ? (
            <div className="card mn-selected">
              <div className="mn-selected-head">
                <strong>{selected.name}</strong>
                <span className="chip chip-accent">{getMineralCategory(selected.category)?.name ?? selected.category}</span>
                <span className={`chip${selected.status === 'later' ? ' chip-red' : ''}`}>{eraLabel(selected)}</span>
                <button className="link-btn mn-close" onClick={() => setSelectedId(null)}>关闭</button>
              </div>

              <div className="mn-place">
                <div className="mn-place-col">
                  <span className="tiny muted">古称 / 古地名</span>
                  <b>{selected.ancient}</b>
                </div>
                <span className="mn-place-arrow" aria-hidden="true">→</span>
                <div className="mn-place-col">
                  <span className="tiny muted">今地名</span>
                  <b>{selected.modern}</b>
                </div>
              </div>

              <div className="mn-meta-grid">
                <div><span className="tiny muted">矿种</span><b>{selected.material}</b></div>
                <div><span className="tiny muted">最早开采</span><b>{selected.since}</b></div>
                <div><span className="tiny muted">矿区范围</span><b>约 {selected.radiusKm} 公里</b></div>
              </div>

              <div className="mn-detail-block">
                <span className="mn-detail-label">怎么采</span>
                <p>{selected.method}</p>
              </div>
              <div className="mn-detail-block">
                <span className="mn-detail-label">历史与穿越用途</span>
                <p>{selected.note}</p>
              </div>
              <p className="tiny muted mt8">出处：{selected.source}</p>
              <div className="row-wrap mt8">
                <button className="btn btn-ghost" onClick={() => flyTo(selected.id, 40)}>在图上定位</button>
                <button className="btn btn-ghost" onClick={() => flyToScale(selected.id)}>放大到矿区（约 1:100 万）</button>
              </div>
            </div>
          ) : (
            <div className="card mn-selected mn-selected-empty">
              <p className="map-note">
                点击地图上的矿点，或从右侧清单选择一处，查看<b>古今地名对照、开采方法与穿越用途</b>。
                先按分类筛选，再放大到矿区尺度看周边地形。
              </p>
            </div>
          )}
        </div>

        <div className="map-side">
          <div className="card mn-profile">
            {activeCat ? (
              <>
                <div className="mn-profile-head">
                  <span className={`mn-dot mn-dot-${activeCat.id}`} aria-hidden="true" />
                  <div>
                    <div className="section-title">{activeCat.name} · 矿种档案</div>
                    <p className="tiny muted mt4">{activeCat.desc}</p>
                  </div>
                </div>
                <dl className="mn-profile-grid">
                  <div><dt>矿床与找矿</dt><dd>{activeCat.geology}</dd></div>
                  <div><dt>肉眼识别</dt><dd>{activeCat.identify}</dd></div>
                  <div><dt>古代用途</dt><dd>{activeCat.ancientUse}</dd></div>
                  <div><dt>冶炼 / 加工</dt><dd>{activeCat.smelt}</dd></div>
                  <div><dt>主要风险</dt><dd>{activeCat.risk}</dd></div>
                </dl>
              </>
            ) : (
              <>
                <div className="section-title">矿种档案</div>
                <p className="setting-desc mt8">
                  点上方任一矿种，这里会展开该类的<b>矿床类型、找矿标志、肉眼识别、古代用途、冶炼方法与风险</b>。
                  先认清矿，再谈开采。
                </p>
                <div className="mn-profile-chips row-wrap mt8">
                  {mineralCategories.map((c) => (
                    <button
                      key={c.id}
                      className="chip chip-btn"
                      onClick={() => onFilterChange({ ...filter, category: c.id })}
                    >
                      <span className={`mn-dot mn-dot-${c.id}`} aria-hidden="true" />
                      {c.name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div className="section-title">矿种图例</div>
              <span className="tiny muted">点击可筛选</span>
            </div>
            <div className="mn-legend mt8">
              {mineralCategories.map((c) => (
                <button
                  key={c.id}
                  className="mn-legend-item"
                  aria-pressed={filter.category === c.id}
                  onClick={() => onFilterChange({ ...filter, category: filter.category === c.id ? 'all' : c.id })}
                >
                  <span className={`mn-dot mn-dot-${c.id}`} aria-hidden="true" />
                  <span className="mn-legend-name">{c.name}</span>
                  <span className="mn-legend-count">{mineralSites.filter((s) => s.category === c.id && (filter.showLater || s.status === 'ancient')).length}</span>
                </button>
              ))}
            </div>
            <p className="legend-note">
              {filter.category === 'all'
                ? `${mineralCategories.length} 类矿种按颜色与形状双重区分：${mineralCategories.map((c) => c.name).join('、')}。`
                : `已只看「${getMineralCategory(filter.category)?.name}」，再点一次恢复全部。`}
            </p>
          </div>

          <div className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div className="section-title">矿点清单</div>
              <span className="tiny muted">{filtered.length} 处</span>
            </div>
            <div className="mn-site-list mt8">
              {filtered.length === 0 && (
                <div className="empty">
                  <span>没有匹配的矿点</span>
                  <button className="btn btn-ghost" onClick={clear}>清除筛选</button>
                </div>
              )}
              {mineralCategories.map((c) => {
                const items = filtered.filter((s) => s.category === c.id)
                if (items.length === 0) return null
                return (
                  <section key={c.id} className="mn-list-group">
                    <div className="mn-list-head">
                      <span className={`mn-dot mn-dot-${c.id}`} aria-hidden="true" />
                      <strong>{c.name}</strong>
                      <span className="tiny muted">{items.length}</span>
                      <span className="mn-list-hint">{c.hint}</span>
                    </div>
                    {items.map((s) => (
                      <SiteRow key={s.id} site={s} selected={s.id === selectedId} onPick={pick} />
                    ))}
                  </section>
                )
              })}
            </div>
          </div>

          <div className="card">
            <div className="section-title">{mineralGuide.title}</div>
            <p className="setting-desc mt8">{mineralGuide.intro}</p>
            <div className="mn-guide-list mt8">
              {mineralGuide.fieldGuide.map((g) => (
                <details key={g.id} className="mn-guide">
                  <summary>{g.title}</summary>
                  <p>{g.body}</p>
                </details>
              ))}
            </div>
          </div>

          <div className="card">
            <p className="map-note">{mineralNote}</p>
            {mineralGuide.sources.length > 0 && (
              <p className="tiny muted mt8">资料：{mineralGuide.sources.join('；')}</p>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

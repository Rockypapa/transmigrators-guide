import {
  medicalCategories,
  medicalGuides,
  mineralCategories,
  mineralSites,
  techCatalogMeta,
  techDomains,
  techDrawings,
} from '../data/access'
import type { LibraryBoard } from '../data/access'
import { IconBook, IconFlask, IconMineral, IconPulse } from '../components/Layout'

/** 大板块入口：先选小板块，再进内容 */
export function LibrarySelect({ onOpenBoard }: { onOpenBoard: (board: LibraryBoard) => void }) {
  return (
    <>
      <div className="card card-emphasis kb-hero">
        <div className="kb-hero-head">
          <span className="kb-hero-mark" aria-hidden="true">知</span>
          <div>
            <div className="setting-label">知识百科</div>
            <p className="setting-desc mt4">
              科技、医学与矿藏合为一个大板块。先选小板块，再看条目：一个负责「造得出、卖得掉」，
              一个负责「认得出、救得回」，一个负责「找得到、挖得出」。
            </p>
          </div>
        </div>
        <div className="row-wrap mt8">
          <span className="chip chip-accent">3 个板块</span>
          <span className="chip">科技目录 {techCatalogMeta.total} 项</span>
          <span className="chip">医学 {medicalGuides.length} 篇</span>
          <span className="chip">矿藏 {mineralSites.length} 处</span>
          <span className="chip">全部离线</span>
        </div>
      </div>

      <div className="section-title">选择板块</div>
      <div className="kb-grid">
        <button className="card card-tap kb-card" onClick={() => onOpenBoard('tech')}>
          <span className="kb-card-head">
            <span className="kb-mark kb-mark-tech" aria-hidden="true">科</span>
            <span className="kb-card-title">
              <span className="kb-name">科技板块</span>
              <span className="kb-meta">
                {techDomains.length} 门类 · {techCatalogMeta.total} 项（详解 {techCatalogMeta.entries}）· {techDrawings.length} 张图纸
              </span>
            </span>
            <IconFlask />
          </span>
          <span className="kb-desc">
            农业食品、材料冶金、能源动力、机械制造、化工轻工、纺织、建筑、交通、文化信息、军事火器：
            从夯土到火器，按制造难度排序并标注可行性；芯片等现代技术明确标为「仅参考」。
          </span>
          <span className="kb-tags">
            {techDomains.slice(0, 6).map((d) => (
              <span key={d.id} className="chip">{d.name}</span>
            ))}
            {techDomains.length > 6 && <span className="chip">…</span>}
          </span>
          <span className="kb-cta">进入科技板块 →</span>
        </button>

        <button className="card card-tap kb-card" onClick={() => onOpenBoard('medical')}>
          <span className="kb-card-head">
            <span className="kb-mark kb-mark-med" aria-hidden="true">医</span>
            <span className="kb-card-title">
              <span className="kb-name">疾病医学</span>
              <span className="kb-meta">{medicalCategories.length} 门类 · {medicalGuides.length} 篇 · 八节长文</span>
            </span>
            <IconPulse />
          </span>
          <span className="kb-desc">外伤急救、感染抗菌、瘟疫、妇幼营养、公共卫生、草药与行医伦理：先识别，再分流，最后才是用药。</span>
          <span className="kb-tags">
            {medicalCategories.slice(0, 5).map((c) => (
              <span key={c.id} className="chip">{c.name}</span>
            ))}
            {medicalCategories.length > 5 && <span className="chip">…</span>}
          </span>
          <span className="kb-cta">进入疾病医学 →</span>
        </button>

        <button className="card card-tap kb-card" onClick={() => onOpenBoard('mineral')}>
          <span className="kb-card-head">
            <span className="kb-mark kb-mark-min" aria-hidden="true">矿</span>
            <span className="kb-card-title">
              <span className="kb-name">矿藏图鉴</span>
              <span className="kb-meta">{mineralCategories.length} 类 · {mineralSites.length} 处矿点 · 卫星地球仪</span>
            </span>
            <IconMineral />
          </span>
          <span className="kb-desc">
            金银铜铁锡铅锌、煤石油天然气、硝石硫磺汞、盐与宝石：按矿种分类标在全球地球仪上，
            古今地名对照、开采方法、最早开采年代与穿越风险一图查清。
          </span>
          <span className="kb-tags">
            {mineralCategories.slice(0, 6).map((c) => (
              <span key={c.id} className="chip">{c.name}</span>
            ))}
            {mineralCategories.length > 6 && <span className="chip">…</span>}
          </span>
          <span className="kb-cta">进入矿藏图鉴 →</span>
        </button>
      </div>

      <div className="card">
        <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
          <IconBook />
          <p className="map-note" style={{ margin: 0 }}>
            矿藏图鉴的时间假定停在奴隶制社会及以前；文化经商将在后续版本作为新的小板块接入这里，当前不开放空板块。
          </p>
        </div>
      </div>
    </>
  )
}

/** 小板块顶部的切换条：随时回到「选择板块」或直接切换另一个板块 */
export function BoardBar({
  current,
  onBack,
  onSwitch,
}: {
  current: LibraryBoard
  onBack: () => void
  onSwitch: (board: LibraryBoard) => void
}) {
  const items: { id: LibraryBoard; label: string; count: number }[] = [
    { id: 'tech', label: '科技板块', count: techCatalogMeta.total },
    { id: 'medical', label: '疾病医学', count: medicalGuides.length },
    { id: 'mineral', label: '矿藏图鉴', count: mineralSites.length },
  ]
  return (
    <div className="kb-bar">
      <button className="link-btn kb-back" onClick={onBack}>‹ 全部板块</button>
      <div className="kb-switch" role="group" aria-label="切换小板块">
        {items.map((it) => (
          <button
            key={it.id}
            className="chip chip-btn"
            aria-pressed={current === it.id}
            onClick={() => onSwitch(it.id)}
          >
            {it.label}
            <span className="seg-count">{it.count}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

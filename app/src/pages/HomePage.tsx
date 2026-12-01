import { IconBattery, IconBook, IconGlobe, IconLibrary, IconRoadmap, IconSearch, IconTimeline } from '../components/Layout'
import { THEMES, useTheme } from '../theme'
import { cultureCategories, cultureGuides, domainName, eras, globalPeriods, kEdges, kNodes, mapRegions, medicalCategories, medicalGuides, mineralCategories, mineralSites, polities, stars, survivalCategories, survivalGuides, techCatalog, techCatalogMeta, techDomains, techFeasibilityName, timelineMeta } from '../data/access'
import type { LibraryBoard } from '../data/access'

/** 模块统计：全部从 seed 实测动态计算，禁止写死 */
const EVENT_TOTAL = polities.reduce((a, d) => a + d.events.length, 0)
const POLITY_TOTAL = polities.length
const MONARCH_TOTAL = timelineMeta.counts.monarchs
const ERA_TOTAL = eras.length
const REGION_TOTAL = mapRegions.length
const GOLDEN_TOTAL = techCatalogMeta.total
const TECH_DOMAIN_TOTAL = techDomains.length
const GLOBAL_TOTAL = globalPeriods.length
const KG_NODE_TOTAL = kNodes.length
const KG_EDGE_TOTAL = kEdges.length
const GLOBAL_DISPUTED_TOTAL = globalPeriods.reduce((a, p) => a + p.powers.filter((x) => x.disputed).length, 0)
const SURVIVAL_TOTAL = survivalGuides.length
const SURVIVAL_CAT_TOTAL = survivalCategories.length
const MEDICAL_TOTAL = medicalGuides.length
const MEDICAL_CAT_TOTAL = medicalCategories.length
const MINERAL_TOTAL = mineralSites.length
const MINERAL_CAT_TOTAL = mineralCategories.length
const CULTURE_TOTAL = cultureGuides.length
const CULTURE_CAT_TOTAL = cultureCategories.length
/** 首页求生速查：优先级最高的 4 篇（同优先级按门类顺序） */
const SURVIVAL_FIRST = [...survivalGuides]
  .sort((a, b) => b.priority - a.priority)
  .slice(0, 4)
/** 首页医学速查：优先级最高的 3 篇 */
const MEDICAL_FIRST = [...medicalGuides]
  .sort((a, b) => b.priority - a.priority)
  .slice(0, 3)
/** 首页文化经商速查：紧要度最高的 3 篇 */
const CULTURE_FIRST = [...cultureGuides]
  .sort((a, b) => b.priority - a.priority)
  .slice(0, 3)

/** 首页模块：已上线可点；规划中 disabled + aria-disabled 置灰（不死路），收敛到路线图入口 */
const MODULES: { id: string; name: string; desc: string; live: boolean; board?: LibraryBoard }[] = [
  { id: 'timeline', name: '王朝知识库', desc: `${POLITY_TOTAL} 个政权 · ${MONARCH_TOTAL} 位君主 · ${EVENT_TOTAL} 件大事`, live: true },
  { id: 'map', name: '疆域格局图', desc: `全球 ${GLOBAL_TOTAL} 期 · 中国 ${ERA_TOTAL} 时代 / ${REGION_TOTAL} 区域 · 可旋转地球仪`, live: true },
  { id: 'survival', name: '生存基座', desc: `${SURVIVAL_CAT_TOTAL} 类 · ${SURVIVAL_TOTAL} 篇 · 取火/净水/寻向/供电/求救`, live: true, board: 'survival' },
  { id: 'golden', name: '科技板块', desc: `${TECH_DOMAIN_TOTAL} 大门类 · ${GOLDEN_TOTAL} 项（详解 ${techCatalogMeta.entries}）· 图谱 ${KG_NODE_TOTAL} 节点`, live: true, board: 'tech' },
  { id: 'medical', name: '疾病医学', desc: `${MEDICAL_CAT_TOTAL} 门类 · ${MEDICAL_TOTAL} 篇 · 急救/瘟疫/草药`, live: true, board: 'medical' },
  { id: 'mines', name: '矿藏图鉴', desc: `${MINERAL_CAT_TOTAL} 类 · ${MINERAL_TOTAL} 处矿点 · 卫星地球仪 / 古今地名`, live: true, board: 'mineral' },
  { id: 'culture', name: '文化经商', desc: `${CULTURE_CAT_TOTAL} 门类 · ${CULTURE_TOTAL} 篇 · 礼仪/货币/路线/套利`, live: true, board: 'culture' },
]
const PLANNED_MODULES = MODULES.filter((m) => !m.live)

export function HomePage({
  onTab,
  onGolden,
  onTechNode,
  onMedical,
  onCulture,
  onSurvival,
  onBoard,
  onSearch,
  onTheme,
  onRoadmap,
}: {
  onTab: (t: string) => void
  onGolden: (id: string) => void
  onTechNode: (id: string) => void
  onMedical: (id: string) => void
  onCulture: (id: string) => void
  onSurvival: (id: string) => void
  onBoard: (board: LibraryBoard) => void
  onSearch: () => void
  /** 打开「外观主题」独立页 */
  onTheme: () => void
  onRoadmap: () => void
}) {
  const { theme, battery } = useTheme()
  const themeName = battery ? '省电·暗色' : THEMES.find((t) => t.id === theme)?.name ?? '暗色省电'
  /* 板块速览：每个门类取一项代表（有详解的优先，其次利润，再按难度），避免只推同一门类 */
  const featured = techDomains
    .map((d) => {
      const items = techCatalog.filter((x) => x.domain === d.id)
      return items.sort(
        (a, b) =>
          Number(b.kind === 'entry') - Number(a.kind === 'entry') ||
          (b.profit ?? 0) - (a.profit ?? 0) ||
          a.difficulty - b.difficulty,
      )[0]
    })
    .filter((x): x is NonNullable<typeof x> => !!x)

  return (
    <>
      <section className="hero">
        <div className="hero-title">穿越者指南</div>
        <div className="hero-sub">从第一个政权，活到二十世纪末</div>
        <div className="row-wrap hero-tags">
          <span className="chip chip-accent">完全离线</span>
          <button className="chip chip-btn" onClick={onTheme} aria-label={`当前主题：${themeName}，点击更换`}>
            {themeName}
          </button>
          <span className="chip">全球 {GLOBAL_TOTAL} 期疆域</span>
          <span className="chip">生存基座 {SURVIVAL_TOTAL} 篇</span>
          <span className="chip">疾病医学 {MEDICAL_TOTAL} 篇</span>
          <span className="chip">矿藏 {MINERAL_TOTAL} 处</span>
          <span className="chip">文化经商 {CULTURE_TOTAL} 篇</span>
          <span className="chip">{GLOBAL_DISPUTED_TOTAL} 项争议标注</span>
          <span className="chip">前知识图谱 {KG_NODE_TOTAL} 节点 / {KG_EDGE_TOTAL} 关系</span>
          <span className="chip">v0.3</span>
        </div>
      </section>

      <div className="quick-grid">
        <button className="quick-item" onClick={() => onTab('timeline')}>
          <IconTimeline />
          <span>王朝</span>
        </button>
        <button className="quick-item" onClick={() => onTab('map')}>
          <IconGlobe />
          <span>疆域图</span>
        </button>
        <button className="quick-item" onClick={() => onTab('library')}>
          <IconLibrary />
          <span>百科</span>
        </button>
        <button className="quick-item" onClick={onSearch}>
          <IconSearch />
          <span>搜索</span>
        </button>
      </div>

      <div className="card card-emphasis">
        <div className="row">
          <IconBattery />
          <div className="setting-label">穿越前必读</div>
        </div>
        <p className="setting-desc mt8" style={{ fontSize: 13 }}>
          本 App 全部内容离线内置，无需网络。但内容仍在持续扩充——
          <b>穿越之前</b>记得在有网环境下拉取最新版（设置页可查看内容版本与构建时间），并把手机电量充满。
        </p>
      </div>

      <div className="section-title">全部模块</div>
      <div className="module-grid">
        {MODULES.map((m) => (
          <button
            key={m.id}
            className="module-item"
            disabled={!m.live}
            aria-disabled={!m.live}
            onClick={() => {
              if (!m.live) return
              if (m.board) onBoard(m.board)
              else onTab(m.id)
            }}
          >
            <span className="module-name">{m.name}</span>
            <span className="module-desc">{m.desc}</span>
            <span className={`chip module-badge ${m.live ? 'chip-teal' : ''}`}>{m.live ? '已上线' : '规划中'}</span>
          </button>
        ))}
      </div>

      <div className="section-title">生存基座首要条目</div>
      <div className="card card-emphasis">
        <p className="setting-desc" style={{ fontSize: 13 }}>
          不知道会落在哪一年、哪片荒野：先记住 <b>停 → 保暖 → 找水 → 生火 → 庇护 → 信号</b>。
          食物排在最后，恐慌才是第一敌人。
        </p>
      </div>
      {SURVIVAL_FIRST.map((g) => (
        <button key={g.id} className="card card-tap gf-card gf-card--auto" data-focus-key={`survival-${g.id}`} onClick={() => onSurvival(g.id)}>
          <div className="gf-head">
            <div style={{ flex: 1 }}>
              <div className="gf-title">{g.title}</div>
              <div className="gf-sub">{g.subtitle}</div>
            </div>
            <span className="chip chip-red">优先级 5</span>
          </div>
          <div className="row-wrap">
            {g.tags.slice(0, 3).map((t) => (
              <span key={t} className="chip">{t}</span>
            ))}
          </div>
        </button>
      ))}

      <div className="section-title">疾病医学首要条目</div>
      <div className="card card-emphasis">
        <p className="setting-desc" style={{ fontSize: 13 }}>
          医学板块先讲<b>识别与分流</b>：会不会马上死、要不要隔离、能不能送医。
          剂量与操作仅供历史情境参考，真实世界优先就医。
        </p>
      </div>
      {MEDICAL_FIRST.map((m) => (
        <button key={m.id} className="card card-tap gf-card gf-card--auto" data-focus-key={`medical-${m.id}`} onClick={() => onMedical(m.id)}>
          <div className="gf-head">
            <div style={{ flex: 1 }}>
              <div className="gf-title">{m.title}</div>
              <div className="gf-sub">{m.subtitle}</div>
            </div>
            <span className="chip chip-red">{m.priority >= 5 ? '首要' : `优先 ${m.priority}`}</span>
          </div>
          <div className="row-wrap">
            {m.tags.slice(0, 3).map((t) => (
              <span key={t} className="chip">{t}</span>
            ))}
          </div>
        </button>
      ))}

      <div className="section-title">文化经商入门</div>
      <div className="card card-emphasis">
        <p className="setting-desc" style={{ fontSize: 13 }}>
          先别挨打，再谈赚钱：<b>规矩 → 神 → 钱 → 路 → 货 → 人</b>。
          价差、汇率、里程、税率一律换算成「日工钱」来比，别用现代价格套古代。
        </p>
      </div>
      {CULTURE_FIRST.map((c) => (
        <button key={c.id} className="card card-tap gf-card gf-card--auto" data-focus-key={`culture-${c.id}`} onClick={() => onCulture(c.id)}>
          <div className="gf-head">
            <div style={{ flex: 1 }}>
              <div className="gf-title">{c.title}</div>
              <div className="gf-sub">{c.subtitle}</div>
            </div>
            <span className="chip chip-red">{c.priority >= 5 ? '必读' : `紧要 ${c.priority}`}</span>
          </div>
          <div className="row-wrap">
            {c.tags.slice(0, 3).map((t) => (
              <span key={t} className="chip">{t}</span>
            ))}
          </div>
        </button>
      ))}

      {featured.length > 0 && (
        <>
          <div className="section-title">各板块代表</div>
          {featured.map((x) => (
            <button
              key={x.id}
              className="card card-tap gf-card gf-card--auto"
              data-focus-key={x.kind === 'entry' ? `golden-${x.id}` : `technode-${x.id}`}
              onClick={() => (x.kind === 'entry' && x.entryId ? onGolden(x.entryId) : onTechNode(x.id))}
            >
              <div className="gf-head">
                <div style={{ flex: 1 }}>
                  <div className="gf-title">{x.name}</div>
                  <div className="gf-sub">{x.subtitle}</div>
                </div>
                <span className="chip chip-accent">{domainName(x.domain)}</span>
              </div>
              <div className="row-wrap">
                <span className="chip">{stars(x.difficulty)}</span>
                <span className="chip">{techFeasibilityName(x.feasibility)}</span>
                {x.tags.slice(0, 2).map((t) => (
                  <span key={t} className="chip">{t}</span>
                ))}
              </div>
            </button>
          ))}
        </>
      )}

      {PLANNED_MODULES.length > 0 && (
        <button className="roadmap-entry" onClick={onRoadmap}>
          <IconRoadmap />
          <span className="roadmap-entry-main">
            <span className="roadmap-entry-title">规划中的 {PLANNED_MODULES.length} 个模块</span>
            <span className="roadmap-entry-desc">{PLANNED_MODULES.map((m) => m.name).join(' / ')}——上线后自动出现在首页与搜索</span>
          </span>
        </button>
      )}

      <div className="row tiny muted" style={{ justifyContent: 'center', gap: 6 }}>
        <IconBook />
        <span>内容即生命 · 离线即自由</span>
      </div>
    </>
  )
}

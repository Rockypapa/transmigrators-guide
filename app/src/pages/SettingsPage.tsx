import { useEffect, useRef } from 'react'
import { THEMES, useTheme } from '../theme'
import { builtAt, dynasties, eras, mapRegions, medicalGuides, mineralCategories, mineralSites, seedVersion, survivalCategories, survivalGuides, techCatalogMeta } from '../data/access'
import { IconBattery, IconRoadmap } from '../components/Layout'
import { prefersReducedMotion } from '../motion'

const ROADMAP = [
  { name: 'M1 求生指南', plan: `${survivalGuides.length} 篇 / ${survivalCategories.length} 类：取火 / 净水 / 寻向 / 天气预警 / 采集 / 急救 / 极端环境 / 手机供电`, phase: '已上线' },
  { name: 'M1 生存基座', plan: '电力自持 / 语言速成 / 身份伪装', phase: 'P1' },
  { name: 'M2 历史时间线', plan: `中国 ${dynasties.length} 政权已上线；其他大洲筹备中`, phase: '已上线' },
  { name: 'M3+M5 科技总目录', plan: `${techCatalogMeta.total} 项：${techCatalogMeta.entries} 篇八节详解 + ${techCatalogMeta.nodes} 个科技节点；10 大门类，按制造难度排序并标注可行性，芯片等现代技术明确为「仅参考」`, phase: '已上线' },
  { name: 'M4 疾病医学', plan: `${medicalGuides.length} 篇已上线：急救 / 感染 / 瘟疫 / 妇幼营养 / 公共卫生 / 草药 / 行医伦理`, phase: '已上线' },
  { name: 'M6 矿藏图鉴', plan: `${mineralSites.length} 处矿点 / ${mineralCategories.length} 类：可旋转卫星风地球仪、分类标记、古今地名对照、开采方法与找矿安全；矿区尺度约 1:100 万`, phase: '已上线' },
  { name: 'M7 文化经商', plan: '礼仪禁忌 / 货币 / 套利', phase: 'P3' },
  { name: 'M8 出发准备', plan: '装备清单 / 应急预案', phase: 'P3' },
]

export function SettingsPage({ roadmapSignal }: { roadmapSignal: number }) {
  const { theme, setTheme, battery, setBattery } = useTheme()
  const roadmapRef = useRef<HTMLDivElement>(null)

  /* 首页「规划中入口条」跳入：滚动到路线图区块并高亮 */
  useEffect(() => {
    if (roadmapSignal === 0) return
    roadmapRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [roadmapSignal])

  return (
    <>
      <div className="section-title">外观主题</div>
      <div className="theme-cards">
        {THEMES.map((t) => (
          <button
            key={t.id}
            className={`theme-card${theme === t.id ? ' selected' : ''}`}
            aria-pressed={theme === t.id}
            onClick={() => setTheme(t.id)}
          >
            <span className="theme-dot" style={{ background: t.swatch }} />
            <span style={{ flex: 1 }}>
              <span className="theme-name">{t.name}</span>
              <br />
              <span className="theme-desc">{t.desc}</span>
            </span>
            {theme === t.id && <span className="chip chip-accent">使用中</span>}
          </button>
        ))}
      </div>

      <div className="section-title">省电</div>
      <div className="setting-row">
        <div style={{ flex: 1 }}>
          <div className="setting-label row" style={{ gap: 6 }}><IconBattery /> 省电模式</div>
          <div className="setting-desc">强制暗色 + 精简界面，降低 OLED 功耗，续航优先</div>
        </div>
        <button
          className={`switch${battery ? ' on' : ''}`}
          role="switch"
          aria-checked={battery}
          aria-label="省电模式"
          onClick={() => setBattery(!battery)}
        />
      </div>

      <div className="section-title">内容版本</div>
      <div className="card">
        <div className="event-item wider-year">
          <div className="event-year">种子版本</div>
          <div>v{seedVersion}</div>
        </div>
        <div className="event-item wider-year">
          <div className="event-year">构建时间</div>
          <div style={{ fontSize: 12 }}>{builtAt.replace('T', ' ').slice(0, 19)}</div>
        </div>
        <div className="event-item wider-year">
          <div className="event-year">内容统计</div>
          <div style={{ fontSize: 12 }}>
            求生 {survivalGuides.length} 篇 · 科技 {techCatalogMeta.total} 项（详解 {techCatalogMeta.entries}）· 医学 {medicalGuides.length} 篇 · 矿藏 {mineralSites.length} 处 · 政权 {dynasties.length} 个 · 时代 {eras.length} 期 · 地图区域 {mapRegions.length} 块
          </div>
        </div>
      </div>

      <div className="section-title" id="roadmap-section" ref={roadmapRef}>路线图</div>
      <div className="card">
        <p className="setting-desc" style={{ marginBottom: 8 }}>
          <IconRoadmap /> 规划中的模块上线后，会自动出现在首页与搜索中。
        </p>
        {ROADMAP.map((r) => (
          <div className="event-item" key={r.name} style={{ gridTemplateColumns: '110px 1fr' }}>
            <div className="event-year" style={{ color: 'var(--text-2)' }}>{r.name}</div>
            <div>
              <div className="event-note">{r.plan}</div>
              <span className={`chip module-badge ${r.phase === '已上线' ? 'chip-teal' : ''}`}>{r.phase}</span>
            </div>
          </div>
        ))}
      </div>

      <p className="map-note" style={{ textAlign: 'center' }}>
        穿越者指南 · React + Capacitor · 完全离线
      </p>
    </>
  )
}

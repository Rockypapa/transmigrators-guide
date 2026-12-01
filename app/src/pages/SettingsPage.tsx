import { useEffect, useRef } from 'react'
import { THEMES, useTheme } from '../theme'
import { builtAt, cultureCategories, cultureGuides, cultureMoney, culturePrices, cultureRoutes, dynasties, eras, mapRegions, medicalGuides, mineralCategories, mineralSites, polities, seedVersion, survivalCategories, survivalGuides, techCatalogMeta, timelineMeta } from '../data/access'
import { IconBattery, IconChevR, IconRoadmap } from '../components/Layout'
import { prefersReducedMotion } from '../motion'

const ROADMAP = [
  { name: 'M1 生存基座', plan: `${survivalGuides.length} 篇 / ${survivalCategories.length} 类：A 活过 72 小时（取火 / 净水 / 寻向 / 天气 / 采集 / 急救 / 极端环境）+ B 电与器（手机供电）；C 落地立足（语言 / 身份伪装 / 应急预案）、D 第一年路线图、E 换算工具规划中`, phase: '部分上线' },
  { name: 'M2 历史时间线', plan: `${polities.length} 个政权 / ${timelineMeta.counts.monarchs} 位君主（中国 ${dynasties.length} 个 + 六大洲）`, phase: '已上线' },
  { name: 'M3+M5 科技总目录', plan: `${techCatalogMeta.total} 项：${techCatalogMeta.entries} 篇八节详解 + ${techCatalogMeta.nodes} 个科技节点；10 大门类，按制造难度排序并标注可行性，芯片等现代技术明确为「仅参考」`, phase: '已上线' },
  { name: 'M4 疾病医学', plan: `${medicalGuides.length} 篇已上线：急救 / 感染 / 瘟疫 / 妇幼营养 / 公共卫生 / 草药 / 行医伦理`, phase: '已上线' },
  { name: 'M6 矿藏图鉴', plan: `${mineralSites.length} 处矿点 / ${mineralCategories.length} 类：可旋转矢量地球仪（与疆域图同风格）、分类标记、古今地名对照、开采方法与找矿安全；矿区尺度约 1:100 万`, phase: '已上线' },
  { name: 'M7 文化经商', plan: `${cultureGuides.length} 篇 / ${cultureCategories.length} 门类：礼仪禁忌 / 宗教风险 / 货币金融 / 贸易路线 / 商品套利 / 经商模式 / 政治站队；附 ${cultureMoney.length} 条币制、${culturePrices.length} 类跨时空价差、${cultureRoutes.length} 条贸易路线`, phase: '已上线' },
]

export function SettingsPage({ roadmapSignal, onOpenTheme }: { roadmapSignal: number; onOpenTheme: () => void }) {
  const { theme, battery, setBattery } = useTheme()
  const themeName = THEMES.find((t) => t.id === theme)?.name ?? '暗色省电'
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
      <button className="setting-row theme-entry" onClick={onOpenTheme}>
        <span style={{ flex: 1 }}>
          <span className="setting-label">主题与阅读观感</span>
          <span className="setting-desc">当前：{themeName}{battery ? '（省电模式强制暗色）' : ''}</span>
        </span>
        <span className="theme-entry-swatch" style={{ background: THEMES.find((t) => t.id === theme)?.swatch }} aria-hidden="true" />
        <IconChevR />
      </button>
      <p className="map-note mt8" style={{ margin: '8px 0 0' }}>
        三套主题（暗色省电 / 复古纸质 / 现代极简）在独立页面里选择，切换立即生效。
      </p>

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
            生存 {survivalGuides.length} 篇 · 科技 {techCatalogMeta.total} 项（详解 {techCatalogMeta.entries}）· 医学 {medicalGuides.length} 篇 · 矿藏 {mineralSites.length} 处 · 文化经商 {cultureGuides.length} 篇 · 政权 {dynasties.length} 个 · 时代 {eras.length} 期 · 地图区域 {mapRegions.length} 块
          </div>
        </div>
      </div>

      <div className="section-title" id="roadmap-section" ref={roadmapRef}>路线图</div>
      <div className="card">
        <p className="setting-desc roadmap-note" style={{ marginBottom: 8 }}>
          <IconRoadmap /> 路线图按模块列出；已上线模块在首页与搜索里可直接进入。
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

import { THEMES, useTheme } from '../theme'
import { IconBattery } from '../components/Layout'

/**
 * 外观主题：独立页，从设置页「外观主题」行进入。
 * 三套主题即时切换并持久化，省电模式开启时强制暗色（此处只解释，开关仍在设置页）。
 */
export function ThemePage({ onBack }: { onBack: () => void }) {
  const { theme, setTheme, battery } = useTheme()
  const current = THEMES.find((t) => t.id === theme) ?? THEMES[0]

  return (
    <>
      <div className="card card-emphasis">
        <div className="setting-label">外观主题</div>
        <p className="setting-desc mt8">
          三套主题的差别是<b>底色调、卡片对比与字号观感</b>，内容与结构完全一致。切换立即生效，下次打开仍沿用；
          穿越后为了省电，优先用暗色。
        </p>
        <div className="row-wrap mt8">
          <span className="chip chip-accent">当前：{current.name}</span>
          {battery && <span className="chip chip-red">省电模式生效中 · 强制暗色</span>}
        </div>
      </div>

      <div className="section-title">选择主题</div>
      <div className="theme-cards">
        {THEMES.map((t) => (
          <button
            key={t.id}
            className={`theme-card${theme === t.id ? ' selected' : ''}`}
            aria-pressed={theme === t.id}
            aria-label={`切换到${t.name}`}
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

      <div className="section-title">预览</div>
      <div className="card">
        <div className="row" style={{ gap: 6 }}>
          <IconBattery />
          <div className="setting-label">卡片、正文与强调色</div>
        </div>
        <p className="setting-desc mt8">
          这是正文在当前主题下的观感。强调色用于标题、链接与「使用中」标记，卡片底色与描边决定长时间阅读的对比度。
        </p>
        <div className="row-wrap mt8">
          <span className="chip chip-accent">强调色</span>
          <span className="chip">普通标签</span>
          <span className="chip chip-red">风险提示</span>
        </div>
      </div>

      <div className="card">
        <p className="map-note">
          省电模式开启时会强制使用暗色主题（不改变你选中的主题），关闭后自动回到所选主题。开关在「设置 → 省电」。
        </p>
        <button className="btn btn-ghost mt8" onClick={onBack}>返回设置</button>
      </div>
    </>
  )
}

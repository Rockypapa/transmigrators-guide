import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export type ThemeName = 'dark' | 'paper' | 'clean'

export const THEMES: { id: ThemeName; name: string; desc: string; swatch: string }[] = [
  { id: 'dark', name: '暗色省电', desc: 'OLED 友好，穿越氛围，默认', swatch: '#e0a33e' },
  { id: 'paper', name: '复古纸质', desc: '米黄纸面，翻阅古籍质感', swatch: '#8a5416' },
  { id: 'clean', name: '现代极简', desc: '白底卡片，查阅效率优先', swatch: '#2a62c9' },
]

interface ThemeCtx {
  theme: ThemeName
  setTheme: (t: ThemeName) => void
  /** 省电模式：强制暗色 + 极简界面 */
  battery: boolean
  setBattery: (b: boolean) => void
}

const Ctx = createContext<ThemeCtx | null>(null)

const THEME_KEY = 'czzn.theme'
const BATTERY_KEY = 'czzn.battery'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(() => {
    try {
      return (localStorage.getItem(THEME_KEY) as ThemeName) || 'dark'
    } catch {
      return 'dark'
    }
  })
  const [battery, setBatteryState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BATTERY_KEY) === '1'
    } catch {
      return false
    }
  })

  const setTheme = useCallback((t: ThemeName) => {
    setThemeState(t)
    try {
      localStorage.setItem(THEME_KEY, t)
    } catch { /* ignore */ }
  }, [])

  const setBattery = useCallback((b: boolean) => {
    setBatteryState(b)
    try {
      localStorage.setItem(BATTERY_KEY, b ? '1' : '0')
    } catch { /* ignore */ }
  }, [])

  /**
   * 在 render 阶段同步写入 data-theme（幂等）。
   * 必须早于子组件的 canvas 取色：WorldGlobe 在 render 时读取 CSS 变量，
   * 若等 useEffect 才设置，首帧会沿用上一次主题的配色（切主题时也会慢一帧）。
   */
  if (typeof document !== 'undefined') {
    const effective = battery ? 'dark' : theme
    const root = document.documentElement
    if (root.dataset.theme !== effective) root.dataset.theme = effective
    const b = battery ? '1' : '0'
    if (root.dataset.battery !== b) root.dataset.battery = b
  }

  useEffect(() => {
    const root = document.documentElement
    const effective = battery ? 'dark' : theme
    root.dataset.theme = effective
    root.dataset.battery = battery ? '1' : '0'
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', effective === 'paper' ? '#ece1ca' : effective === 'clean' ? '#F6F7F9' : '#0E0F13')
  }, [theme, battery])

  const value = useMemo(() => ({ theme, setTheme, battery, setBattery }), [theme, setTheme, battery, setBattery])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useTheme(): ThemeCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}

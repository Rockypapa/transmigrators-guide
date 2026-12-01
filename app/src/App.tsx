import { useCallback, useEffect, useRef, useState } from 'react'
import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { ThemeProvider } from './theme'
import { IconBack, IconGlobe, IconHome, IconLibrary, IconSearch, IconSettings, IconTimeline, SideRail, TabBar, TopBar } from './components/Layout'
import type { TabDef } from './components/Layout'
import { ToastHost, toast } from './components/Toast'
import { HomePage } from './pages/HomePage'
import { DynastyDetail, TimelinePage } from './pages/TimelinePage'
import { MapPage } from './pages/MapPage'
import { GoldenFingerDetail, GoldenFingerPage, TechNodeDetail } from './pages/GoldenFingerPage'
import { SurvivalDetail, SurvivalPage } from './pages/SurvivalPage'
import { MedicalDetail, MedicalPage } from './pages/MedicalPage'
import { CultureDetail, CulturePage } from './pages/CulturePage'
import { MineralPage } from './pages/MineralPage'
import { BoardBar, LibrarySelect } from './pages/LibraryPage'
import { SearchPage } from './pages/SearchPage'
import { SettingsPage } from './pages/SettingsPage'
import { ThemePage } from './pages/ThemePage'
import { BOARD_NAMES, cultureSearchTarget, getCulture, getDynasty, getEra, getGoldenFinger, getMedical, getMineralSite, getSurvival, getTechCatalogItem, timelineMeta } from './data/access'
import type { LibraryBoard } from './data/access'

const TABS: TabDef[] = [
  { id: 'home', label: '首页', icon: () => <IconHome /> },
  { id: 'timeline', label: '王朝', icon: () => <IconTimeline /> },
  { id: 'map', label: '疆域图', icon: () => <IconGlobe /> },
  { id: 'library', label: '百科', icon: () => <IconLibrary /> },
  { id: 'settings', label: '设置', icon: () => <IconSettings /> },
]

const TAB_TITLES: Record<string, string> = {
  home: '穿越者指南',
  timeline: '王朝知识库',
  map: '疆域格局图',
  library: '知识百科',
  settings: '设置',
}

/** 详情栈：大板块 / 科技条目 / 医学条目 / 文化条目 / 求生条目 / 政权 / 时代 / 外观主题（推入栈，TabBar 保留） */
type StackEntry =
  | { kind: 'board'; id: LibraryBoard }
  | { kind: 'golden'; id: string }
  | { kind: 'technode'; id: string }
  | { kind: 'medical'; id: string }
  | { kind: 'culture'; id: string }
  | { kind: 'survival'; id: string }
  | { kind: 'dynasty'; id: string }
  | { kind: 'era'; id: string }
  | { kind: 'theme' }

/** 每种栈层归属哪个一级 tab（求生条目并入「百科」，主题页归属「设置」） */
const TAB_OF_KIND: Record<StackEntry['kind'], string> = {
  board: 'library',
  golden: 'library',
  technode: 'library',
  medical: 'library',
  culture: 'library',
  survival: 'library',
  dynasty: 'timeline',
  era: 'map',
  theme: 'settings',
}

/** 面包屑上一级：条目归属的板块 / 大板块 */
const PARENT_OF_KIND: Record<StackEntry['kind'], string> = {
  board: TAB_TITLES.library,
  golden: BOARD_NAMES.tech,
  technode: BOARD_NAMES.tech,
  medical: BOARD_NAMES.medical,
  culture: BOARD_NAMES.culture,
  survival: BOARD_NAMES.survival,
  dynasty: TAB_TITLES.timeline,
  era: TAB_TITLES.map,
  theme: TAB_TITLES.settings,
}

/** 各 tab 的页内筛选状态（切 tab 不丢，02-体验规范 §2.4） */
export interface TimelineFilterState {
  continent: string
  region: string
  q: string
  from: number
  to: number
  /**
   * 时间区间的匹配方式：
   * contain = 政权起止完全落在区间内（默认，v1.1.0 起）
   * overlap = 存续期与区间有交集即可
   */
  match: 'contain' | 'overlap'
}
export interface GoldenFilterState {
  domain: string
  /** 'all' 或可行性 id（hand / workshop / workshop-plus / industrial / reference） */
  feasibility: string
  q: string
  /** 只看附有设计图纸的工具/器械 */
  drawingOnly: boolean
  /** 列表排序：按门类分组 / 按制造难度分组 */
  sort: 'domain' | 'difficulty'
}
export interface SurvivalFilterState {
  category: string
  q: string
}
export interface MedicalFilterState {
  category: string
  q: string
}
export interface CultureFilterState {
  category: string
  q: string
  /** 视图：八节条目 / 币制档案 / 跨时空价差 / 贸易路线 */
  view: 'list' | 'money' | 'prices' | 'routes'
}
export interface MineralFilterState {
  category: string
  q: string
  /** 是否显示「后世才发现」的警示矿点 */
  showLater: boolean
}

function Shell() {
  const [tab, setTab] = useState('home')
  const [stack, setStack] = useState<StackEntry[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  /** 疆域图 era 会话保持：切 tab 不重置（02 §2.4） */
  const [mapEraId, setMapEraId] = useState<string | null>(null)
  /** 全球史地时期会话：切 tab 不重置 */
  const [globalPeriodId, setGlobalPeriodId] = useState<string | null>(null)

  const [timelineFilter, setTimelineFilter] = useState<TimelineFilterState>({
    continent: 'all',
    region: 'all',
    q: '',
    from: timelineMeta.range.start,
    to: timelineMeta.range.end,
    match: 'contain',
  })
  const [goldenFilter, setGoldenFilter] = useState<GoldenFilterState>({
    domain: 'all',
    feasibility: 'all',
    q: '',
    drawingOnly: false,
    sort: 'domain',
  })
  const [survivalFilter, setSurvivalFilter] = useState<SurvivalFilterState>({ category: 'all', q: '' })
  const [medicalFilter, setMedicalFilter] = useState<MedicalFilterState>({ category: 'all', q: '' })
  const [cultureFilter, setCultureFilter] = useState<CultureFilterState>({ category: 'all', q: '', view: 'list' })
  const [mineralFilter, setMineralFilter] = useState<MineralFilterState>({ category: 'all', q: '', showLater: false })
  /** 矿藏定位请求（来自搜索或矿点清单），nonce 保证重复点击同一矿点也触发 */
  const [mineralFocus, setMineralFocus] = useState<{ id: string; nonce: number } | null>(null)
  /** 搜索草稿：关闭重开恢复（02 §3.7） */
  const [searchDraft, setSearchDraft] = useState('')
  /** 科技 tab 视图：条目 / 知识图谱 */
  const [goldenView, setGoldenView] = useState<'list' | 'graph'>('list')
  /** 知识图谱聚焦请求（来自科技详情页，nonce 保证重复点击同一节点也触发） */
  const [kgFocus, setKgFocus] = useState<{ id: string; nonce: number } | null>(null)
  const [roadmapSignal, setRoadmapSignal] = useState(0)

  const backBtnRef = useRef<HTMLButtonElement>(null)
  const searchBtnRef = useRef<HTMLButtonElement>(null)
  const lastFocusKey = useRef<string | null>(null)
  const scrollMem = useRef<Record<string, number>>({})
  const suppressPop = useRef(false)
  const backArmed = useRef(false)

  const top = stack.length > 0 ? stack[stack.length - 1] : null
  const inSearch = searchOpen

  /* ---------- 页面标识（滚动记忆 / 标题 / 焦点） ---------- */
  const pageKey = inSearch
    ? 'search'
    : top
      ? `${top.kind}:${'id' in top ? top.id : ''}`
      : `tab:${tab}`

  const activeTab = top ? TAB_OF_KIND[top.kind] : tab

  /* ---------- 历史栈：推入时 pushState，UI 关闭时回退一格 ---------- */
  const pushDetail = useCallback((entry: StackEntry) => {
    setStack((s) => [...s, entry].slice(-10))
    try {
      history.pushState({ czzn: true }, '')
    } catch { /* 隐私模式等场景下降级为纯内存栈 */ }
  }, [])

  const openSearch = useCallback(() => {
    setSearchOpen(true)
    try {
      history.pushState({ czzn: true }, '')
    } catch { /* ignore */ }
  }, [])

  /** UI 触发的关闭：同步消费一条历史记录，避免堆积 */
  const uiClose = useCallback((close: () => void) => {
    suppressPop.current = true
    window.setTimeout(() => { suppressPop.current = false }, 600)
    try {
      history.back()
    } catch { /* ignore */ }
    close()
  }, [])

  const closeTop = useCallback(() => {
    if (searchOpen) {
      setSearchOpen(false)
      return
    }
    setStack((s) => s.slice(0, -1))
  }, [searchOpen])

  /* ---------- 知识图谱：科技 tab 下的二级视图 ----------
   * 进入时压一条历史记录、离开时消费掉，这样顶栏返回键、硬件返回键、
   * 点「科技条目」分段、切 tab 四条路径都能回到列表。 */
  const graphEntry = useRef(false)

  const enterGraph = useCallback(() => {
    setGoldenView('graph')
    graphEntry.current = true
    try { history.pushState({ czzn: true }, '') } catch { /* ignore */ }
  }, [])

  const leaveGraph = useCallback(() => {
    const had = graphEntry.current
    graphEntry.current = false
    setGoldenView('list')
    if (!had) return
    suppressPop.current = true
    window.setTimeout(() => { suppressPop.current = false }, 600)
    try { history.back() } catch { /* ignore */ }
  }, [])

  /* ---------- 硬件返回 / 浏览器返回 ---------- */
  useEffect(() => {
    const onPop = () => {
      if (suppressPop.current) {
        suppressPop.current = false
        return
      }
      /* 图谱是当前板块的二级视图：先退出图谱，再逐级出栈 */
      if (goldenView === 'graph') {
        graphEntry.current = false
        setGoldenView('list')
        return
      }
      if (stack.length > 0 || searchOpen) {
        closeTop()
        return
      }
      // 根页面：Web 端放行（浏览器自行返回/离开）
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [stack.length, searchOpen, closeTop, goldenView])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let handle: { remove: () => void } | null = null
    void CapacitorApp.addListener('backButton', () => {
      if (goldenView === 'graph') {
        graphEntry.current = false
        setGoldenView('list')
        return
      }
      if (stack.length > 0 || searchOpen) {
        closeTop()
        return
      }
      // 根页面：再按一次退出
      if (backArmed.current) {
        void CapacitorApp.exitApp()
        return
      }
      backArmed.current = true
      toast('再按一次退出')
      window.setTimeout(() => { backArmed.current = false }, 2000)
    }).then((h) => { handle = h })
    return () => { handle?.remove() }
  }, [stack.length, searchOpen, closeTop, goldenView])

  /* ---------- 滚动位置记忆（切 tab / 出栈恢复） ---------- */
  useEffect(() => {
    const mem = scrollMem.current
    const k = pageKey
    return () => { mem[k] = window.scrollY }
  }, [pageKey])

  useEffect(() => {
    const saved = scrollMem.current[pageKey]
    requestAnimationFrame(() => {
      // instant：避免被 html { scroll-behavior: smooth } 变成动画滚动
      window.scrollTo({ top: saved ?? 0, behavior: 'instant' })
    })
  }, [pageKey])

  /* ---------- 焦点管理（02 §7.3） ---------- */
  const prevSearch = useRef(false)
  useEffect(() => {
    if (prevSearch.current && !searchOpen) {
      // 搜索关闭：焦点回 TopBar 搜索图标
      requestAnimationFrame(() => searchBtnRef.current?.focus())
    }
    prevSearch.current = searchOpen
  }, [searchOpen, pageKey])

  const prevStackLen = useRef(0)
  useEffect(() => {
    const grew = stack.length > prevStackLen.current
    requestAnimationFrame(() => {
      if (grew) {
        // 推入：焦点移到 TopBar 返回钮
        backBtnRef.current?.focus()
      } else if (stack.length < prevStackLen.current) {
        // 出栈：焦点恢复到触发卡片
        const key = lastFocusKey.current
        const el = key ? document.querySelector<HTMLElement>(`[data-focus-key="${key}"]`) : null
        if (el) {
          el.focus()
          lastFocusKey.current = null
        } else {
          backBtnRef.current?.focus()
        }
      }
    })
    prevStackLen.current = stack.length
  }, [pageKey, stack.length])

  /* ---------- 打开详情的统一入口（记录触发元素，供焦点恢复） ---------- */
  const withTrigger = useCallback((fn: (id: string) => void) => {
    return (id: string) => {
      const el = document.activeElement as HTMLElement | null
      lastFocusKey.current = el?.dataset?.focusKey ?? null
      fn(id)
    }
  }, [])

  const openGolden = useCallback((id: string) => pushDetail({ kind: 'golden', id }), [pushDetail])
  const openTechNode = useCallback((id: string) => pushDetail({ kind: 'technode', id }), [pushDetail])
  const openMedical = useCallback((id: string) => pushDetail({ kind: 'medical', id }), [pushDetail])
  const openCulture = useCallback((id: string) => pushDetail({ kind: 'culture', id }), [pushDetail])
  const openSurvival = useCallback((id: string) => {
    /* 求生已并入「百科」：打开条目时把一级 tab 切到百科，返回时落在板块选择页 */
    setTab('library')
    pushDetail({ kind: 'survival', id })
  }, [pushDetail])
  /** 外观主题是设置下的独立页：从首页 chip 进来也能原路返回 */
  const openTheme = useCallback(() => {
    setTab('settings')
    pushDetail({ kind: 'theme' })
  }, [pushDetail])
  const openDynasty = useCallback((id: string) => pushDetail({ kind: 'dynasty', id }), [pushDetail])
  const openEra = useCallback((id: string) => pushDetail({ kind: 'era', id }), [pushDetail])

  /** 进入小板块：大板块列表页本身也是栈中的一层，返回即回到「选择板块」 */
  const openBoard = useCallback((board: LibraryBoard) => {
    setTab('library')
    setGoldenView('list')
    if (board === 'mineral') setMineralFocus(null)
    pushDetail({ kind: 'board', id: board })
  }, [pushDetail])

  /** 小板块之间切换：替换栈顶，不叠加历史 */
  const switchBoard = useCallback((board: LibraryBoard) => {
    setStack((s) => (s.length > 0 && s[s.length - 1].kind === 'board' ? [...s.slice(0, -1), { kind: 'board', id: board }] : [...s, { kind: 'board', id: board }]))
    setGoldenView('list')
    if (board === 'mineral') setMineralFocus(null)
  }, [])

  /** 搜索命中矿点：进入矿藏小板块并定位到该矿点。
   * 必须清掉旧筛选，否则目标矿点可能被上一次的「只看某类 / 只看古代」挡住。 */
  const openMineralSite = useCallback((id: string) => {
    const site = getMineralSite(id)
    setMineralFilter({ category: 'all', q: '', showLater: site?.status === 'later' })
    setTab('library')
    setGoldenView('list')
    setMineralFocus((f) => ({ id, nonce: (f?.nonce ?? 0) + 1 }))
    pushDetail({ kind: 'board', id: 'mineral' })
  }, [pushDetail])

  /** 搜索命中文化经商：八节条目直接进详情；币制 / 价差 / 路线回到对应视图 */
  const openCultureHit = useCallback((id: string) => {
    const target = cultureSearchTarget(id)
    if (target?.kind === 'guide') {
      setTab('library')
      pushDetail({ kind: 'culture', id })
      return
    }
    setCultureFilter({
      category: 'all',
      q: '',
      view: target?.kind === 'money' ? 'money' : target?.kind === 'route' ? 'routes' : 'prices',
    })
    setTab('library')
    setGoldenView('list')
    pushDetail({ kind: 'board', id: 'culture' })
  }, [pushDetail])

  /** 从科技详情跳知识图谱：详情页那条历史记录由图谱接管，不再额外压栈 */
  const openKnowledge = useCallback((nodeId: string) => {
    const reuse = stack.length > 0
    /* 图谱属于科技小板块：保留/补一层板块栈，返回时先回条目列表，再回板块选择 */
    setStack([{ kind: 'board', id: 'tech' }])
    setGoldenView('graph')
    setKgFocus((f) => ({ id: nodeId, nonce: (f?.nonce ?? 0) + 1 }))
    setTab('library')
    graphEntry.current = true
    if (!reuse) {
      try { history.pushState({ czzn: true }, '') } catch { /* ignore */ }
    }
  }, [stack.length])

  /* ---------- Esc：关闭搜索 / 清除草稿（02 §3.7） ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && searchOpen) {
        if (searchDraft) setSearchDraft('')
        else uiClose(() => setSearchOpen(false))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [searchOpen, searchDraft, uiClose])

  /* ---------- 标题 / 面包屑 ---------- */
  const parentTitle = top ? PARENT_OF_KIND[top.kind] : ''
  const currentName = top
    ? top.kind === 'board'
      ? BOARD_NAMES[top.id]
      : top.kind === 'golden'
        ? getGoldenFinger(top.id)?.title ?? '科技条目'
        : top.kind === 'technode'
          ? getTechCatalogItem(top.id)?.name ?? '科技节点'
          : top.kind === 'medical'
          ? getMedical(top.id)?.title ?? '医学条目'
          : top.kind === 'culture'
            ? getCulture(top.id)?.title ?? '文化经商条目'
            : top.kind === 'survival'
            ? getSurvival(top.id)?.title ?? '生存条目'
            : top.kind === 'dynasty'
              ? getDynasty(top.id)?.name ?? '政权档案'
              : top.kind === 'theme'
                ? '外观主题'
                : getEra(top.id)?.name ?? '疆域图'
    : ''
  const title = inSearch
    ? '搜索'
    : top
      ? top.kind === 'board' && top.id === 'tech' && goldenView === 'graph'
        ? `${TAB_TITLES.library} / ${BOARD_NAMES.tech} / 知识图谱`
        : `${parentTitle} / ${currentName}`
      : tab === 'library' && goldenView === 'graph'
        ? `${TAB_TITLES.library} / ${BOARD_NAMES.tech} / 知识图谱`
        : TAB_TITLES[tab]

  /** 有没有可返回的上一级：搜索 / 详情栈 / 知识图谱 */
  const canBack = inSearch || stack.length > 0 || (tab === 'library' && goldenView === 'graph')

  const goBack = () => {
    if (goldenView === 'graph') leaveGraph()
    else if (inSearch || stack.length > 0) uiClose(closeTop)
  }

  const goTab = (id: string) => {
    /* 图谱是二级视图：切换 tab 等同离开，顺手消费它的历史记录 */
    if (goldenView === 'graph') leaveGraph()
    setStack([])
    setTab(id)
  }

  return (
    <div className="app-shell">
      <div className="app-main">
        <TopBar
          title={title}
          left={
            canBack ? (
              <button
                ref={backBtnRef}
                className="back-btn"
                aria-label="返回"
                onClick={goBack}
              >
                <IconBack />
              </button>
            ) : undefined
          }
          right={
            inSearch ? undefined : (
              <>
                <button
                  className="topbar-search"
                  aria-label="搜索"
                  onClick={openSearch}
                >
                  <IconSearch />
                  <span>搜索生存 / 科技 / 医学 / 矿藏…</span>
                </button>
                <button
                  ref={searchBtnRef}
                  className="topbar-btn topbar-search-icon"
                  aria-label="搜索"
                  onClick={openSearch}
                >
                  <IconSearch />
                </button>
              </>
            )
          }
        />

        {top && (
          <nav className="breadcrumb" aria-label="面包屑">
            <button onClick={() => goTab('home')}>首页</button>
            <span className="sep">/</span>
            <button onClick={() => goTab(activeTab)}>{parentTitle}</button>
            <span className="sep">/</span>
            <span>{currentName}</span>
          </nav>
        )}

        <main className="content">
          {inSearch && (
            <div className="page-anim">
              <SearchPage
                draft={searchDraft}
                onDraftChange={setSearchDraft}
                onGolden={(id) => { setSearchOpen(false); openGolden(id) }}
                onTechNode={(id) => { setSearchOpen(false); openTechNode(id) }}
                onMedical={(id) => { setSearchOpen(false); openMedical(id) }}
                onCulture={(id) => { setSearchOpen(false); openCultureHit(id) }}
                onMineral={(id) => { setSearchOpen(false); openMineralSite(id) }}
                onSurvival={(id) => { setSearchOpen(false); openSurvival(id) }}
                onDynasty={(id) => { setSearchOpen(false); openDynasty(id) }}
                onEra={(id) => { setSearchOpen(false); openEra(id) }}
                onGlobal={(id) => { setSearchOpen(false); setGlobalPeriodId(id); goTab('map') }}
              />
            </div>
          )}

          {!inSearch && top?.kind === 'golden' && (
            <div className="page-anim">
              <GoldenFingerDetail
                id={top.id}
                onBack={() => uiClose(closeTop)}
                onGolden={withTrigger(openGolden)}
                onOpenKnowledge={openKnowledge}
              />
            </div>
          )}

          {!inSearch && top?.kind === 'technode' && (
            <div className="page-anim">
              <TechNodeDetail
                id={top.id}
                onBack={() => uiClose(closeTop)}
                onSelectNode={withTrigger(openTechNode)}
                onSelectEntry={withTrigger(openGolden)}
                onOpenKnowledge={openKnowledge}
              />
            </div>
          )}

          {!inSearch && top?.kind === 'medical' && (
            <div className="page-anim">
              <MedicalDetail
                id={top.id}
                onBack={() => uiClose(closeTop)}
                onMedical={withTrigger(openMedical)}
              />
            </div>
          )}

          {!inSearch && top?.kind === 'culture' && (
            <div className="page-anim">
              <CultureDetail
                id={top.id}
                onBack={() => uiClose(closeTop)}
                onCulture={withTrigger(openCulture)}
              />
            </div>
          )}

          {!inSearch && top?.kind === 'board' && (
            <div className="page-anim">
              <BoardBar
                current={top.id}
                onBack={() => goTab('library')}
                onSwitch={(board) => { if (goldenView === 'graph') leaveGraph(); switchBoard(board) }}
              />
              {top.id === 'tech' ? (
                <GoldenFingerPage
                  filter={goldenFilter}
                  onFilterChange={setGoldenFilter}
                  onSelect={withTrigger(openGolden)}
                  onSelectNode={withTrigger(openTechNode)}
                  view={goldenView}
                  onViewChange={(v) => { if (v === 'graph') { if (goldenView !== 'graph') enterGraph() } else leaveGraph() }}
                  kgFocusId={kgFocus ? `${kgFocus.id}#${kgFocus.nonce}` : null}
                  onKgFocusConsumed={() => setKgFocus(null)}
                />
              ) : top.id === 'medical' ? (
                <MedicalPage
                  filter={medicalFilter}
                  onFilterChange={setMedicalFilter}
                  onSelect={withTrigger(openMedical)}
                  onFirst={withTrigger(openMedical)}
                />
              ) : top.id === 'survival' ? (
                <SurvivalPage
                  filter={survivalFilter}
                  onFilterChange={setSurvivalFilter}
                  onSelect={withTrigger(openSurvival)}
                  onChain={withTrigger(openSurvival)}
                />
              ) : top.id === 'culture' ? (
                <CulturePage
                  filter={cultureFilter}
                  onFilterChange={setCultureFilter}
                  onSelect={withTrigger(openCulture)}
                  onFirst={withTrigger(openCulture)}
                />
              ) : (
                <MineralPage
                  filter={mineralFilter}
                  onFilterChange={setMineralFilter}
                  focusSite={mineralFocus}
                />
              )}
            </div>
          )}

          {!inSearch && top?.kind === 'survival' && (
            <div className="page-anim">
              <SurvivalDetail
                id={top.id}
                onBack={() => uiClose(closeTop)}
                onSurvival={withTrigger(openSurvival)}
              />
            </div>
          )}

          {!inSearch && top?.kind === 'dynasty' && (
            <div className="page-anim">
              <DynastyDetail
                id={top.id}
                onBack={() => uiClose(closeTop)}
                onOpenEra={openEra}
                onGoGolden={() => openBoard('tech')}
              />
            </div>
          )}

          {!inSearch && top?.kind === 'era' && (
            <div className="page-anim">
              <MapPage
                key={top.id}
                eraId={top.id}
                lockChina
                onEraChange={setMapEraId}
                onDynasty={withTrigger(openDynasty)}
                globalPeriodId={globalPeriodId}
                onGlobalPeriodChange={setGlobalPeriodId}
              />
            </div>
          )}

          {!inSearch && top?.kind === 'theme' && (
            <div className="page-anim">
              <ThemePage onBack={() => uiClose(closeTop)} />
            </div>
          )}

          {!inSearch && !top && tab === 'home' && (
            <div className="page-anim page-anim-tab">
              <HomePage
              onTab={goTab}
              onGolden={withTrigger(openGolden)}
              onTechNode={withTrigger(openTechNode)}
              onMedical={withTrigger(openMedical)}
              onCulture={withTrigger(openCulture)}
              onSurvival={withTrigger(openSurvival)}
              onBoard={openBoard}
              onSearch={openSearch}
              onTheme={openTheme}
              onRoadmap={() => {
                goTab('settings')
                setRoadmapSignal((n) => n + 1)
              }}
            />
            </div>
          )}
          {!inSearch && !top && tab === 'timeline' && (
            <div className="page-anim page-anim-tab">
              <TimelinePage
              filter={timelineFilter}
              onFilterChange={setTimelineFilter}
              onSelect={withTrigger(openDynasty)}
            />
            </div>
          )}
          {!inSearch && !top && tab === 'map' && (
            <div className="page-anim page-anim-tab">
              <MapPage
                eraId={mapEraId}
                onEraChange={setMapEraId}
                onDynasty={withTrigger(openDynasty)}
                globalPeriodId={globalPeriodId}
                onGlobalPeriodChange={setGlobalPeriodId}
              />
            </div>
          )}
          {!inSearch && !top && tab === 'library' && (
            <div className="page-anim page-anim-tab">
              <LibrarySelect onOpenBoard={openBoard} />
            </div>
          )}
          {!inSearch && !top && tab === 'settings' && (
            <div className="page-anim page-anim-tab">
              <SettingsPage roadmapSignal={roadmapSignal} onOpenTheme={openTheme} />
            </div>
          )}
        </main>
      </div>

      {/* TabBar 与 SideRail 互斥：≤840 底部 TabBar / >840 左侧 SideRail（CSS 控制） */}
      {!inSearch && <TabBar tabs={TABS} active={activeTab} onChange={goTab} />}
      {!inSearch && <SideRail tabs={TABS} active={activeTab} onChange={goTab} />}

      <ToastHost />
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <Shell />
    </ThemeProvider>
  )
}

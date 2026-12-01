import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { cultureGuides, cultureMoney, culturePrices, cultureRoutes, eras, medicalGuides, mineralSites, polities, searchAll, survivalGuides, techCatalogMeta } from '../data/access'
import type { SearchHit } from '../data/access'
import { IconClose, IconSearch, SegmentedControl, SegmentedPanel } from '../components/Layout'

const HOT = ['取火', '净水', '疟疾', '青霉素', '金矿', '硝石', '白银', '盐引', '香料', '明朝']

const KIND_LABEL: Record<SearchHit['kind'], string> = {
  golden: '科技详解',
  technode: '科技节点',
  medical: '医学',
  survival: '生存',
  dynasty: '政权',
  era: '疆域',
  global: '史地',
  mineral: '矿藏',
  culture: '文化经商',
}

const HIST_KEY = 'czzn.search.history'
const HIST_MAX = 10

function loadHistory(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HIST_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').slice(0, HIST_MAX) : []
  } catch {
    return []
  }
}

function saveHistory(list: string[]) {
  try {
    localStorage.setItem(HIST_KEY, JSON.stringify(list.slice(0, HIST_MAX)))
  } catch { /* ignore */ }
}

/** 关键词高亮：纯 React 节点，不用 innerHTML（防 XSS） */
function highlight(text: string, q: string): ReactNode[] {
  const ql = q.trim().toLowerCase()
  if (!ql) return [text]
  const lower = text.toLowerCase()
  const nodes: ReactNode[] = []
  let last = 0
  let i = lower.indexOf(ql, last)
  let k = 0
  while (i >= 0) {
    if (i > last) nodes.push(text.slice(last, i))
    nodes.push(<mark key={`m${k++}`}>{text.slice(i, i + ql.length)}</mark>)
    last = i + ql.length
    i = lower.indexOf(ql, last)
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export function SearchPage({
  draft,
  onDraftChange,
  onGolden,
  onTechNode,
  onMedical,
  onCulture,
  onMineral,
  onSurvival,
  onDynasty,
  onEra,
  onGlobal,
}: {
  /** 搜索草稿：App 持有，关闭重开恢复（02 §3.7） */
  draft: string
  onDraftChange: (q: string) => void
  onGolden: (id: string) => void
  onTechNode: (id: string) => void
  onMedical: (id: string) => void
  onCulture: (id: string) => void
  onMineral: (id: string) => void
  onSurvival: (id: string) => void
  onDynasty: (id: string) => void
  onEra: (id: string) => void
  onGlobal: (id: string) => void
}) {
  const q = draft
  const [debounced, setDebounced] = useState(draft)
  const [kind, setKind] = useState<'all' | SearchHit['kind']>('all')
  const [history, setHistory] = useState<string[]>(loadHistory)

  /* 输入去抖 150ms */
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(q), 150)
    return () => window.clearTimeout(t)
  }, [q])

  const hits = useMemo(() => searchAll(debounced), [debounced])
  const counts = useMemo(
    () => ({
      all: hits.length,
      golden: hits.filter((h) => h.kind === 'golden').length,
      technode: hits.filter((h) => h.kind === 'technode').length,
      medical: hits.filter((h) => h.kind === 'medical').length,
      culture: hits.filter((h) => h.kind === 'culture').length,
      mineral: hits.filter((h) => h.kind === 'mineral').length,
      survival: hits.filter((h) => h.kind === 'survival').length,
      dynasty: hits.filter((h) => h.kind === 'dynasty').length,
      era: hits.filter((h) => h.kind === 'era').length,
      global: hits.filter((h) => h.kind === 'global').length,
    }),
    [hits],
  )
  const shown = kind === 'all' ? hits : hits.filter((h) => h.kind === kind)
  const groups: SearchHit['kind'][] = kind === 'all' ? ['golden', 'technode', 'medical', 'mineral', 'culture', 'survival', 'dynasty', 'era', 'global'] : [kind]

  const commitHistory = (text: string) => {
    const t = text.trim()
    if (!t) return
    setHistory((h) => {
      const next = [t, ...h.filter((x) => x !== t)].slice(0, HIST_MAX)
      saveHistory(next)
      return next
    })
  }

  const open = (h: SearchHit) => {
    commitHistory(q)
    if (h.kind === 'golden') onGolden(h.id)
    else if (h.kind === 'technode') onTechNode(h.id)
    else if (h.kind === 'medical') onMedical(h.id)
    else if (h.kind === 'culture') onCulture(h.id)
    else if (h.kind === 'mineral') onMineral(h.id)
    else if (h.kind === 'survival') onSurvival(h.id)
    else if (h.kind === 'dynasty') onDynasty(h.id)
    else if (h.kind === 'global') onGlobal(h.id)
    else onEra(h.id)
  }

  return (
    <>
      <div className="search-box">
        <IconSearch />
        <input
          autoFocus
          value={q}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitHistory(q)
          }}
          placeholder="搜生存 / 科技 / 医学 / 矿藏 / 文化经商…"
          enterKeyHint="search"
          aria-label="搜索关键词"
        />
        {q && (
          <button className="search-clear" aria-label="清空输入" onClick={() => onDraftChange('')}>
            <IconClose />
          </button>
        )}
      </div>

      {!q && (
        <>
          {history.length > 0 && (
            <>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="section-title">搜索历史</div>
                <button className="link-btn" onClick={() => { setHistory([]); saveHistory([]) }}>清空</button>
              </div>
              <div className="row-wrap">
                {history.map((h) => (
                  <span className="history-item" key={h}>
                    <button className="h-text" onClick={() => onDraftChange(h)}>{h}</button>
                    <button
                      className="h-del"
                      aria-label={`删除历史：${h}`}
                      onClick={() => setHistory((list) => { const next = list.filter((x) => x !== h); saveHistory(next); return next })}
                    >
                      <IconClose />
                    </button>
                  </span>
                ))}
              </div>
            </>
          )}

          <div className="section-title">热门搜索</div>
          <div className="row-wrap">
            {HOT.map((h) => (
              <button key={h} className="chip chip-btn" onClick={() => onDraftChange(h)}>{h}</button>
            ))}
          </div>

          <div className="card">
            <p className="setting-desc">
              搜索范围覆盖：{survivalGuides.length} 篇生存基座（求生指南）、科技总目录 {techCatalogMeta.total} 项（{techCatalogMeta.entries} 篇详解 + {techCatalogMeta.nodes} 个科技节点）、{medicalGuides.length} 篇疾病医学、{mineralSites.length} 处矿藏（古今地名/矿种/开采方法）、{cultureGuides.length} 篇文化经商（另有 {cultureMoney.length} 条币制、{culturePrices.length} 类价差、{cultureRoutes.length} 条路线）、{polities.length} 个政权档案（名称/皇族/都城/君主/大事记）、{eras.length} 个时代疆域描述。
              更多模块上线后自动纳入检索。
            </p>
          </div>
        </>
      )}

      {q && (
        <>
          <SegmentedControl
            idPrefix="search"
            label="结果分类"
            value={kind}
            onChange={(v) => setKind(v as typeof kind)}
            items={[
              { id: 'all', label: '全部', count: counts.all },
              { id: 'survival', label: KIND_LABEL.survival, count: counts.survival },
              { id: 'golden', label: KIND_LABEL.golden, count: counts.golden },
              { id: 'technode', label: KIND_LABEL.technode, count: counts.technode },
              { id: 'medical', label: KIND_LABEL.medical, count: counts.medical },
              { id: 'culture', label: KIND_LABEL.culture, count: counts.culture },
              { id: 'mineral', label: KIND_LABEL.mineral, count: counts.mineral },
              { id: 'dynasty', label: KIND_LABEL.dynasty, count: counts.dynasty },
              { id: 'era', label: KIND_LABEL.era, count: counts.era },
              { id: 'global', label: KIND_LABEL.global, count: counts.global },
            ]}
          />

          {shown.length === 0 && (
            <div className="empty">
              <span>没有找到「{q}」相关内容</span>
              <span className="tiny">换个词试试，或从热门搜索里挑一个</span>
              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                {HOT.slice(0, 4).map((h) => (
                  <button key={h} className="chip chip-btn" onClick={() => onDraftChange(h)}>{h}</button>
                ))}
              </div>
            </div>
          )}

          <SegmentedPanel idPrefix="search" active={kind}>
            {groups.map((g) => {
              const list = hits.filter((h) => h.kind === g)
              if (list.length === 0) return null
              return (
                <div key={g} className="result-group">
                  <div className="result-group-title">
                    {KIND_LABEL[g]}<span className="count">{list.length}</span>
                  </div>
                  <ul className="result-list">
                    {list.map((h) => (
                      <li key={`${h.kind}-${h.id}`}>
                        <button
                          className="result-item"
                          data-focus-key={`${h.kind}-${h.id}`}
                          onClick={() => open(h)}
                        >
                          <span className="chip chip-accent">{KIND_LABEL[h.kind]}</span>
                          <span className="result-main">
                            <span className="result-title">{highlight(h.title, debounced)}</span>
                            <br />
                            <span className="result-sub">{h.subtitle}</span>
                            {h.snippet && (
                              <span className="result-snippet">
                                <span className="tiny muted">{h.snippet.field}：</span>
                                {highlight(h.snippet.text, debounced)}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </SegmentedPanel>
        </>
      )}
    </>
  )
}

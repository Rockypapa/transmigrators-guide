import type { ReactNode } from 'react'
import { numericColumns, numClass } from '../num-col'

/**
 * 极简 Markdown 渲染器：支持段落 / 无序列表 / 有序列表 / 表格 / 粗体 / 行内代码
 * 只覆盖内容源用到的语法，够用且零依赖。
 */

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = regex.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('**')) {
      nodes.push(<strong key={`${keyPrefix}-b${i}`}>{tok.slice(2, -2)}</strong>)
    } else {
      nodes.push(<code key={`${keyPrefix}-c${i}`}>{tok.slice(1, -1)}</code>)
    }
    last = m.index + tok.length
    i++
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

function splitRow(line: string): string[] {
  return line
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim())
}

export function Markdown({ source }: { source: string }) {
  const lines = source.split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let key = 0

  while (i < lines.length) {
    const line = lines[i]

    if (!line.trim()) {
      i++
      continue
    }

    if (line.trimStart().startsWith('|')) {
      const rows: string[][] = []
      while (i < lines.length && lines[i].trimStart().startsWith('|')) {
        const cells = splitRow(lines[i])
        if (!cells.every((c) => /^-{2,}$/.test(c))) rows.push(cells)
        i++
      }
      const [head, ...body] = rows
      /* 01 §4.7 数值列自动识别：≥60% 单元格为数值样式的列右对齐 + tabular-nums */
      const numCols = numericColumns(body.length > 0 ? body : rows)
      /* 02 §9.1-9：表格外层 overflow-x:auto，防止 360px 屏宽表格顶破取景框整页横滚 */
      blocks.push(
        <div className="md-table-scroll" key={`t${key++}`}>
          <table>
            {head && (
              <thead>
                <tr>{head.map((c, ci) => <th key={ci} className={numClass(numCols, ci)}>{renderInline(c, `th${ci}`)}</th>)}</tr>
              </thead>
            )}
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri}>{r.map((c, ci) => <td key={ci} className={numClass(numCols, ci)}>{renderInline(c, `td${ri}-${ci}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''))
        i++
      }
      blocks.push(
        <ul key={`ul${key++}`}>
          {items.map((it, ii) => <li key={ii}>{renderInline(it, `li${ii}`)}</li>)}
        </ul>,
      )
      continue
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''))
        i++
      }
      blocks.push(
        <ol key={`ol${key++}`}>
          {items.map((it, ii) => <li key={ii}>{renderInline(it, `oi${ii}`)}</li>)}
        </ol>,
      )
      continue
    }

    const para: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trimStart().startsWith('|') &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      para.push(lines[i])
      i++
    }
    blocks.push(<p key={`p${key++}`}>{renderInline(para.join(' '), `pp${key}`)}</p>)
  }

  return <div className="md">{blocks}</div>
}

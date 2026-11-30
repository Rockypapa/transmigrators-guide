/**
 * 表格数值列自动识别（01 §4.7："618 / 前221 / 1999 位数不一仍对齐"）。
 *
 * 规则：某列 ≥60% 的非空单元格匹配数值样式（数字 / 前×世纪 / 正负号 / 连接号 /
 * 约 / 度数 / 百分号 / 全角句点，长度 ≤12）即判定为数值列，该列 th/td 统一加
 * class="num"（CSS：右对齐 + tabular-nums）。Markdown 表格与 region-table 共用。
 */

const NUM_CELL = /^[前后\d+\-–—~约°%．.]{1,12}$/

export function numericColumns(rows: string[][], threshold = 0.6): Set<number> {
  const cols = new Set<number>()
  if (rows.length === 0) return cols
  const width = Math.max(...rows.map((r) => r.length))
  for (let c = 0; c < width; c++) {
    let total = 0
    let hit = 0
    for (const r of rows) {
      const cell = (r[c] ?? '').trim()
      if (!cell) continue
      total++
      if (NUM_CELL.test(cell)) hit++
    }
    if (total > 0 && hit / total >= threshold) cols.add(c)
  }
  return cols
}

/** 单元格 class：数值列输出 'num' */
export function numClass(cols: Set<number>, ci: number): string | undefined {
  return cols.has(ci) ? 'num' : undefined
}

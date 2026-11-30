import { useEffect, useState } from 'react'

/**
 * 轻量 Toast：模块级订阅，避免 props 钻取。
 * 仅用于非关键反馈（区域点按提示、再按一次退出、对比功能提示）。
 */
let listener: ((msg: string) => void) | null = null

export function toast(msg: string) {
  listener?.(msg)
}

export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    let timer: number | undefined
    listener = (m: string) => {
      setMsg(m)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setMsg(null), 2200)
    }
    return () => {
      listener = null
      window.clearTimeout(timer)
    }
  }, [])

  if (!msg) return null
  return (
    <div className="toast" role="status" aria-live="polite">
      {msg}
    </div>
  )
}

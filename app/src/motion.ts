/**
 * 统一的「是否偏好减弱动效」查询。
 *
 * CSS 的 @media (prefers-reduced-motion: reduce) 只能覆盖 CSS 过渡/动画，
 * 管不到 JS 显式传入的 scrollIntoView({ behavior: 'smooth' })。
 * 02 §3.6/§7.5 要求 reduced-motion 下关闭一切动效，
 * 因此所有编程式平滑滚动前都先过这里，降级为 'auto'。
 */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

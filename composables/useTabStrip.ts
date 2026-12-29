import type { Ref } from 'vue'

/**
 * On phones the folder tabs scroll sideways; bring the current tab into view
 * without moving the page vertically.
 */
export function useTabStrip(strip: Ref<HTMLElement | null>, selector = '[aria-current="page"], [aria-selected="true"]') {
  function reveal() {
    const el = strip.value
    const current = el?.querySelector<HTMLElement>(selector)
    if (!el || !current || el.scrollWidth <= el.clientWidth) return
    const left = current.offsetLeft - (el.clientWidth - current.offsetWidth) / 2
    el.scrollTo({ left: Math.max(0, left), behavior: 'instant' as ScrollBehavior })
  }
  onMounted(() => nextTick(reveal))
  return { reveal }
}

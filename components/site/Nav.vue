<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { imageUrl, isTransformable } from '~/utils/image'
import { COLLAB_LINK, NAV_GROUPS, findGroup, resolveNavPreview, resolveNavRoute, type NavGroupId, type NavItem } from '~/utils/navigation'

/**
 * Adaptive Editorial Morphing Navigation.
 * Desktop: a white pill holds the five groups. The open group fills with a
 * violet tab that pours, through concave fillets, into one shared rounded
 * panel; the tab springs between triggers and the panel reshapes instead of
 * reopening. Each panel sits right after its trigger in the DOM so Tab order
 * stays natural. One cream cutout springs between submenu links.
 * Mobile: fullscreen overlay (SiteNavMobile) driven by the same config.
 */
// The router's own route: Nuxt's injected route in a layout lags behind and
// drops the hash. The hash is read only after mount (the server never sees
// it), so the hydrated markup matches and then updates.
const route = useRouter().currentRoute
const { data: projects } = usePublishedProjects()
const clientHash = ref('')

const routeState = computed(() => resolveNavRoute(route.value.path, route.value.query, clientHash.value))

/* ---------- State ---------- */

const openGroup = ref<NavGroupId | null>(null)
/** Last opened group: keeps the surface sized while it collapses. */
const shownGroup = ref<NavGroupId>('karya')
const highlighted = ref<string | null>(null)
/** Follows `highlighted` after a short hover intent, so sweeping is cheap. */
const previewItem = ref<string | null>(null)
const mobileOpen = ref(false)
const scrolled = ref(false)
const isDesktop = ref(true)
/** Logo colour over sections marked data-nav-theme="dark". */
const theme = ref<'light' | 'dark'>('light')

const ITEMS = new Map<string, NavItem>(NAV_GROUPS.flatMap(group => group.items.map(item => [item.id, item] as const)))

function defaultItem(id: NavGroupId) {
  const group = findGroup(id)!
  const current = routeState.value.group === id ? routeState.value.item : null
  return current ?? group.items[0].id
}

function previewFor(id: NavGroupId) {
  const own = previewItem.value?.startsWith(`${id}:`) ? previewItem.value : defaultItem(id)
  const item = ITEMS.get(own)!
  const content = resolveNavPreview(item, projects.value ?? [])
  const image = content.image && isTransformable(content.image) ? imageUrl(content.image, 640) : content.image
  return { item, ...content, image }
}

/* ---------- Geometry (measured, never hard-coded) ---------- */

/** Measurement origin: every layer is positioned against the header. */
const root = ref<HTMLElement | null>(null)
/** The pill; also the hover/focus region (panels and surface live inside it). */
const bar = ref<HTMLElement | null>(null)
const dot = ref<HTMLElement | null>(null)
const triggers: Partial<Record<NavGroupId, HTMLElement>> = {}
const panels: Partial<Record<NavGroupId, HTMLElement>> = {}
const links = new Map<string, HTMLElement>()

const panelHeights = reactive<Partial<Record<NavGroupId, number>>>({})
/** Pill box, open tab, panel box: all in header coordinates. */
const geo = reactive({ pillTop: 0, pillH: 0, tabX: 0, tabW: 0, panelX: 0, panelW: 0, tabInstant: true })
const cutout = reactive({ x: 0, y: 0, w: 0, h: 0, instant: true })

const surfaceStyle = computed(() => ({
  '--pill-top': `${geo.pillTop}px`,
  '--pill-h': `${geo.pillH}px`,
  '--tab-x': `${geo.tabX}px`,
  '--tab-w': `${geo.tabW}px`,
  '--clip-l': `${Math.max(0, geo.tabX - geo.panelX)}px`,
  '--clip-r': `${Math.max(0, geo.panelX + geo.panelW - geo.tabX - geo.tabW)}px`,
  '--sf-h': `${panelHeights[shownGroup.value] ?? 0}px`,
}))

function setTrigger(id: NavGroupId, el: Element | ComponentPublicInstance | null) {
  if (el instanceof HTMLElement) triggers[id] = el
}
function setPanel(id: NavGroupId, el: Element | ComponentPublicInstance | null) {
  if (el instanceof HTMLElement) panels[id] = el
}
function setLink(id: string, el: Element | ComponentPublicInstance | null) {
  const node = el && '$el' in el ? el.$el : el
  if (node instanceof HTMLElement) links.set(id, node)
  else links.delete(id)
}

/** Layout offset inside `ancestor`, ignoring transforms (mid-animation safe). */
function offsetWithin(el: HTMLElement, ancestor: HTMLElement) {
  let x = 0
  let y = 0
  let node: HTMLElement | null = el
  while (node && node !== ancestor) {
    x += node.offsetLeft
    y += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return { x, y }
}

function measure() {
  if (!root.value || !bar.value) return
  for (const group of NAV_GROUPS) {
    const panel = panels[group.id]
    if (panel) panelHeights[group.id] = panel.offsetHeight
  }
  const pill = offsetWithin(bar.value, root.value)
  geo.pillTop = pill.y
  geo.pillH = bar.value.offsetHeight
  const panel = panels[shownGroup.value]
  if (panel) {
    geo.panelX = offsetWithin(panel, root.value).x
    geo.panelW = panel.offsetWidth
  }
  const trigger = triggers[shownGroup.value]
  if (trigger) {
    geo.tabX = offsetWithin(trigger, root.value).x
    geo.tabW = trigger.offsetWidth
  }
  placeCutout(cutout.instant)
}

let unfreeze = 0
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function placeCutout(instant = false) {
  const link = highlighted.value ? links.get(highlighted.value) : null
  if (!link || !root.value) return
  const own = offsetWithin(link, root.value)
  const moved = own.x !== cutout.x || own.y !== cutout.y
  cutout.x = own.x
  cutout.y = own.y
  cutout.w = link.offsetWidth
  cutout.h = link.offsetHeight
  cutout.instant = instant
  // The mint dot pops on every landing: small, cheap, and it makes the move read.
  if (moved && !instant && dot.value?.animate && !reduceMotion()) {
    dot.value.animate(
      [{ transform: 'scale(0.2)' }, { transform: 'scale(1.45)', offset: 0.55 }, { transform: 'scale(1)' }],
      { duration: 520, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
    )
  }
  if (instant) {
    cancelAnimationFrame(unfreeze)
    unfreeze = requestAnimationFrame(() => {
      unfreeze = requestAnimationFrame(() => (cutout.instant = false))
    })
  }
}

/* ---------- Open / close ---------- */

let openTimer: ReturnType<typeof setTimeout> | undefined
let closeTimer: ReturnType<typeof setTimeout> | undefined
let previewTimer: ReturnType<typeof setTimeout> | undefined
let hoverOpenedAt = 0
let openedAtScroll = 0

function openNow(id: NavGroupId) {
  clearTimeout(closeTimer)
  if (openGroup.value === id) return
  const wasOpen = Boolean(openGroup.value)
  openGroup.value = id
  shownGroup.value = id
  highlighted.value = defaultItem(id)
  previewItem.value = highlighted.value
  openedAtScroll = window.scrollY
  // From closed the tab appears in place; between groups it springs across.
  geo.tabInstant = !wasOpen
  nextTick(() => {
    measure()
    placeCutout(!wasOpen)
    requestAnimationFrame(() => requestAnimationFrame(() => (geo.tabInstant = false)))
  })
}

function close(focusTrigger = false) {
  clearTimeout(openTimer)
  clearTimeout(closeTimer)
  clearTimeout(previewTimer)
  const id = openGroup.value
  openGroup.value = null
  if (focusTrigger && id) triggers[id]?.focus()
}

function onTriggerEnter(id: NavGroupId, event: PointerEvent) {
  if (event.pointerType !== 'mouse') return
  clearTimeout(openTimer)
  clearTimeout(closeTimer)
  // Hover intent: a short wait from closed, nearly none while morphing.
  openTimer = setTimeout(() => {
    if (openGroup.value !== id) hoverOpenedAt = performance.now()
    openNow(id)
  }, openGroup.value ? 40 : 100)
}

function onTriggerLeave() {
  clearTimeout(openTimer)
}

function onTriggerClick(id: NavGroupId) {
  clearTimeout(openTimer)
  if (openGroup.value !== id) {
    openNow(id)
    hoverOpenedAt = 0
    return
  }
  // A click right after hover opened the group confirms it instead of closing it.
  if (performance.now() - hoverOpenedAt < 450) return
  close()
}

function onTriggerKey(id: NavGroupId, event: KeyboardEvent) {
  if (event.key !== 'ArrowDown') return
  event.preventDefault()
  openNow(id)
  nextTick(() => links.get(findGroup(id)!.items[0].id)?.focus())
}

function onRegionEnter(event: PointerEvent) {
  if (event.pointerType === 'mouse') clearTimeout(closeTimer)
}

function onRegionLeave(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || !openGroup.value) return
  clearTimeout(openTimer)
  closeTimer = setTimeout(() => close(), 220)
}

function highlight(id: string, immediate = false) {
  highlighted.value = id
  placeCutout()
  clearTimeout(previewTimer)
  if (immediate) previewItem.value = id
  else previewTimer = setTimeout(() => (previewItem.value = id), 110)
}

function onLinkPointer(id: string, event: PointerEvent) {
  if (event.pointerType === 'mouse') highlight(id)
}

/** Leaving the list sends the cutout home: the current page, or the first item. */
function onListLeave(id: NavGroupId, event: PointerEvent) {
  if (event.pointerType !== 'mouse' || openGroup.value !== id) return
  const home = defaultItem(id)
  if (highlighted.value !== home) highlight(home)
}

function onLinkClick() {
  // Same-URL clicks do not change the route, so close here as well.
  close()
}

/* ---------- Mobile ---------- */

const toggle = ref<HTMLButtonElement | null>(null)

function setMobile(value: boolean, restoreFocus = true) {
  if (mobileOpen.value === value) return
  mobileOpen.value = value
  if (!value && restoreFocus) nextTick(() => toggle.value?.focus())
}

/* ---------- Global listeners ---------- */

function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !openGroup.value) return
  const inside = bar.value?.contains(document.activeElement)
  close(Boolean(inside))
}

function onPointerDown(event: PointerEvent) {
  if (openGroup.value && !bar.value?.contains(event.target as Node)) close()
}

function detectTheme() {
  const height = bar.value?.offsetHeight ?? 48
  const y = (geo.pillTop || 16) + height / 2
  const hits = document.elementsFromPoint(Math.max(24, window.innerWidth * 0.08), y)
  const section = hits.map(el => el.closest('[data-nav-theme]')).find(Boolean)
  theme.value = section?.getAttribute('data-nav-theme') === 'dark' ? 'dark' : 'light'
}

let scrollFrame = 0
function onScroll() {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    scrolled.value = window.scrollY > 16
    detectTheme()
    if (openGroup.value && Math.abs(window.scrollY - openedAtScroll) > 160) close()
  })
}

let desktopQuery: MediaQueryList | null = null
function onBreakpoint() {
  isDesktop.value = Boolean(desktopQuery?.matches)
  if (isDesktop.value) setMobile(false, false)
  else close()
}

let resizeObserver: ResizeObserver | null = null

/** After a menu-driven navigation, move focus to the new page's content. */
function focusNewPage() {
  // An anchor link lands on its section; anything else on the page content.
  const anchor = route.value.hash ? document.getElementById(decodeURIComponent(route.value.hash.slice(1))) : null
  const main = anchor ?? document.getElementById('main')
  if (!main) return
  if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1')
  main.focus({ preventScroll: true })
}

/** Set by any link activated inside the header (desktop panel or mobile menu). */
let navigatedFromMenu = false
function onHeaderClick(event: MouseEvent) {
  if ((event.target as Element | null)?.closest('a[href]')) navigatedFromMenu = true
}

watch(() => route.value.fullPath, (_to, from) => {
  clientHash.value = route.value.hash
  const fromMenu = navigatedFromMenu
  navigatedFromMenu = false
  close()
  setMobile(false, false)
  setTimeout(detectTheme, 1300)
  if (!fromMenu) return
  // A query/hash change keeps the page; a new page swaps in after the
  // transition, so wait until its <main> replaces the old one.
  const samePage = from?.split(/[?#]/)[0] === route.value.path
  if (samePage) nextTick(focusNewPage)
  else waitForNewPage(document.getElementById('main'))
})

let pageWait = 0
function waitForNewPage(previous: HTMLElement | null, startedAt = performance.now()) {
  cancelAnimationFrame(pageWait)
  pageWait = requestAnimationFrame(() => {
    const current = document.getElementById('main')
    if (current && current !== previous) focusNewPage()
    else if (performance.now() - startedAt < 5000) waitForNewPage(previous, startedAt)
  })
}

watch(openGroup, (id) => {
  if (id) nextTick(measure)
})

onMounted(() => {
  clientHash.value = route.value.hash
  desktopQuery = window.matchMedia('(min-width: 960px)')
  desktopQuery.addEventListener('change', onBreakpoint)
  isDesktop.value = desktopQuery.matches
  window.addEventListener('keydown', onKey)
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('pointerdown', onPointerDown)
  scrolled.value = window.scrollY > 16
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => measure())
    if (root.value) resizeObserver.observe(root.value)
    if (bar.value) resizeObserver.observe(bar.value)
    for (const panel of Object.values(panels)) if (panel) resizeObserver.observe(panel)
  }
  document.fonts?.ready.then(measure).catch(() => {})
  measure()
  detectTheme()
})

onBeforeUnmount(() => {
  desktopQuery?.removeEventListener('change', onBreakpoint)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('scroll', onScroll)
  document.removeEventListener('pointerdown', onPointerDown)
  resizeObserver?.disconnect()
  clearTimeout(openTimer)
  clearTimeout(closeTimer)
  clearTimeout(previewTimer)
  cancelAnimationFrame(scrollFrame)
  cancelAnimationFrame(unfreeze)
  cancelAnimationFrame(pageWait)
})
</script>

<template>
  <header
    ref="root"
    class="hd"
    :data-theme="theme"
    :data-scrolled="scrolled || undefined"
    :data-mobile-open="mobileOpen || undefined"
    :style="surfaceStyle"
    @click.capture="onHeaderClick"
  >
    <NuxtLink to="/" class="hd__logo" aria-label="Hygione Darriyan — beranda">
      <SiteLogo />
    </NuxtLink>

    <!-- The white pill; the tab, the panel surface and the panels live inside it
         so the whole dropdown is one hover/focus region. -->
    <div
      ref="bar"
      class="hd__pill"
      :data-open="openGroup || undefined"
      @pointerenter="onRegionEnter"
      @pointerleave="onRegionLeave"
    >
      <nav class="hd__nav" aria-label="Navigasi utama">
        <ul class="hd__list">
          <li v-for="(group, index) in NAV_GROUPS" :key="group.id" class="hd__item">
            <button
              :ref="el => setTrigger(group.id, el)"
              :id="`nav-trigger-${group.id}`"
              type="button"
              class="hd__trigger"
              :style="{ '--i': index }"
              :aria-expanded="openGroup === group.id"
              :aria-controls="`nav-panel-${group.id}`"
              :data-route="routeState.group === group.id || undefined"
              @pointerenter="onTriggerEnter(group.id, $event)"
              @pointerleave="onTriggerLeave"
              @click="onTriggerClick(group.id)"
              @keydown="onTriggerKey(group.id, $event)"
            >
              <span class="hd__label">
                {{ group.label }}
                <SiteDrawLine mode="persist" :active="routeState.group === group.id" class="hd__line" />
              </span>
              <svg class="hd__caret" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </button>

            <!-- Panel content lives after its trigger, so Tab order is natural. -->
            <div
              :id="`nav-panel-${group.id}`"
              :ref="el => setPanel(group.id, el)"
              class="cv"
              :data-state="openGroup === group.id ? 'open' : 'closed'"
              :inert="openGroup !== group.id || undefined"
            >
              <div class="cv__intro" aria-hidden="true">
                <span class="cv__index">{{ String(index + 1).padStart(2, '0') }} / {{ String(NAV_GROUPS.length).padStart(2, '0') }}</span>
                <p class="cv__title">
                  <span
                    v-for="(char, charIndex) in [...group.title]"
                    :key="charIndex"
                    class="cv__char"
                    :style="{ '--c': charIndex }"
                  >{{ char === ' ' ? '\u00A0' : char }}</span><span class="cv__char cv__title-dot" :style="{ '--c': group.title.length }">.</span>
                </p>
                <span class="cv__dash" />
                <p class="cv__blurb">{{ group.blurb }}</p>
              </div>

              <ul class="cv__list" @pointerleave="onListLeave(group.id, $event)">
                <li v-for="(item, itemIndex) in group.items" :key="item.id" class="cv__entry" :style="{ '--i': itemIndex }">
                  <NuxtLink
                    :ref="el => setLink(item.id, el)"
                    :to="item.to"
                    class="cv__link"
                    :data-variant="item.variant"
                    :data-hl="highlighted === item.id || undefined"
                    :aria-current="routeState.item === item.id ? 'page' : 'false'"
                    @pointerenter="onLinkPointer(item.id, $event)"
                    @focus="highlight(item.id, true)"
                    @click="onLinkClick"
                  >
                    <span class="cv__type">
                      <span class="cv__face is-rest">{{ item.label }}</span>
                      <span class="cv__face is-hl" aria-hidden="true">{{ item.label }}</span>
                    </span>
                    <svg class="cv__arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9 9 3M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" /></svg>
                  </NuxtLink>
                </li>
              </ul>

              <div class="cv__preview" aria-hidden="true">
                <template v-if="shownGroup === group.id">
                  <NuxtLink :to="previewFor(group.id).item.to" class="pv" tabindex="-1" @click="onLinkClick">
                    <span class="pv__frame">
                      <Transition name="pv">
                        <img
                          v-if="previewFor(group.id).image"
                          :key="previewFor(group.id).image!"
                          class="pv__img"
                          :src="previewFor(group.id).image!"
                          alt=""
                          width="640"
                          height="400"
                          decoding="async"
                        >
                        <span v-else :key="`plate-${previewFor(group.id).item.id}`" class="pv__plate">
                          <span class="pv__plate-dot" />
                          <span class="pv__plate-text">{{ previewFor(group.id).item.label }}</span>
                        </span>
                      </Transition>
                    </span>
                    <span class="pv__cap">
                      <Transition name="pvc" mode="out-in">
                        <span :key="previewFor(group.id).caption" class="pv__cap-text">{{ previewFor(group.id).caption }}</span>
                      </Transition>
                      <svg class="pv__arrow" viewBox="0 0 12 12"><path d="M3 9 9 3M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" /></svg>
                    </span>
                  </NuxtLink>
                </template>
              </div>
            </div>
          </li>
        </ul>
      </nav>

      <!-- Shared surface: the tab that pours from the trigger, the rounded panel,
           and the one cutout. Positioned against the header, painted under the
           triggers and panel content. -->
      <div class="sf" :data-open="openGroup ? 'true' : undefined" aria-hidden="true">
        <span class="sf__tab" :data-instant="geo.tabInstant || undefined" />
        <span class="sf__bg" />
        <span
          class="sf__cutout"
          :data-instant="cutout.instant || undefined"
          :style="{ transform: `translate3d(${cutout.x}px, ${cutout.y}px, 0)`, width: `${cutout.w}px`, height: `${cutout.h}px` }"
        >
          <span ref="dot" class="sf__dot" />
        </span>
      </div>
    </div>

    <div class="hd__cta">
      <SiteButton :label="COLLAB_LINK.label" :to="COLLAB_LINK.to" icon="external" :aria-current="routeState.collab ? 'page' : undefined" />
    </div>

    <button
      ref="toggle"
      type="button"
      class="hd__toggle"
      :aria-expanded="mobileOpen"
      aria-controls="mobile-menu"
      @click="setMobile(!mobileOpen)"
    >
      <span class="sr-only">{{ mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi' }}</span>
      <span class="hd__tog-line is-top" aria-hidden="true" />
      <span class="hd__tog-line is-bottom" aria-hidden="true" />
    </button>

    <SiteNavMobile
      :open="mobileOpen"
      :route-state="routeState"
      :toggle="toggle"
      @close="setMobile(false)"
    />
  </header>
</template>

<style scoped>
/* ---------- Header shell: logo · white pill · CTA ---------- */

.hd {
  --pill-gap: calc(0.7 * var(--u));
  --panel-r: calc(1.4 * var(--u));
  --panel-w: min(calc(100% - 2 * var(--gutter)), calc(76 * var(--u)));
  --panel-top: calc(var(--pill-top) + var(--pill-h) + var(--pill-gap));
  --pour: cubic-bezier(0.2, 0.9, 0.1, 1);
  --springy: cubic-bezier(0.34, 1.42, 0.64, 1);
  position: fixed;
  inset: 0 0 auto;
  z-index: 100;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: var(--u) var(--gutter);
  pointer-events: none;
}

.hd > * {
  pointer-events: auto;
}

.hd__logo {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--c-ink);
  transition: color 0.3s ease;
  animation: hd-drop 0.5s var(--ease-site) backwards;
}

.hd[data-theme='dark'] .hd__logo {
  color: var(--c-paper);
  --logo-accent: #8b7cff;
}

/* The pill itself is never transformed: that would make it the panels'
   containing block. It reveals with a clip instead. */
.hd__pill {
  display: flex;
  align-items: stretch;
  height: calc(2.4 * var(--u));
  padding: 0 calc(0.25 * var(--u));
  background: var(--c-white);
  box-shadow: 0 0 0 0 rgba(11, 16, 32, 0);
  transition: box-shadow 0.35s ease;
  animation: hd-pill 0.6s var(--ease-site) 0.05s backwards;
}

.hd[data-scrolled] .hd__pill {
  box-shadow: 0 calc(0.4 * var(--u)) calc(1.4 * var(--u)) rgba(11, 16, 32, 0.08);
}

@keyframes hd-pill {
  from { clip-path: inset(0 50% 0 50%); }
  to { clip-path: inset(0 0 0 0); }
}

@keyframes hd-drop {
  from {
    opacity: 0;
    transform: translateY(-40%);
  }
}

.hd__nav,
.hd__list {
  display: flex;
  align-items: stretch;
}

.hd__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.hd__item {
  display: flex;
}

.hd__trigger {
  position: relative;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: calc(0.35 * var(--u));
  padding: calc(0.3 * var(--u)) calc(0.85 * var(--u)) 0;
  border: 0;
  background: none;
  color: var(--c-ink);
  font: inherit;
  font-size: calc(0.75 * var(--u));
  font-weight: 800;
  letter-spacing: 0;
  line-height: 1;
  text-transform: uppercase;
  cursor: pointer;
  transition: color 0.25s ease;
  animation: hd-drop 0.5s var(--ease-site) backwards;
  animation-delay: calc(0.18s + var(--i, 0) * 40ms);
}

.hd__trigger:focus-visible {
  outline: 2px solid var(--c-signal);
  outline-offset: -4px;
}

.hd__trigger[aria-expanded='true'] {
  color: var(--c-white);
}

.hd__trigger[aria-expanded='true']:focus-visible {
  outline-color: var(--c-cyan);
}

.hd__label {
  position: relative;
  display: inline-flex;
  flex-direction: column;
}

.hd__line {
  position: relative;
  top: 0;
  height: calc(0.56 * var(--u));
}

.hd__caret {
  width: calc(0.55 * var(--u));
  height: calc(0.35 * var(--u));
  margin-top: calc(-0.5 * var(--u));
  opacity: 0.5;
  transition: transform 0.45s var(--springy), opacity 0.2s ease;
}

.hd__trigger:hover .hd__caret {
  opacity: 1;
  transform: translateY(2px);
}

.hd__trigger[aria-expanded='true'] .hd__caret {
  opacity: 1;
  transform: rotate(180deg);
}

.hd__cta {
  justify-self: end;
  display: flex;
  animation: hd-drop 0.5s var(--ease-site) 0.3s backwards;
}

.hd__cta :deep(.btn[aria-current='page']) {
  --btn-bg: var(--c-ink);
}

.hd__toggle {
  display: none;
}

/* ---------- Shared surface ---------- */

.sf {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}

/* Tab: fills the open trigger and pours down into the panel. */
.sf__tab {
  position: absolute;
  top: var(--pill-top);
  left: 0;
  width: var(--tab-w);
  height: calc(var(--pill-h) + var(--pill-gap) + 1px);
  background: var(--c-signal);
  transform: translate3d(var(--tab-x), 0, 0);
  clip-path: inset(0 calc(-1 * var(--panel-r)) 100% calc(-1 * var(--panel-r)));
  transition:
    clip-path 0.22s var(--ease-site),
    transform 0.6s var(--springy),
    width 0.6s var(--springy);
}

/* Concave fillets where the tab meets the panel: reads as one poured shape. */
.sf__tab::before,
.sf__tab::after {
  content: '';
  position: absolute;
  bottom: 1px;
  width: var(--pill-gap);
  height: var(--pill-gap);
}

.sf__tab::before {
  right: 100%;
  background: radial-gradient(circle at 0 0, transparent calc(var(--pill-gap) - 0.5px), var(--c-signal) var(--pill-gap));
}

.sf__tab::after {
  left: 100%;
  background: radial-gradient(circle at 100% 0, transparent calc(var(--pill-gap) - 0.5px), var(--c-signal) var(--pill-gap));
}

.sf[data-open] .sf__tab {
  clip-path: inset(0 calc(-1 * var(--panel-r)) 0 calc(-1 * var(--panel-r)));
  transition:
    clip-path 0.3s var(--pour),
    transform 0.6s var(--springy),
    width 0.6s var(--springy);
}

.sf__tab[data-instant] {
  transition: clip-path 0.3s var(--pour) !important;
}

/* Panel: pours out of the tab's mouth, then reshapes between groups. */
.sf__bg {
  position: absolute;
  top: var(--panel-top);
  left: calc((100% - var(--panel-w)) / 2);
  width: var(--panel-w);
  height: var(--sf-h);
  border-radius: var(--panel-r);
  background: var(--c-signal);
  box-shadow: 0 calc(1.2 * var(--u)) calc(3 * var(--u)) rgba(40, 30, 120, 0);
  clip-path: inset(0 var(--clip-r) 100% var(--clip-l) round var(--panel-r));
  transition:
    clip-path 0.24s var(--ease-site),
    height 0.55s var(--springy),
    box-shadow 0.3s ease;
}

.sf[data-open] .sf__bg {
  clip-path: inset(0 0 0 0 round var(--panel-r));
  box-shadow: 0 calc(1.2 * var(--u)) calc(3 * var(--u)) rgba(40, 30, 120, 0.22);
  transition:
    clip-path 0.62s var(--pour) 0.08s,
    height 0.55s var(--springy),
    box-shadow 0.5s ease 0.2s;
}

/* The Editorial Type Cutout: one cream shape, asymmetric chamfers, mint dot. */
.sf__cutout {
  --cut-a: calc(0.6 * var(--u));
  --cut-b: calc(1.1 * var(--u));
  position: absolute;
  top: 0;
  left: 0;
  background: var(--c-paper);
  clip-path: polygon(var(--cut-a) 0, 100% 0, 100% calc(100% - var(--cut-b)), calc(100% - var(--cut-b)) 100%, 0 100%, 0 var(--cut-a));
  opacity: 0;
  transition:
    transform 0.5s var(--springy),
    width 0.5s var(--springy),
    height 0.5s var(--springy),
    opacity 0.15s ease;
}

.sf__dot {
  position: absolute;
  top: 50%;
  left: calc(0.75 * var(--u));
  width: calc(0.48 * var(--u));
  height: calc(0.48 * var(--u));
  margin-top: calc(-0.24 * var(--u));
  border-radius: 50%;
  background: var(--c-cyan);
}

.sf[data-open] .sf__cutout {
  opacity: 1;
  transition:
    transform 0.5s var(--springy),
    width 0.5s var(--springy),
    height 0.5s var(--springy),
    opacity 0.25s ease 0.28s;
}

.sf__cutout[data-instant] {
  transition: opacity 0.25s ease 0.28s !important;
}

/* ---------- Group panel (one per trigger, stacked over the surface) ---------- */

.cv {
  position: absolute;
  top: var(--panel-top);
  left: calc((100% - var(--panel-w)) / 2);
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 2.4fr) minmax(0, 1.05fr);
  align-items: stretch;
  gap: calc(2.25 * var(--u));
  width: var(--panel-w);
  padding: calc(2 * var(--u)) calc(2.25 * var(--u));
  color: var(--c-paper);
  visibility: hidden;
  pointer-events: none;
  transition: visibility 0s linear 0.24s;
}

.cv[data-state='open'] {
  visibility: visible;
  pointer-events: auto;
  transition: none;
}

/* Intro column: index, title, mint dash, one honest line. */
.cv__intro {
  display: flex;
  flex-direction: column;
  gap: calc(0.8 * var(--u));
  padding-right: calc(1.5 * var(--u));
  border-right: 1px solid rgba(245, 242, 234, 0.2);
}

.cv__index {
  font-size: calc(0.7 * var(--u));
  font-weight: 700;
  letter-spacing: 0.08em;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.cv__title {
  display: flex;
  margin: 0;
  overflow: hidden;
  padding-bottom: 0.1em;
  font-family: var(--font-serif);
  font-size: calc(3.6 * var(--u));
  font-style: italic;
  font-weight: 400;
  line-height: 0.95;
  letter-spacing: -0.03em;
}

.cv__char {
  display: inline-block;
  transform: translateY(110%) rotate(10deg);
  transform-origin: 0 100%;
  transition: transform 0.15s var(--ease-site);
}

.cv__title-dot {
  color: var(--c-cyan);
}

.cv__dash {
  width: calc(2.4 * var(--u));
  height: 3px;
  background: var(--c-cyan);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.2s var(--ease-site);
}

.cv__blurb {
  margin: auto 0 0;
  max-width: 22ch;
  font-size: calc(0.9 * var(--u));
  line-height: 1.4;
  opacity: 0;
  transform: translateY(calc(0.4 * var(--u)));
  transition: opacity 0.12s ease, transform 0.12s ease;
}

.cv[data-state='open'] .cv__index {
  opacity: 0.65;
  transition: opacity 0.4s ease 0.2s;
}

.cv[data-state='open'] .cv__char {
  transform: none;
  transition: transform 0.7s var(--springy) calc(0.14s + var(--c) * 28ms);
}

.cv[data-state='open'] .cv__dash {
  transform: none;
  transition: transform 0.5s var(--ease-site) 0.34s;
}

.cv[data-state='open'] .cv__blurb {
  opacity: 0.8;
  transform: none;
  transition: opacity 0.4s ease 0.32s, transform 0.6s var(--springy) 0.32s;
}

/* Submenu: two balanced columns, every link the full width of its cell. */
.cv__list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: 1fr;
  column-gap: calc(1.25 * var(--u));
  align-content: center;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cv__entry {
  display: flex;
  border-top: 1px solid rgba(245, 242, 234, 0.16);
  opacity: 0;
  transform: translateY(calc(1 * var(--u))) rotate(1.5deg);
  transform-origin: 0 100%;
  transition: opacity 0.12s ease, transform 0.12s ease;
}

.cv[data-state='open'] .cv__entry {
  opacity: 1;
  transform: none;
  transition:
    opacity 0.3s ease calc(0.16s + var(--i) * 0.045s),
    transform 0.7s var(--springy) calc(0.16s + var(--i) * 0.045s);
}

.cv__link {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  gap: var(--u);
  min-height: calc(4.4 * var(--u));
  padding: calc(0.5 * var(--u)) calc(1 * var(--u)) calc(0.5 * var(--u)) calc(1.75 * var(--u));
  color: var(--c-paper);
  outline-offset: -2px;
  transition: color 0.2s ease;
}

.cv__link:focus-visible {
  outline: 2px solid var(--c-cyan);
}

.cv__link[data-hl] {
  color: var(--c-ink);
}

/* Both faces share one grid cell, so the wider one reserves the space. */
.cv__type {
  display: grid;
  align-items: center;
}

.cv__face {
  grid-area: 1 / 1;
  transition:
    opacity 0.2s ease,
    transform 0.45s var(--springy),
    letter-spacing 0.45s var(--ease-site);
}

.cv__link[data-variant='serif'] .cv__face.is-rest {
  font-family: var(--font-serif);
  font-size: calc(2.5 * var(--u));
  font-style: italic;
  font-weight: 400;
  line-height: 1;
  letter-spacing: -0.02em;
}

.cv__link[data-variant='sans'] .cv__face,
.cv__face.is-hl {
  font-family: var(--font-grotesk);
  font-size: calc(1.4 * var(--u));
  font-weight: 800;
  line-height: 1.02;
  letter-spacing: -0.01em;
  text-transform: uppercase;
}

.cv__face.is-hl {
  opacity: 0;
}

.cv__link[data-variant='serif'] .cv__face.is-hl {
  transform: translateY(35%) skewY(4deg);
}

.cv__link[data-variant='serif'][data-hl] .cv__face.is-rest {
  opacity: 0;
  transform: translateY(-35%) skewY(-4deg);
}

.cv__link[data-hl] .cv__face.is-hl {
  opacity: 1;
  transform: none;
}

.cv__link[data-variant='sans'][data-hl] .cv__face.is-rest {
  opacity: 0;
}

/* Sans items morph by spacing out instead of changing family. */
.cv__link[data-variant='sans'] .cv__face.is-hl {
  letter-spacing: -0.06em;
}

.cv__link[data-variant='sans'][data-hl] .cv__face.is-hl {
  letter-spacing: 0.01em;
}

.cv__arrow {
  flex: none;
  width: calc(0.85 * var(--u));
  height: calc(0.85 * var(--u));
  opacity: 0;
  transform: translate(-60%, 60%) scale(0.6);
  transition: opacity 0.18s ease, transform 0.45s var(--springy);
}

.cv__link[data-hl] .cv__arrow {
  opacity: 1;
  transform: none;
}

/* The current route keeps its own persistent mark: a mint dash. */
.cv__link[aria-current='page']::before {
  content: '';
  position: absolute;
  top: 50%;
  left: calc(0.45 * var(--u));
  width: calc(0.8 * var(--u));
  height: 2px;
  background: var(--c-cyan);
  transition: opacity 0.16s ease;
}

.cv__link[aria-current='page'][data-hl]::before {
  opacity: 0;
}

/* ---------- Contextual preview ---------- */

.cv__preview {
  display: flex;
  opacity: 0;
  transform: translateY(calc(0.8 * var(--u))) rotate(-2deg);
  transform-origin: 100% 100%;
  transition: opacity 0.12s ease, transform 0.12s ease;
}

.cv[data-state='open'] .cv__preview {
  opacity: 1;
  transform: none;
  transition: opacity 0.35s ease 0.24s, transform 0.8s var(--springy) 0.24s;
}

.pv {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: calc(0.6 * var(--u));
  color: var(--c-paper);
}

.pv__frame {
  position: relative;
  display: block;
  flex: 1;
  min-height: calc(9 * var(--u));
  overflow: hidden;
  border-radius: calc(0.8 * var(--u));
  background: rgba(11, 16, 32, 0.22);
}

.pv__img,
.pv__plate {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.pv__img {
  object-fit: cover;
  transition: transform 0.9s var(--ease-site);
}

.pv:hover .pv__img {
  transform: scale(1.05);
}

.pv__plate {
  display: flex;
  align-items: flex-end;
  gap: calc(0.5 * var(--u));
  padding: var(--u);
  background:
    linear-gradient(transparent calc(100% - 1px), rgba(245, 242, 234, 0.14) 0) 0 0 / 100% calc(1.4 * var(--u)),
    rgba(11, 16, 32, 0.24);
}

.pv__plate-dot {
  flex: none;
  width: calc(0.5 * var(--u));
  height: calc(0.5 * var(--u));
  margin-bottom: calc(0.45 * var(--u));
  border-radius: 50%;
  background: var(--c-cyan);
}

.pv__plate-text {
  font-family: var(--font-serif);
  font-size: calc(2 * var(--u));
  font-style: italic;
  line-height: 0.95;
  letter-spacing: -0.02em;
}

.pv__cap {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--u);
  min-height: calc(2.2 * var(--u));
  font-size: calc(0.72 * var(--u));
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.01em;
  text-transform: uppercase;
}

.pv__cap-text {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.pv__arrow {
  flex: none;
  width: calc(0.75 * var(--u));
  height: calc(0.75 * var(--u));
  color: var(--c-cyan);
  transition: transform 0.4s var(--springy);
}

.pv:hover .pv__arrow {
  transform: translate(20%, -20%);
}

.pv-enter-active {
  transition: clip-path 0.5s var(--pour), transform 0.8s var(--ease-site);
}

.pv-leave-active {
  transition: opacity 0.3s ease;
}

.pv-enter-from {
  clip-path: inset(100% 0 0 0 round calc(0.8 * var(--u)));
  transform: scale(1.12);
}

.pv-enter-to {
  clip-path: inset(0 0 0 0 round calc(0.8 * var(--u)));
}

.pv-leave-to {
  opacity: 0;
}

.pvc-enter-active,
.pvc-leave-active {
  transition: opacity 0.14s ease, transform 0.3s var(--springy);
}

.pvc-enter-from {
  opacity: 0;
  transform: translateY(50%);
}

.pvc-leave-to {
  opacity: 0;
  transform: translateY(-50%);
}

/* ---------- Medium desktop: drop the preview before the submenu suffers ---------- */

@media (max-width: 1199px) {
  .cv {
    grid-template-columns: minmax(0, 0.85fr) minmax(0, 2.6fr);
  }

  .cv__preview {
    display: none;
  }
}

/* ---------- Mobile & narrow tablet ---------- */

@media (max-width: 959px) {
  .hd {
    grid-template-columns: 1fr auto;
    padding: calc(env(safe-area-inset-top, 0px) + 0.6 * var(--u)) var(--gutter) calc(0.6 * var(--u));
    transition: background-color 0.3s ease;
  }

  .hd__pill,
  .hd__cta {
    display: none;
  }

  .hd__logo {
    position: relative;
    z-index: 3;
  }

  /* Solid violet band while open, so menu content never scrolls under the logo. */
  .hd[data-mobile-open] {
    background: var(--c-signal);
  }

  .hd[data-mobile-open] .hd__logo {
    color: var(--c-paper);
    --logo-accent: var(--c-cyan);
  }

  .hd__toggle {
    position: relative;
    z-index: 3;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    background: var(--c-ink);
    color: var(--c-paper);
    cursor: pointer;
    transition: background-color 0.3s ease, color 0.3s ease;
  }

  .hd[data-theme='dark'] .hd__toggle,
  .hd[data-mobile-open] .hd__toggle {
    background: var(--c-paper);
    color: var(--c-ink);
  }

  .hd__toggle:focus-visible {
    outline: 2px solid var(--c-signal);
    outline-offset: 3px;
  }

  .hd[data-mobile-open] .hd__toggle:focus-visible {
    outline-color: var(--c-cyan);
  }

  .hd__tog-line {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 18px;
    height: 2px;
    margin-left: -9px;
    background: currentColor;
    transition: transform 0.5s var(--springy);
  }

  .hd__tog-line.is-top { transform: translateY(-4px); }
  .hd__tog-line.is-bottom { transform: translateY(4px); }
  .hd__toggle[aria-expanded='true'] .hd__tog-line.is-top { transform: rotate(45deg); }
  .hd__toggle[aria-expanded='true'] .hd__tog-line.is-bottom { transform: rotate(-45deg); }
}
</style>

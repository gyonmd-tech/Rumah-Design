<script setup lang="ts">
import { COLLAB_LINK, NAV_GROUPS, type NavGroupId, type NavRouteState } from '~/utils/navigation'

/**
 * Fullscreen editorial navigation for touch and narrow screens. Modal: focus
 * is trapped (toggle + overlay), the page behind is inert and scroll-locked.
 * One group expanded at a time; the group header is a disclosure, its first
 * link opens the group's landing page.
 */
const props = defineProps<{
  open: boolean
  routeState: NavRouteState
  toggle: HTMLButtonElement | null
}>()
const emit = defineEmits<{ close: [] }>()

const { $motion } = useNuxtApp()
const siteSettings = usePublicSiteSettings()
const panel = ref<HTMLElement | null>(null)
const expanded = ref<NavGroupId | null>(null)

const socials = computed(() => [
  { label: 'GitHub', href: siteSettings.value.socials.github },
  { label: 'LinkedIn', href: siteSettings.value.socials.linkedin },
  { label: 'Instagram', href: siteSettings.value.socials.instagram },
  { label: 'Dribbble', href: siteSettings.value.socials.dribbble },
  { label: 'Medium', href: siteSettings.value.socials.medium },
  { label: 'X', href: siteSettings.value.socials.twitter },
].filter(item => item.href))

function toggleGroup(id: NavGroupId) {
  expanded.value = expanded.value === id ? null : id
}

/* ---------- Modal plumbing ---------- */

let inerted: HTMLElement[] = []

function lock() {
  $motion?.lenis?.stop()
  document.documentElement.style.overflow = 'hidden'
  const header = panel.value?.closest('header')
  const siblings = header?.parentElement ? Array.from(header.parentElement.children) as HTMLElement[] : []
  inerted = siblings.filter(el => el !== header && !el.hasAttribute('inert'))
  inerted.forEach(el => el.setAttribute('inert', ''))
}

function unlock() {
  $motion?.lenis?.start()
  document.documentElement.style.overflow = ''
  inerted.forEach(el => el.removeAttribute('inert'))
  inerted = []
}

function focusables() {
  const inside = panel.value
    ? Array.from(panel.value.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')).filter(el => !el.closest('[inert]'))
    : []
  return props.toggle ? [props.toggle, ...inside] : inside
}

function onKey(event: KeyboardEvent) {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
    return
  }
  if (event.key !== 'Tab') return
  const list = focusables()
  if (!list.length) return
  const index = list.indexOf(document.activeElement as HTMLElement)
  const next = event.shiftKey
    ? (index <= 0 ? list.length - 1 : index - 1)
    : (index === -1 || index === list.length - 1 ? 0 : index + 1)
  event.preventDefault()
  list[next].focus()
}

watch(() => props.open, (open) => {
  if (open) {
    expanded.value = props.routeState.group
    lock()
    nextTick(() => {
      panel.value?.scrollTo({ top: 0 })
      panel.value?.querySelector<HTMLElement>('.mm__group-btn')?.focus({ preventScroll: true })
    })
  }
  else {
    unlock()
  }
})

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  if (props.open) unlock()
})
</script>

<template>
  <Transition name="mm">
    <div
      v-show="open"
      id="mobile-menu"
      class="mm"
      role="dialog"
      aria-modal="true"
      aria-label="Menu navigasi"
    >
      <div ref="panel" class="mm__scroll" data-lenis-prevent>
        <nav class="mm__nav" aria-label="Navigasi seluler">
          <ul class="mm__groups">
            <li
              v-for="(group, index) in NAV_GROUPS"
              :key="group.id"
              class="mm__group"
              :data-expanded="expanded === group.id || undefined"
              :style="{ '--i': index }"
            >
              <h2 class="mm__group-head">
                <button
                  :id="`mm-trigger-${group.id}`"
                  type="button"
                  class="mm__group-btn"
                  :aria-expanded="expanded === group.id"
                  :aria-controls="`mm-panel-${group.id}`"
                  :data-route="routeState.group === group.id || undefined"
                  @click="toggleGroup(group.id)"
                >
                  <span class="mm__num" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
                  <span class="mm__type">
                    <span class="mm__face is-sans">{{ group.label }}</span>
                    <span class="mm__face is-serif" aria-hidden="true">{{ group.title }}.</span>
                  </span>
                  <span v-if="routeState.group === group.id" class="sr-only">(bagian aktif)</span>
                  <span class="mm__plus" aria-hidden="true" />
                </button>
              </h2>
              <div
                :id="`mm-panel-${group.id}`"
                class="mm__panel"
                role="region"
                :aria-labelledby="`mm-trigger-${group.id}`"
                :inert="expanded !== group.id || undefined"
              >
                <ul class="mm__links">
                  <li v-for="item in group.items" :key="item.id">
                    <NuxtLink
                      :to="item.to"
                      class="mm__link"
                      :data-variant="item.variant"
                      :aria-current="routeState.item === item.id ? 'page' : 'false'"
                      @click="emit('close')"
                    >
                      <span class="mm__link-text">{{ item.label }}</span>
                      <svg class="mm__arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9 9 3M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" /></svg>
                    </NuxtLink>
                  </li>
                </ul>
              </div>
            </li>
          </ul>
        </nav>

        <div class="mm__foot" :style="{ '--i': NAV_GROUPS.length }">
          <NuxtLink
            :to="COLLAB_LINK.to"
            class="mm__cta"
            :aria-current="routeState.collab ? 'page' : undefined"
            @click="emit('close')"
          >
            <span>{{ COLLAB_LINK.label }}</span>
            <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9 9 3M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" /></svg>
          </NuxtLink>
          <ul v-if="socials.length" class="mm__socials" aria-label="Media sosial">
            <li v-for="social in socials" :key="social.label">
              <a :href="social.href" target="_blank" rel="noopener noreferrer" class="mm__social">
                {{ social.label }}<span class="sr-only"> (tab baru)</span>
              </a>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.mm {
  /* Starts below the header band (0.6u + bar + 0.6u), which stays solid violet. */
  --mm-top: calc(env(safe-area-inset-top, 0px) + 1.2 * var(--u) + 44px);
  position: fixed;
  inset: var(--mm-top) 0 0;
  z-index: -1;
  background: var(--c-signal);
  color: var(--c-paper);
  pointer-events: auto;
}

.mm__scroll {
  height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding:
    var(--u)
    max(var(--gutter), env(safe-area-inset-right, 0px))
    calc(env(safe-area-inset-bottom, 0px) + calc(1.5 * var(--u)))
    max(var(--gutter), env(safe-area-inset-left, 0px));
  display: flex;
  flex-direction: column;
  gap: calc(2 * var(--u));
}

.mm__groups,
.mm__links,
.mm__socials {
  margin: 0;
  padding: 0;
  list-style: none;
}

.mm__group {
  border-bottom: 1px solid rgba(245, 242, 234, 0.2);
}

.mm__group:first-child {
  border-top: 1px solid rgba(245, 242, 234, 0.2);
}

.mm__group-head {
  margin: 0;
  font: inherit;
}

.mm__group-btn {
  display: flex;
  align-items: center;
  gap: calc(0.8 * var(--u));
  width: 100%;
  min-height: 64px;
  padding: calc(0.6 * var(--u)) 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.mm__group-btn:focus-visible,
.mm__link:focus-visible,
.mm__cta:focus-visible,
.mm__social:focus-visible {
  outline: 2px solid var(--c-cyan);
  outline-offset: 2px;
}

.mm__num {
  align-self: flex-start;
  margin-top: calc(0.5 * var(--u));
  font-family: var(--font-serif);
  font-size: calc(0.95 * var(--u));
  font-style: italic;
  opacity: 0.6;
}

.mm__group-btn[data-route] .mm__num {
  color: var(--c-cyan);
  opacity: 1;
}

/* Sans when collapsed, serif italic when expanded: both faces share one cell. */
.mm__type {
  flex: 1;
  display: grid;
  align-items: center;
}

.mm__face {
  grid-area: 1 / 1;
  transition: opacity 0.2s ease, transform 0.28s var(--ease-site);
}

.mm__face.is-sans {
  font-size: clamp(1.9rem, 9vw, 2.75rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
  text-transform: uppercase;
}

.mm__face.is-serif {
  font-family: var(--font-serif);
  font-size: clamp(2.3rem, 11vw, 3.3rem);
  font-style: italic;
  line-height: 1;
  letter-spacing: -0.02em;
  opacity: 0;
  transform: translateY(25%);
}

.mm__group[data-expanded] .mm__face.is-sans {
  opacity: 0;
  transform: translateY(-25%);
}

.mm__group[data-expanded] .mm__face.is-serif {
  opacity: 1;
  transform: none;
}

.mm__plus {
  position: relative;
  flex: none;
  width: 44px;
  height: 44px;
}

.mm__plus::before,
.mm__plus::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 18px;
  height: 2px;
  margin: -1px 0 0 -9px;
  background: currentColor;
  transition: transform 0.3s var(--ease-site);
}

.mm__plus::after {
  transform: rotate(90deg);
}

.mm__group[data-expanded] .mm__plus::after {
  transform: rotate(0deg);
}

/* Measured height reveal without JS: grid rows 0fr → 1fr. */
.mm__panel {
  display: grid;
  grid-template-rows: 0fr;
  visibility: hidden;
  transition: grid-template-rows 0.24s var(--ease-site), visibility 0s linear 0.24s;
}

.mm__group[data-expanded] .mm__panel {
  grid-template-rows: 1fr;
  visibility: visible;
  transition: grid-template-rows 0.26s var(--ease-site);
}

.mm__links {
  min-height: 0;
  overflow: hidden;
  padding-left: calc(2.1 * var(--u));
}

.mm__links li:last-child {
  padding-bottom: calc(0.8 * var(--u));
}

.mm__link {
  --cut: 10px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--u);
  min-height: 48px;
  padding: calc(0.35 * var(--u)) calc(0.7 * var(--u)) calc(0.35 * var(--u)) calc(1.4 * var(--u));
  border-bottom: 1px solid rgba(245, 242, 234, 0.1);
  color: var(--c-paper);
}

.mm__link[data-variant='serif'] .mm__link-text {
  font-family: var(--font-serif);
  font-size: calc(1.6 * var(--u));
  font-style: italic;
  line-height: 1.05;
}

.mm__link[data-variant='sans'] .mm__link-text {
  font-size: calc(0.95 * var(--u));
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: 0;
  text-transform: uppercase;
}

.mm__arrow {
  flex: none;
  width: 12px;
  height: 12px;
  opacity: 0.55;
}

/* Current route: the simplified cream cutout with a mint dot. */
.mm__link[aria-current='page'] {
  border-bottom-color: transparent;
  background: var(--c-paper);
  color: var(--c-ink);
  clip-path: polygon(var(--cut) 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 var(--cut));
}

.mm__link[aria-current='page']::before {
  content: '';
  position: absolute;
  top: 50%;
  left: calc(0.55 * var(--u));
  width: 7px;
  height: 7px;
  margin-top: -3.5px;
  border-radius: 50%;
  background: var(--c-cyan);
}

.mm__link[aria-current='page'] .mm__arrow {
  opacity: 1;
}

.mm__link:active {
  background: rgba(245, 242, 234, 0.12);
}

.mm__foot {
  display: flex;
  flex-direction: column;
  gap: calc(1.25 * var(--u));
  margin-top: auto;
}

.mm__cta {
  --cut: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 56px;
  padding: 0 calc(1.1 * var(--u));
  background: var(--c-paper);
  color: var(--c-ink);
  font-size: calc(1.05 * var(--u));
  font-weight: 800;
  text-transform: uppercase;
  clip-path: polygon(var(--cut) 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 var(--cut));
}

.mm__cta svg {
  width: 14px;
  height: 14px;
  color: var(--c-signal);
}

.mm__socials {
  display: flex;
  flex-wrap: wrap;
  gap: calc(0.25 * var(--u)) calc(1.1 * var(--u));
}

.mm__social {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-size: calc(0.8 * var(--u));
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  opacity: 0.85;
}

/* ---------- Motion ---------- */

.mm-enter-active {
  transition: clip-path 0.36s var(--ease-site);
}

.mm-leave-active {
  transition: clip-path 0.26s var(--ease-site);
}

.mm-enter-from,
.mm-leave-to {
  clip-path: inset(0 0 100% 0);
}

.mm-enter-active .mm__group,
.mm-enter-active .mm__foot {
  animation: mm-item 0.46s var(--ease-site) both;
  animation-delay: calc(0.1s + var(--i) * 0.035s);
}

@keyframes mm-item {
  from {
    opacity: 0;
    transform: translateY(calc(1.2 * var(--u)));
  }
}
</style>

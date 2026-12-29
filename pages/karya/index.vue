<script setup lang="ts">
import { serializeJsonLd } from '~/utils/structured-data'
import { WORK_DISCIPLINES, disciplineOfCategory, findDiscipline } from '~/utils/navigation'
import { DOT_COLORS, buildFolders, cycle, pad } from '~/utils/karya-archive'

const route = useRoute()

// Old filter links (`/karya?kategori=eksperimen`, `?jenis=dashboard`, `?gaya=`, `?q=`)
// now live on the folder pages; send them there permanently.
const text = (value: unknown) => (typeof value === 'string' ? value : '')
const legacy = {
  kategori: text(route.query.kategori),
  jenis: text(route.query.jenis),
  gaya: text(route.query.gaya),
  q: text(route.query.q),
}
if (legacy.kategori || legacy.jenis || legacy.gaya || legacy.q) {
  const named = findDiscipline(legacy.kategori)
  const discipline = named ?? disciplineOfCategory(legacy.jenis || legacy.kategori) ?? WORK_DISCIPLINES[0]
  const jenis = legacy.jenis || (named ? '' : legacy.kategori)
  await navigateTo({
    path: `/karya/${discipline.slug}`,
    query: { ...(jenis ? { jenis } : {}), ...(legacy.gaya ? { gaya: legacy.gaya } : {}), ...(legacy.q ? { q: legacy.q } : {}) },
  }, { redirectCode: 301, replace: true })
}

usePortfolioPageSeo({
  title: 'Karya — Case Study UI/UX, Frontend & Fullstack',
  description: 'Lemari karya Hygione Darriyan: setiap jenis karya punya map sendiri, dari web app, dashboard, sampai eksperimen, lengkap dengan studi kasus dan live demo.',
  path: '/karya',
})

const siteOrigin = String(useRuntimeConfig().public.siteUrl).replace(/\/+$/, '')
const { data: projects, error, refresh } = await usePublishedProjects()
const folders = computed(() => buildFolders(projects.value))
const liveCount = computed(() => projects.value.filter(project => project.live_url).length)

// Open the first folder that holds something.
const tab = ref(Math.max(0, folders.value.findIndex(folder => folder.files.length)))
const current = computed(() => folders.value[tab.value])
const TILT = ['-1.2deg', '0.8deg', '-0.4deg', '1deg', '-0.8deg', '0.5deg']

const tabButtons = ref<HTMLButtonElement[]>([])
const tabStrip = ref<HTMLElement | null>(null)
const { reveal } = useTabStrip(tabStrip)
watch(tab, () => nextTick(reveal))
function onTabKey(event: KeyboardEvent, index: number) {
  const keys: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: folders.value.length - 1 }
  if (!(event.key in keys)) return
  event.preventDefault()
  const next = ((keys[event.key] % folders.value.length) + folders.value.length) % folders.value.length
  tab.value = next
  tabButtons.value[next]?.focus()
}

// Hero: the folders fanned out, the first one in front.
const FAN = [
  { left: 70, top: 170, rotate: -0.5, tab: 0 },
  { left: 30, top: 130, rotate: -4, tab: 50 },
  { left: 56, top: 98, rotate: -1.5, tab: 130 },
  { left: 80, top: 66, rotate: 3, tab: 210 },
  { left: 110, top: 34, rotate: 7, tab: 290 },
]
const fan = computed(() => folders.value.map((folder, index) => ({ folder, ...FAN[index % FAN.length] })).reverse())
const cover = computed(() => folders.value[0]?.files[0] ?? null)

const root = ref<HTMLElement | null>(null)
useSiteMotion(root, ({ gsap, reduced }) => {
  if (reduced) return
  gsap.from('.fan__folder', { y: 70, autoAlpha: 0, duration: 1.1, ease: 'expo.out', stagger: 0.07, delay: 0.15 })
  gsap.from('.fan__note', { y: -30, autoAlpha: 0, duration: 0.9, ease: 'back.out(1.6)', delay: 0.7 })
})

const itemListJsonLd = computed(() => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  itemListElement: projects.value.map((project, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    url: `${siteOrigin}/project/${project.slug}`,
    name: project.title,
  })),
}))
useHead(() => ({
  script: [{ key: 'karya-list', type: 'application/ld+json', innerHTML: serializeJsonLd(itemListJsonLd.value) }],
}))
</script>

<template>
  <main id="main" ref="root" class="archive">
    <div class="archive__wrap">
      <section class="hub-hero" aria-labelledby="hub-title">
        <div class="hub-hero__text">
          <p class="hub-hero__kicker ar-mono">
            <span class="ar-dot" style="--dot: #e4572e" />
            Arsip · {{ folders.length }} map · {{ projects.length }} berkas
          </p>
          <h1 id="hub-title" class="hub-hero__title" data-reveal>
            Lemari karya.
          </h1>
          <p class="hub-hero__lead" data-reveal>
            Setiap jenis karya punya map sendiri. Tarik map yang ingin dilihat, lalu buka berkasnya untuk membaca studi kasus dan mencoba live demo.
          </p>
          <div class="hub-hero__actions" data-reveal="el">
            <a href="#lemari" class="ar-btn ar-btn--ink">Buka lemari ↓</a>
            <NuxtLink v-if="folders[0]" :to="`/karya/${folders[0].slug}`" class="ar-btn">
              Map {{ folders[0].label }} →
            </NuxtLink>
          </div>
        </div>

        <div class="fan" aria-hidden="true">
          <div
            v-for="item in fan"
            :key="item.folder.slug"
            class="fan__folder"
            :class="{ 'fan__folder--front': item.folder.no === '01' }"
            :style="{ left: `${item.left}px`, top: `${item.top}px`, rotate: `${item.rotate}deg`, '--folder': item.folder.color }"
          >
            <span class="fan__tab" :style="{ left: `${item.tab}px` }">{{ item.folder.label.toUpperCase() }} · {{ item.folder.files.length }}</span>
            <template v-if="item.folder.no === '01'">
              <span v-if="cover" class="fan__photo">
                <img :src="cover.thumbnail_url" alt="" loading="eager" decoding="async">
                <span class="ar-tape fan__photo-tape" />
              </span>
              <span class="ar-label fan__label">
                <span class="ar-mono" style="font-size: 11px">MAP 01 / {{ pad(folders.length) }}</span>
                <span class="fan__label-name">{{ item.folder.label }}</span>
              </span>
              <KaryaStamp class="fan__stamp" :label="pad(projects.length)" :size="118" big />
            </template>
          </div>
          <span class="fan__note">{{ projects.length }} karya,<br>{{ liveCount }} live demo.<br>Silakan dicoba.</span>
        </div>
      </section>

      <section id="lemari" class="drawer" aria-label="Lemari map jenis karya" data-nav-theme="dark">
        <div class="drawer__head">
          <span class="drawer__plate">LACI 01 · KARYA A–Z</span>
          <span class="drawer__handle" aria-hidden="true" />
          <span class="ar-mono drawer__hint">Tarik satu map</span>
        </div>

        <div v-if="error" class="drawer__empty">
          <p>Katalog sedang sulit dimuat. Karya yang sudah dipublikasikan tetap aman.</p>
          <button type="button" class="ar-btn" @click="refresh()">
            Muat ulang
          </button>
        </div>

        <template v-else>
          <div ref="tabStrip" class="ar-tabs" role="tablist" aria-label="Jenis karya">
            <button
              v-for="(folder, index) in folders"
              :id="`tab-${folder.slug}`"
              :key="folder.slug"
              ref="tabButtons"
              type="button"
              role="tab"
              class="ar-tab"
              :style="{ '--tab': folder.color }"
              :aria-selected="tab === index"
              aria-controls="map-panel"
              :tabindex="tab === index ? 0 : -1"
              @click="tab = index"
              @keydown="onTabKey($event, index)"
            >
              <span class="ar-tab__dot" />
              {{ folder.label }}
              <span class="ar-count">{{ folder.files.length }}</span>
            </button>
          </div>

          <div v-if="current" class="ar-sheets">
            <div id="map-panel" role="tabpanel" :aria-labelledby="`tab-${current.slug}`" class="ar-folder drawer__panel" :style="{ '--folder': current.color }">
              <div class="panel__head">
                <div class="panel__intro">
                  <span class="ar-label panel__label">
                    <span class="ar-mono" style="font-size: 12px">MAP {{ current.no }} / {{ pad(folders.length) }}</span>
                    <span class="panel__name">{{ current.label }}</span>
                  </span>
                  <p class="panel__desc">
                    {{ current.description }}
                  </p>
                </div>
                <NuxtLink :to="`/karya/${current.slug}`" class="ar-btn ar-btn--ink">
                  Buka map lengkap →
                </NuxtLink>
              </div>

              <div v-if="!current.files.length" class="panel__empty">
                <span class="panel__empty-art" aria-hidden="true">
                  <span /><span />
                  <b>SEGERA</b>
                </span>
                <span class="panel__empty-text">
                  <span class="ar-mono">Map masih kosong</span>
                  <span>Belum ada karya {{ current.label }} yang dipublikasikan. Map ini akan terisi saat karya pertamanya siap.</span>
                </span>
              </div>

              <ul v-else :key="current.slug" class="ar-grid-3 panel__files">
                <li v-for="(project, index) in current.files" :key="project.id" :style="{ '--i': index }">
                  <KaryaFileCard
                    :project="project"
                    :no="pad(index + 1)"
                    :tilt="cycle(TILT, index)"
                    :dot="cycle(DOT_COLORS, index)"
                    :eager="index < 3"
                  />
                </li>
              </ul>
            </div>
          </div>
        </template>
      </section>
    </div>
  </main>
</template>

<style scoped>
.hub-hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 48px;
  padding: 24px 0 96px;
}

.hub-hero__text {
  display: flex;
  flex: 1 1 480px;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}

.hub-hero__kicker {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 10px;
  margin: 0;
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--ar-light);
}

.hub-hero__title {
  margin: 0;
  font-size: clamp(64px, 9.5vw, 148px);
  font-weight: 700;
  line-height: 0.88;
  letter-spacing: -0.05em;
}

.hub-hero__lead {
  max-width: 480px;
  margin: 0;
  font-size: 19px;
  line-height: 1.55;
}

.hub-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.fan {
  position: relative;
  flex: 0 0 600px;
  height: 480px;
}

.fan__folder {
  position: absolute;
  width: 440px;
  height: 290px;
  border-radius: 6px 18px 18px 18px;
  background: var(--folder);
  box-shadow: 0 18px 30px -22px rgba(20, 33, 61, 0.6);
}

.fan__folder--front {
  width: 460px;
  border-radius: 6px 20px 20px 20px;
  box-shadow: 0 30px 50px -26px var(--ar-shadow);
}

.fan__tab {
  position: absolute;
  top: -32px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 140px;
  height: 34px;
  padding: 0 12px;
  border-radius: 12px 12px 0 0;
  background: var(--folder);
  font: 600 13px var(--ar-mono);
  white-space: nowrap;
}

.fan__folder--front .fan__tab {
  top: -34px;
  height: 36px;
}

.fan__photo {
  position: absolute;
  top: -70px;
  right: 34px;
  width: 250px;
  padding: 8px;
  background: var(--ar-paper);
  rotate: 5deg;
  box-shadow: 0 14px 24px -14px rgba(20, 33, 61, 0.6);
}

.fan__photo img {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  object-position: top;
}

.fan__photo-tape {
  top: -12px;
  left: 86px;
  rotate: -4deg;
}

.fan__label {
  position: absolute;
  bottom: 28px;
  left: 28px;
  gap: 4px;
  padding: 14px 18px;
  border-width: 2px;
  border-radius: 10px;
}

.fan__label::before {
  display: none;
}

.fan__label::after {
  top: 8px;
  right: 8px;
  width: 6px;
  height: 6px;
}

.fan__label-name {
  font-size: 26px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
}

.fan__stamp {
  position: absolute;
  right: 22px;
  bottom: 18px;
  rotate: -14deg;
}

.fan__note {
  position: absolute;
  top: 20px;
  left: 0;
  width: 150px;
  padding: 16px 14px;
  background: var(--ar-sticky);
  rotate: -7deg;
  box-shadow: 0 16px 24px -16px rgba(20, 33, 61, 0.55);
  font: 500 14px var(--ar-mono);
  line-height: 1.4;
}

.drawer {
  padding: 28px 32px 40px;
  border-radius: 32px;
  background: var(--ar-ink);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.08), 0 40px 80px -50px rgba(20, 33, 61, 0.9);
  scroll-margin-top: calc(5 * var(--u));
}

.drawer__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 36px;
}

.drawer__plate {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-radius: 8px;
  background: var(--ar-light);
  font: 600 13px var(--ar-mono);
  letter-spacing: 0.08em;
}

.drawer__plate::before,
.drawer__plate::after {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ar-rivet);
}

.drawer__handle {
  width: 180px;
  height: 16px;
  border-radius: 999px;
  background: var(--ar-rivet);
  box-shadow: inset 0 -4px 0 rgba(20, 33, 61, 0.35);
}

.drawer__hint {
  color: #c9d3df;
}

.drawer__empty {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  color: var(--ar-light);
}

.drawer__panel {
  padding: 40px;
  border-radius: 0 24px 24px 24px;
  box-shadow: none;
}

.panel__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 40px;
}

.panel__intro {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 24px;
}

.panel__label {
  gap: 6px;
  padding: 16px 22px;
  border-width: 2px;
  border-radius: 12px;
}

.panel__label::before,
.panel__label::after {
  display: none;
}

.panel__name {
  font-size: 52px;
  font-weight: 700;
  line-height: 0.95;
  letter-spacing: -0.04em;
}

.panel__desc {
  max-width: 420px;
  margin: 0;
  font-size: 17px;
}

.panel__empty {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 48px;
  padding: 48px 24px 64px;
}

.panel__empty-art {
  position: relative;
  width: 220px;
  height: 150px;
}

.panel__empty-art span {
  position: absolute;
  inset: 0;
  border: 2px dashed rgba(20, 33, 61, 0.45);
  border-radius: 10px;
  rotate: -6deg;
}

.panel__empty-art span + span {
  rotate: 4deg;
}

.panel__empty-art b {
  position: absolute;
  top: 46px;
  left: 30px;
  padding: 8px 14px;
  border: 3px solid var(--ar-stamp);
  border-radius: 8px;
  color: var(--ar-stamp);
  font: 700 22px var(--ar-mono);
  letter-spacing: 0.12em;
  rotate: -10deg;
}

.panel__empty-text {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 420px;
  font-size: 19px;
}

.panel__files {
  margin: 0;
  padding: 0;
  list-style: none;
}

.panel__files li {
  animation: deal 0.6s var(--ease-site) both;
  animation-delay: calc(var(--i) * 45ms);
}

@keyframes deal {
  from {
    opacity: 0;
    translate: 0 28px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .panel__files li {
    animation: none;
  }
}

@media (max-width: 1199px) {
  .fan {
    flex-basis: 100%;
    max-width: 600px;
    margin-inline: auto;
  }
}

@media (max-width: 767px) {
  .hub-hero {
    gap: 28px;
    padding: 8px 0 48px;
  }

  .hub-hero__lead {
    font-size: 17px;
  }

  .hub-hero__actions .ar-btn {
    flex: 1 1 auto;
  }

  /* The fan keeps its proportions, just smaller. */
  .fan {
    flex: none;
    width: 600px;
    height: 480px;
    margin: 36px auto 0;
    zoom: 0.55;
  }

  .drawer {
    padding: 18px 14px 14px;
    border-radius: 22px;
  }

  .drawer__head {
    margin-bottom: 22px;
  }

  .drawer__handle,
  .drawer__hint {
    display: none;
  }

  .drawer .ar-tabs {
    margin-inline: -14px;
    padding-inline: 14px;
    scroll-padding-inline: 14px;
  }

  .drawer__panel {
    padding: 24px 16px 28px;
  }

  .panel__head {
    gap: 18px;
    margin-bottom: 32px;
  }

  .panel__intro {
    gap: 14px;
  }

  .panel__name {
    font-size: 36px;
  }

  .panel__desc {
    font-size: 16px;
  }

  .panel__head > .ar-btn {
    width: 100%;
  }

  .panel__empty {
    gap: 28px;
    padding: 24px 0 32px;
  }

  .panel__empty-text {
    font-size: 17px;
  }
}

@media (max-width: 359px) {
  .fan {
    zoom: 0.48;
  }
}
</style>

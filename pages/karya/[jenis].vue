<script setup lang="ts">
import { Search } from 'lucide-vue-next'
import { responsiveImage } from '~/utils/image'
import { trackOutboundClick } from '~/utils/outbound'
import { categoryLabel, PROJECT_CATEGORIES } from '~/utils/project'
import { findDiscipline } from '~/utils/navigation'
import { DOT_COLORS, TAPE_COLORS, buildFolders, cycle, pad, splitTitle, tagColor } from '~/utils/karya-archive'

const route = useRoute()
const router = useRouter()
const slug = String(route.params.jenis)
const discipline = findDiscipline(slug)
if (!discipline) {
  throw createError({ statusCode: 404, statusMessage: 'Map karya tidak ditemukan', fatal: true })
}

const { data: projects, error, refresh } = await usePublishedProjects()
const folders = computed(() => buildFolders(projects.value))
const index = computed(() => folders.value.findIndex(folder => folder.slug === slug))
const folder = computed(() => folders.value[index.value])
const files = computed(() => folder.value?.files ?? [])
const next = computed(() => cycle(folders.value, index.value + 1))
const empty = computed(() => !files.value.length)

usePortfolioPageSeo({
  title: `Karya ${discipline.label}`,
  description: `${folder.value?.description ?? ''} Map ${discipline.label} di lemari karya Hygione Darriyan, lengkap dengan studi kasus dan live demo.`.trim(),
  path: `/karya/${slug}`,
})
// An empty folder stays out of the index until it holds work.
useSeoMeta({ robots: () => (empty.value && !error.value ? 'noindex, follow' : undefined) })

/* ---------- filters, synced to ?jenis= ?gaya= ?q= ---------- */
const text = (value: unknown) => (typeof value === 'string' ? value : '')
const category = ref(text(route.query.jenis))
const style = ref(text(route.query.gaya))
const query = ref(text(route.query.q))

const categories = computed(() => PROJECT_CATEGORIES.filter(item => files.value.some(project => project.category === item.value)))
const styles = computed(() => {
  const counts = new Map<string, number>()
  files.value.flatMap(project => project.style_tags ?? []).forEach(tag => counts.set(tag, (counts.get(tag) ?? 0) + 1))
  const top = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'id')).slice(0, 10).map(([tag]) => tag)
  if (style.value && !top.includes(style.value)) top.push(style.value)
  return top
})

const rows = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase('id-ID')
  return files.value
    .map((project, position) => ({ project, no: pad(position + 1), position }))
    .filter(({ project }) => {
      if (category.value && project.category !== category.value) return false
      if (style.value && !project.style_tags?.includes(style.value)) return false
      if (!needle) return true
      return [project.title, categoryLabel(project.category), project.seo_description ?? '', ...(project.tech_stack ?? []), ...(project.style_tags ?? [])]
        .join(' ').toLocaleLowerCase('id-ID').includes(needle)
    })
})
const filtered = computed(() => Boolean(category.value || style.value || query.value))

function reset() {
  category.value = ''
  style.value = ''
  query.value = ''
}

watch([category, style, query], ([jenis, gaya, q]) => {
  if (router.currentRoute.value.path.replace(/\/+$/, '') !== `/karya/${slug}`) return
  router.replace({ query: { ...(jenis ? { jenis } : {}), ...(gaya ? { gaya } : {}), ...(q ? { q } : {}) } })
})

/* ---------- summary sheet ---------- */
const otherFolders = computed(() => folders.value
  .filter(item => item.slug !== slug)
  .map(item => ({ item, shared: item.files.filter(project => files.value.includes(project)) }))
  .filter(entry => entry.shared.length))
const nextSummary = computed(() => {
  const list = next.value?.files ?? []
  if (!list.length) return '0 berkas di map ini.'
  if (list.length <= 3) return `${list.map(project => splitTitle(project.title).name).join(', ')}.`
  return `${list.length} berkas di map ini.`
})
const THUMB_TILT = ['-4deg', '3deg', '-2deg', '4deg', '-3deg']
const thumbs = computed(() => files.value.slice(0, 5))

function onDemo(project: { slug: string }, event: MouseEvent) {
  if (event.type === 'auxclick' && event.button !== 1) return
  trackOutboundClick(project.slug, 'demo')
}

const tabStrip = ref<HTMLElement | null>(null)
useTabStrip(tabStrip)

const root = ref<HTMLElement | null>(null)
useSiteMotion(root, ({ gsap, ScrollTrigger, reduced }) => {
  if (reduced) return
  gsap.from('.map-thumbs img', { y: 30, autoAlpha: 0, duration: 0.9, ease: 'back.out(1.7)', stagger: 0.06, delay: 0.3 })
  const items = gsap.utils.toArray<HTMLElement>('.map-row', root.value!)
  const below = items.filter(item => item.getBoundingClientRect().top > window.innerHeight)
  gsap.set(below, { y: 60, autoAlpha: 0 })
  ScrollTrigger.batch(below, {
    start: 'top 92%',
    once: true,
    onEnter: batch => gsap.to(batch, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'expo.out', stagger: 0.08 }),
  })
})
</script>

<template>
  <main v-if="folder" id="main" ref="root" class="archive">
    <div class="archive__wrap">
      <nav ref="tabStrip" class="ar-tabs" aria-label="Map jenis karya">
        <NuxtLink to="/karya" class="ar-tab ar-tab--ink">
          ← Lemari
        </NuxtLink>
        <NuxtLink
          v-for="item in folders"
          :key="item.slug"
          :to="`/karya/${item.slug}`"
          class="ar-tab"
          :style="{ '--tab': item.color }"
          :aria-current="item.slug === slug ? 'page' : undefined"
        >
          <span class="ar-tab__dot" />
          {{ item.label }}
          <span class="ar-count">{{ item.files.length }}</span>
        </NuxtLink>
      </nav>

      <div class="ar-sheets">
        <div class="ar-folder map" :style="{ '--folder': folder.color }">
          <section class="map-head">
            <div class="map-head__text">
              <div class="ar-label map-head__label">
                <span class="ar-mono map-head__no">MAP {{ folder.no }} / {{ pad(folders.length) }}</span>
                <h1 class="map-head__title" data-reveal>
                  {{ folder.label }}
                </h1>
              </div>
              <p class="map-head__desc" data-reveal>
                {{ folder.description }}<template v-if="!empty">
                  Setiap berkas punya studi kasus dan live demo.
                </template>
              </p>
              <div v-if="thumbs.length" class="map-thumbs" aria-hidden="true">
                <img
                  v-for="(project, position) in thumbs"
                  :key="project.id"
                  :src="responsiveImage(project.thumbnail_url, '96px', 480).src"
                  alt=""
                  :style="{ rotate: cycle(THUMB_TILT, position) }"
                  decoding="async"
                >
              </div>
              <div v-else class="map-icons" aria-hidden="true">
                <span v-for="(slot, position) in folder.slots" :key="slot.title" :style="{ rotate: cycle(THUMB_TILT, position) }">
                  <KaryaSlotIcon :name="slot.icon" />
                </span>
              </div>
            </div>

            <aside class="sheet" aria-label="Lembar ringkasan">
              <KaryaClip class="sheet__clip" :size="24" />
              <p class="sheet__title">
                LEMBAR RINGKASAN
              </p>
              <dl class="sheet__list">
                <dt class="ar-mono">
                  Jenis
                </dt>
                <dd>{{ folder.label }}</dd>
                <dt class="ar-mono">
                  Berkas
                </dt>
                <dd>{{ empty ? '0, map masih kosong' : `${files.length} karya` }}</dd>
                <dt class="ar-mono">
                  Live demo
                </dt>
                <dd>{{ empty ? 'Belum ada' : `${files.filter(project => project.live_url).length} dari ${files.length}` }}</dd>
                <template v-if="!empty">
                  <dt class="ar-mono">
                    Kategori
                  </dt>
                  <dd>{{ categories.map(item => item.label).join(', ') }}</dd>
                </template>
                <template v-else>
                  <dt class="ar-mono">
                    Status
                  </dt>
                  <dd>Sedang disiapkan</dd>
                </template>
                <template v-if="otherFolders.length">
                  <dt class="ar-mono">
                    Juga di map
                  </dt>
                  <dd>
                    <template v-for="(entry, position) in otherFolders" :key="entry.item.slug">
                      <NuxtLink :to="`/karya/${entry.item.slug}`">{{ entry.item.label }}</NuxtLink>: {{ entry.shared.map(project => splitTitle(project.title).name).join(', ') }}<template v-if="position < otherFolders.length - 1">; </template>
                    </template>
                  </dd>
                </template>
                <template v-else-if="empty && folders[0]?.files.length">
                  <dt class="ar-mono">
                    Lihat juga
                  </dt>
                  <dd>
                    <NuxtLink :to="`/karya/${folders[0].slug}`">
                      {{ folders[0].label }}, {{ folders[0].files.length }} berkas
                    </NuxtLink>
                  </dd>
                </template>
              </dl>
              <KaryaStamp class="sheet__stamp" :label="empty ? 'SEGERA' : 'DIBUKA'" />
            </aside>
          </section>

          <div v-if="error" class="map-note">
            <p>Isi map sedang sulit dimuat. Karya yang sudah dipublikasikan tetap aman.</p>
            <button type="button" class="ar-btn ar-btn--ink" @click="refresh()">
              Muat ulang
            </button>
          </div>

          <template v-else-if="empty">
            <div class="map-bar">
              <h2 class="map-bar__title">
                Isi map <span class="map-bar__count">(0)</span>
              </h2>
              <p class="ar-mono" style="margin: 0">
                Slot ini menunggu berkas pertamanya
              </p>
            </div>
            <ul class="ar-grid-3 slots">
              <li v-for="(slot, position) in folder.slots" :key="slot.title" class="slot" :style="{ rotate: cycle(['-1.2deg', '0.9deg', '-0.5deg'], position) }">
                <span class="slot__meta ar-mono"><span>Slot berkas {{ pad(position + 1) }}</span><span>Kosong</span></span>
                <span class="slot__icon"><KaryaSlotIcon :name="slot.icon" :size="40" /></span>
                <span class="slot__title">{{ slot.title }}</span>
                <span class="slot__body">{{ slot.body }}</span>
              </li>
            </ul>
            <div class="map-note">
              <KaryaClip class="map-note__clip" />
              <div class="map-note__text">
                <span class="ar-mono" style="font-weight: 600">Catatan</span>
                <span class="map-note__title">Punya ide {{ folder.label }}? Map ini bisa terisi lewat proyek kolaborasi.</span>
              </div>
              <div class="map-note__actions">
                <NuxtLink to="/kolaborasi" class="ar-btn ar-btn--ink">
                  Ajak kolaborasi →
                </NuxtLink>
                <NuxtLink v-if="folders[0] && folders[0].slug !== slug" :to="`/karya/${folders[0].slug}`" class="ar-btn">
                  Buka map {{ folders[0].label }}
                </NuxtLink>
              </div>
            </div>
          </template>

          <template v-else>
            <div class="map-bar">
              <h2 class="map-bar__title">
                Isi map <span class="map-bar__count">({{ rows.length }})</span>
              </h2>
              <label class="map-search">
                <Search :size="18" :stroke-width="2.5" aria-hidden="true" />
                <span class="sr-only">Cari di map ini</span>
                <input v-model="query" type="search" placeholder="Cari berkas, stack, atau topik" autocomplete="off">
              </label>
            </div>

            <div class="map-filters">
              <div v-if="categories.length > 1" class="map-filters__row ar-strip" role="group" aria-label="Saring jenis">
                <span class="ar-mono map-filters__label">Jenis</span>
                <button type="button" class="map-chip" :aria-pressed="!category" @click="category = ''">
                  <span class="map-chip__dot" style="--dot: #f2c14e" />Semua
                </button>
                <button
                  v-for="(item, position) in categories"
                  :key="item.value"
                  type="button"
                  class="map-chip"
                  :aria-pressed="category === item.value"
                  @click="category = category === item.value ? '' : item.value"
                >
                  <span class="map-chip__dot" :style="{ '--dot': cycle(DOT_COLORS, position + 1) }" />{{ item.label }}
                </button>
              </div>
              <div v-if="styles.length" class="map-filters__row ar-strip" role="group" aria-label="Saring gaya visual">
                <span class="ar-mono map-filters__label">Gaya</span>
                <button
                  v-for="tag in styles"
                  :key="tag"
                  type="button"
                  class="map-chip map-chip--sm"
                  :aria-pressed="style === tag"
                  @click="style = style === tag ? '' : tag"
                >
                  <span class="map-chip__dot" :style="{ '--dot': tagColor(tag) }" />{{ tag }}
                </button>
              </div>
            </div>
            <p class="sr-only" role="status" aria-live="polite">
              {{ rows.length }} dari {{ files.length }} berkas
            </p>

            <ol v-if="rows.length" class="map-rows">
              <li v-for="{ project, no, position } in rows" :key="project.id" class="map-row">
                <span class="map-row__index" :style="{ background: cycle(DOT_COLORS, position) }" aria-hidden="true">{{ no }}</span>
                <span class="map-row__media">
                  <img
                    v-bind="responsiveImage(project.thumbnail_url, '(min-width: 768px) 280px, 90vw', 768)"
                    :alt="`Tampilan ${project.title}`"
                    :loading="position < 2 ? 'eager' : 'lazy'"
                    decoding="async"
                  >
                  <span class="ar-tape map-row__tape" :style="{ '--tape': cycle(TAPE_COLORS, position) }" />
                  <span class="ar-live map-row__live" aria-hidden="true">LIVE</span>
                </span>
                <div class="map-row__text">
                  <p class="ar-mono map-row__meta">
                    Berkas {{ no }} · {{ categoryLabel(project.category) }}
                  </p>
                  <h3 class="map-row__title">
                    {{ project.title }}
                  </h3>
                  <p v-if="project.seo_description" class="map-row__body">
                    {{ project.seo_description }}
                  </p>
                  <p v-if="project.style_tags?.length" class="map-row__tags">
                    <span v-for="tag in project.style_tags.slice(0, 4)" :key="tag" class="ar-tag"><span class="ar-dot" :style="{ '--dot': tagColor(tag) }" />{{ tag }}</span>
                  </p>
                </div>
                <div class="map-row__actions">
                  <NuxtLink :to="`/project/${project.slug}`" class="ar-btn ar-btn--sm ar-btn--ink">
                    Buka berkas →
                  </NuxtLink>
                  <a
                    v-if="project.live_url"
                    :href="project.live_url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="ar-btn ar-btn--sm"
                    @click="onDemo(project, $event)"
                    @auxclick="onDemo(project, $event)"
                  >Live demo ↗<span class="sr-only"> {{ project.title }} (tab baru)</span></a>
                </div>
              </li>
            </ol>
            <div v-else class="map-note">
              <div class="map-note__text">
                <span class="map-note__title">Belum ada berkas yang cocok.</span>
                <span>Coba kata kunci lain atau tampilkan seluruh isi map.</span>
              </div>
            </div>
            <p v-if="filtered" class="map-reset">
              <button type="button" class="ar-btn ar-btn--ink" @click="reset">
                Tampilkan semua berkas
              </button>
            </p>
          </template>
        </div>
      </div>

      <NuxtLink v-if="next && next.slug !== slug" :to="`/karya/${next.slug}`" class="ar-next" :style="{ '--folder': next.color }">
        <span class="ar-next__tab">MAP BERIKUTNYA · {{ next.no }}</span>
        <span>
          <span class="ar-next__title">{{ next.label }}</span>
          <span class="map-next__sub">{{ nextSummary }}</span>
        </span>
        <span class="ar-btn ar-btn--ink">Tarik map →</span>
      </NuxtLink>
    </div>
  </main>
</template>

<style scoped>
.map {
  padding: 48px 48px 56px 64px;
}

.map-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 48px;
  margin-bottom: 64px;
}

.map-head__text {
  display: flex;
  flex: 999 1 520px;
  flex-direction: column;
  gap: 22px;
  min-width: 0;
}

.map-head__label {
  align-self: flex-start;
  max-width: 100%;
}

.map-head__no {
  text-align: center;
  letter-spacing: 0.1em;
}

.map-head__title {
  margin: 0;
  font-size: clamp(56px, 7.5vw, 112px);
  font-weight: 700;
  line-height: 0.92;
  letter-spacing: -0.05em;
  overflow-wrap: anywhere;
}

.map-head__desc {
  max-width: 560px;
  margin: 0;
  font-size: 19px;
  line-height: 1.55;
}

.map-thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.map-thumbs img {
  width: 96px;
  height: 64px;
  border: 3px solid var(--ar-paper);
  border-radius: 8px;
  object-fit: cover;
  object-position: top;
  box-shadow: 0 10px 18px -12px var(--ar-shadow);
}

.map-icons {
  display: flex;
  gap: 14px;
}

.map-icons span {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  border: 3px solid var(--ar-ink);
  border-radius: 50%;
  background: var(--ar-paper);
  box-shadow: 0 10px 18px -12px var(--ar-shadow);
}

.sheet {
  position: relative;
  flex: 1 1 400px;
  max-width: 440px;
  padding: 30px 28px 28px;
  border-radius: 10px;
  background: var(--ar-paper);
  rotate: 1.5deg;
  box-shadow: 0 28px 40px -30px rgba(20, 33, 61, 0.8);
}

.sheet__clip {
  position: absolute;
  top: -24px;
  left: 40px;
  rotate: -6deg;
}

.sheet__title {
  margin: 0 0 18px;
  font: 600 13px var(--ar-mono);
  letter-spacing: 0.08em;
}

.sheet__list {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: 14px 16px;
  margin: 0;
  font-size: 16px;
}

.sheet__list dt {
  padding-top: 3px;
  font-size: 12px;
  letter-spacing: 0;
}

.sheet__list dd {
  margin: 0;
  font-weight: 600;
}

.sheet__stamp {
  position: absolute;
  right: -24px;
  bottom: -34px;
  rotate: -16deg;
}

.map-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.map-bar__title {
  margin: 0;
  font-size: 36px;
  font-weight: 700;
  letter-spacing: -0.03em;
}

.map-bar__count {
  font: 500 16px var(--ar-mono);
  letter-spacing: 0;
}

.map-search {
  display: flex;
  align-items: center;
  gap: 10px;
  width: min(100%, 340px);
  min-height: 48px;
  padding: 0 16px;
  border-radius: 999px;
  background: rgba(251, 252, 253, 0.85);
}

.map-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: none;
  font: 500 15px var(--ar-sans);
  color: var(--ar-ink);
  outline: none;
}

.map-search:focus-within {
  outline: 3px solid var(--ar-ink);
  outline-offset: 2px;
}

.map-filters {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 32px;
}

.map-filters__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.map-filters__label {
  width: 56px;
  font-size: 12px;
}

.map-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px 0 8px;
  border: 0;
  border-radius: 999px;
  background: rgba(251, 252, 253, 0.75);
  color: var(--ar-ink);
  font: 600 14px var(--ar-sans);
  cursor: pointer;
  transition: background-color 0.2s ease, rotate 0.35s var(--ease-bounce);
}

.map-chip:hover {
  rotate: -2deg;
}

.map-chip--sm {
  min-height: 38px;
  font: 500 12px var(--ar-mono);
}

.map-chip[aria-pressed='true'] {
  background: var(--ar-ink);
  color: var(--ar-light);
}

.map-chip__dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--dot);
}

.map-chip--sm .map-chip__dot {
  width: 14px;
  height: 14px;
}

.map-rows {
  display: flex;
  flex-direction: column;
  gap: 22px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.map-row {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 28px;
  padding: 18px 20px 18px 18px;
  border-radius: 18px;
  background: var(--ar-paper);
  box-shadow: 0 18px 26px -24px var(--ar-shadow);
}

.map-row__index {
  position: absolute;
  top: 22px;
  left: -30px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  padding: 12px 0;
  border-radius: 10px 0 0 10px;
  font: 700 13px var(--ar-mono);
  writing-mode: vertical-rl;
}

.map-row__media {
  position: relative;
  flex: 0 0 280px;
}

.map-row__media img {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 10px;
  object-fit: cover;
  object-position: top;
  background: var(--ar-light);
}

.map-row__tape {
  top: -10px;
  left: 18px;
  width: 76px;
  height: 22px;
  rotate: -5deg;
}

.map-row__live {
  position: absolute;
  right: -14px;
  bottom: -12px;
  width: 56px;
  height: 56px;
}

.map-row__text {
  display: flex;
  flex: 999 1 320px;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.map-row__meta {
  margin: 0;
  font-size: 12px;
  letter-spacing: 0;
}

.map-row__title {
  margin: 0;
  font-size: 30px;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.03em;
}

.map-row__body {
  margin: 0;
  color: var(--ar-ink-soft);
  font-size: 16px;
}

.map-row__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 6px 0 0;
}

.map-row__actions {
  display: flex;
  flex: 1 1 180px;
  flex-direction: column;
  gap: 8px;
}

.map-reset {
  margin: 32px 0 0;
  text-align: center;
}

.slots {
  margin: 0;
  padding: 0;
  list-style: none;
  gap: 28px;
}

.slot {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 250px;
  padding: 26px 24px;
  border: 2.5px dashed rgba(20, 33, 61, 0.5);
  border-radius: 16px;
  background: rgba(251, 252, 253, 0.35);
}

.slot__meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
}

.slot__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border: 2px solid var(--ar-ink);
  border-radius: 16px;
  background: var(--folder);
}

.slot__title {
  font-size: 26px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.slot__body {
  color: var(--ar-ink-soft);
  font-size: 16px;
}

.map-note {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-top: 56px;
  padding: 32px 36px;
  border-radius: 16px;
  background: var(--ar-paper);
  box-shadow: 0 22px 34px -28px rgba(20, 33, 61, 0.8);
}

.map-note p {
  margin: 0;
}

.map-note__clip {
  position: absolute;
  top: -22px;
  right: 56px;
  rotate: 10deg;
}

.map-note__text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 620px;
}

.map-note__title {
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
}

.map-note__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.map-next__sub {
  display: block;
  margin-top: 6px;
  font-size: 17px;
}

@media (max-width: 767px) {
  .map {
    padding: 28px 16px 32px 24px;
  }

  .map-head {
    gap: 40px;
    margin-bottom: 48px;
  }

  .map-head__label {
    padding: 16px 20px 18px;
  }

  .map-head__title {
    font-size: clamp(36px, 11.5vw, 60px);
    overflow-wrap: normal;
  }

  .map-head__desc {
    font-size: 17px;
  }

  .map-thumbs img {
    width: 72px;
    height: 48px;
  }

  .map-icons span {
    width: 60px;
    height: 60px;
  }

  .sheet {
    flex-basis: 100%;
    padding: 28px 20px 24px;
    rotate: 0.6deg;
  }

  .sheet__list {
    grid-template-columns: 96px minmax(0, 1fr);
    gap: 10px 12px;
    font-size: 15px;
  }

  .sheet__stamp {
    right: -10px;
    bottom: -30px;
    width: 88px;
    height: 88px;
  }

  .map-bar__title {
    font-size: 30px;
  }

  .map-search {
    width: 100%;
  }

  .map-filters {
    gap: 4px;
    margin-bottom: 24px;
  }

  /* Each filter row becomes one strip that scrolls sideways. */
  .map-filters__row.ar-strip {
    flex-wrap: nowrap;
    margin-inline: -16px;
    padding: 4px 16px 6px;
    scroll-padding-inline: 16px;
  }

  .map-filters__label {
    flex: none;
    width: auto;
    margin-right: 4px;
  }

  .map-chip {
    flex: none;
    white-space: nowrap;
  }

  .map-rows {
    gap: 18px;
  }

  .map-row {
    gap: 18px;
    padding: 12px 12px 16px;
  }

  .map-row__index {
    top: 16px;
    left: -20px;
    width: 20px;
    font-size: 11px;
  }

  .map-row__media {
    flex-basis: 100%;
  }

  .map-row__live {
    right: 8px;
    bottom: 8px;
    width: 48px;
    height: 48px;
  }

  .map-row__text {
    flex-basis: 100%;
  }

  .map-row__title {
    font-size: 24px;
  }

  .map-row__body {
    font-size: 15px;
  }

  /* Both actions side by side under the text. */
  .map-row__actions {
    flex-direction: row;
    flex-basis: 100%;
  }

  .map-row__actions .ar-btn {
    flex: 1 1 0;
    padding: 0 10px;
  }

  .slot {
    min-height: 0;
    rotate: 0deg !important;
  }

  .map-note {
    padding: 28px 20px;
  }

  .map-note__title {
    font-size: 21px;
  }

  .map-note__actions,
  .map-note__actions .ar-btn {
    width: 100%;
  }
}
</style>

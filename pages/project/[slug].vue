<script setup lang="ts">
import { responsiveImage } from '~/utils/image'
import type { ClickTarget, ProjectDetail } from '~/types/database.types'
import { DOT_COLORS, buildFolders, cycle, pad, splitCaseStudy, splitTitle, tagColor } from '~/utils/karya-archive'
import { trackOutboundClick } from '~/utils/outbound'
import { categoryLabel, excerpt } from '~/utils/project'
import { serializeJsonLd } from '~/utils/structured-data'

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const siteOrigin = String(useRuntimeConfig().public.siteUrl).replace(/\/+$/, '')

const { data: project, error } = await useAsyncData(
  () => `project-${slug.value}`,
  () => $fetch<ProjectDetail>(`/api/projects/${encodeURIComponent(slug.value)}`),
)

if (error.value || !project.value) {
  const status = error.value?.statusCode ?? 404
  throw createError({
    statusCode: status,
    statusMessage: status === 404 ? 'Project tidak ditemukan' : 'Detail project sementara tidak tersedia',
    fatal: true,
  })
}

const { data: projects } = await usePublishedProjects()

// Lemari arsip: the file lives in the first folder that holds it.
const folders = computed(() => buildFolders(projects.value))
const memberships = computed(() => folders.value.filter(folder => folder.files.some(item => item.slug === slug.value)))
const home = computed(() => memberships.value[0] ?? folders.value[0])
const position = computed(() => Math.max(0, home.value?.files.findIndex(item => item.slug === slug.value) ?? 0))
const fileNo = computed(() => pad(position.value + 1))
const others = computed(() => {
  const list = (home.value?.files ?? []).filter(item => item.slug !== slug.value)
  if (!list.length) return []
  return Array.from({ length: Math.min(3, list.length) }, (_, step) => {
    const item = cycle(list, position.value + step)
    return { project: item, no: pad((home.value?.files.indexOf(item) ?? 0) + 1) }
  })
})
const name = computed(() => splitTitle(project.value?.title ?? ''))
const sections = computed(() => splitCaseStudy(project.value?.description_html ?? ''))
const host = computed(() => {
  try {
    return new URL(project.value?.live_url ?? '').host
  }
  catch {
    return ''
  }
})
const previewIsVideo = computed(() => isVideoUrl(project.value?.preview_media_url))
const previewImage = computed(() => {
  const url = project.value?.preview_media_url
  return url && !previewIsVideo.value && url !== project.value?.thumbnail_url ? url : null
})
const OTHER_TILT = ['-1deg', '0.8deg', '-0.6deg']

// The plain summary starts with the case study's first heading ("Ringkasan …"),
// so the cover uses the SEO description or the first paragraph instead.
const lead = computed(() => {
  if (project.value?.seo_description) return project.value.seo_description
  const first = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(project.value?.description_html ?? '')?.[1] ?? ''
  const plain = first.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()
  return plain ? excerpt(plain, 240) : description.value
})

const tabStrip = ref<HTMLElement | null>(null)
useTabStrip(tabStrip)

// Counts demo/repository visits for the studio statistics (ADR-009). Primary
// clicks, keyboard activation and middle clicks count; right clicks do not.
function onOutbound(target: ClickTarget, event: MouseEvent) {
  if (event.type === 'auxclick' && event.button !== 1) return
  if (project.value) trackOutboundClick(project.value.slug, target)
}

const url = computed(() => `${siteOrigin}/project/${slug.value}`)
const title = computed(() => project.value?.seo_title || `${project.value?.title} — Hygione Darriyan`)
const description = computed(() => project.value?.seo_description || excerpt(project.value?.summary ?? null))

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogImage: () => project.value?.thumbnail_url,
  ogUrl: url,
  ogType: 'article',
  articlePublishedTime: () => project.value?.created_at,
  articleModifiedTime: () => project.value?.updated_at,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
  twitterImage: () => project.value?.thumbnail_url,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: url.value }],
  script: project.value
    ? [{
        key: 'project-jsonld',
        type: 'application/ld+json',
        innerHTML: serializeJsonLd({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CreativeWork',
              '@id': `${url.value}#work`,
              name: project.value.title,
              headline: title.value,
              description: description.value,
              image: project.value.thumbnail_url,
              url: url.value,
              genre: categoryLabel(project.value.category),
              keywords: [...(project.value.tech_stack ?? []), ...(project.value.style_tags ?? [])].join(', '),
              dateCreated: project.value.created_at,
              dateModified: project.value.updated_at,
              inLanguage: 'id',
              author: { '@id': `${siteOrigin}/#person` },
              ...(project.value.live_url ? { sameAs: project.value.live_url } : {}),
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Beranda', item: `${siteOrigin}/` },
                { '@type': 'ListItem', position: 2, name: 'Karya', item: `${siteOrigin}/karya` },
                { '@type': 'ListItem', position: 3, name: project.value.title, item: url.value },
              ],
            },
          ],
        }),
      }]
    : [],
}))

const root = ref<HTMLElement | null>(null)
useSiteMotion(root, ({ gsap, reduced }) => {
  if (reduced) return
  gsap.from('.berkas__sheet', { y: 60, autoAlpha: 0, duration: 1.1, ease: 'expo.out', delay: 0.1 })
  gsap.from('.berkas__card', { y: 40, rotation: 6, autoAlpha: 0, duration: 1, ease: 'back.out(1.4)', delay: 0.45 })
})
</script>

<template>
  <main v-if="project" id="main" ref="root" class="archive">
    <div class="archive__wrap">
      <nav ref="tabStrip" class="ar-tabs" aria-label="Lokasi berkas">
        <NuxtLink to="/karya" class="ar-tab ar-tab--ink">
          ← Lemari
        </NuxtLink>
        <NuxtLink v-if="home" :to="`/karya/${home.slug}`" class="ar-tab" :style="{ '--tab': `color-mix(in srgb, ${home.color} 70%, #fbfcfd)` }">
          Map {{ home.label }}
        </NuxtLink>
        <span class="ar-tab" aria-current="page" :style="{ '--tab': home?.color }">
          <span class="ar-tab__dot" />
          Berkas {{ fileNo }} · {{ name.name }}
        </span>
      </nav>

      <div class="ar-folder berkas" :style="{ '--folder': home?.color ?? '#f2c14e' }">
        <article class="berkas__sheet">
          <KaryaClip class="berkas__clip" :size="28" />

          <section class="berkas__cover">
            <div class="berkas__intro">
              <p class="berkas__kicker ar-mono">
                <span class="berkas__no">Berkas {{ fileNo }}</span>
                <span>{{ home?.label }} · {{ categoryLabel(project.category) }}</span>
              </p>
              <h1 class="berkas__title">
                {{ name.name }}
              </h1>
              <p v-if="name.sub" class="berkas__sub">
                {{ name.sub }}
              </p>
              <p class="berkas__lead">
                {{ lead }}
              </p>
              <div class="berkas__actions">
                <a :href="project.live_url" target="_blank" rel="noopener noreferrer" class="ar-btn ar-btn--ink" @click="onOutbound('demo', $event)" @auxclick="onOutbound('demo', $event)">
                  Buka live demo ↗<span class="sr-only"> (tab baru)</span>
                </a>
                <a v-if="project.repo_url" :href="project.repo_url" target="_blank" rel="noopener noreferrer" class="ar-btn" @click="onOutbound('repo', $event)" @auxclick="onOutbound('repo', $event)">
                  Lihat repositori ↗<span class="sr-only"> (tab baru)</span>
                </a>
              </div>
            </div>

            <aside class="berkas__card" aria-label="Kartu data">
              <span class="ar-tape berkas__card-tape" />
              <p class="berkas__card-title">
                KARTU DATA
              </p>
              <dl class="berkas__facts">
                <div v-if="project.style_tags?.length">
                  <dt class="ar-mono">
                    Gaya
                  </dt>
                  <dd class="berkas__chips">
                    <NuxtLink
                      v-for="tag in project.style_tags"
                      :key="tag"
                      :to="{ path: `/karya/${home?.slug ?? 'web-app'}`, query: { gaya: tag } }"
                      class="ar-tag berkas__tag"
                    >
                      <span class="ar-dot" :style="{ '--dot': tagColor(tag) }" />{{ tag }}
                    </NuxtLink>
                  </dd>
                </div>
                <div v-if="project.tech_stack?.length">
                  <dt class="ar-mono">
                    Dibangun dengan
                  </dt>
                  <dd class="berkas__chips">
                    <span v-for="tech in project.tech_stack" :key="tech" class="berkas__stack">{{ tech }}</span>
                  </dd>
                </div>
                <div class="berkas__pair">
                  <span>
                    <dt class="ar-mono">Ada di map</dt>
                    <dd>{{ memberships.map(folder => folder.label).join(', ') || home?.label }}</dd>
                  </span>
                  <span>
                    <dt class="ar-mono">Repositori</dt>
                    <dd>{{ project.repo_url ? (project.repo_url.includes('github.com') ? 'Ada di GitHub' : 'Tersedia') : 'Belum dibagikan' }}</dd>
                  </span>
                </div>
              </dl>
              <KaryaStamp class="berkas__stamp" label="LIVE" :size="104" />
            </aside>
          </section>

          <figure class="berkas__figure">
            <span class="ar-tape berkas__figure-tape" style="--tape: rgba(228,87,46,0.55)" />
            <span class="ar-tape berkas__figure-tape berkas__figure-tape--right" style="--tape: rgba(197,224,99,0.75)" />
            <img
              v-bind="responsiveImage(project.thumbnail_url, '(min-width: 1320px) 1080px, 88vw', 1440)"
              :alt="`Tampilan halaman utama ${project.title}`"
              fetchpriority="high"
              decoding="async"
            >
            <figcaption class="ar-mono">
              <span>Lampiran A · halaman utama</span><span>{{ host }}</span>
            </figcaption>
          </figure>

          <figure v-if="previewImage || previewIsVideo" class="berkas__figure berkas__figure--b">
            <video v-if="previewIsVideo" :src="project.preview_media_url!" autoplay muted loop playsinline aria-label="Detail interaksi" />
            <img v-else v-bind="responsiveImage(previewImage!, '(min-width: 1320px) 1080px, 88vw')" :alt="`Detail interaksi ${project.title}`" loading="lazy" decoding="async">
            <figcaption class="ar-mono">
              <span>Lampiran B · detail interaksi</span>
            </figcaption>
          </figure>

          <template v-if="sections.length">
            <nav class="berkas__toc ar-strip" aria-label="Isi berkas">
              <a v-for="(section, index) in sections" :key="section.id" :href="`#${section.id}`" class="ar-tab" :style="{ '--tab': cycle(DOT_COLORS, index) }">
                <span class="ar-mono" style="font-size: 12px">{{ pad(index + 1) }}</span>{{ section.title }}
              </a>
            </nav>
            <div class="berkas__rule" />

            <div class="berkas__sections">
              <section
                v-for="(section, index) in sections"
                :id="section.id"
                :key="section.id"
                class="case"
                :class="{ 'case--final': index === sections.length - 1 && sections.length > 1 }"
                :aria-labelledby="`${section.id}-judul`"
              >
                <h2 :id="`${section.id}-judul`" class="case__title">
                  <span class="case__no" :style="{ background: cycle(DOT_COLORS, index) }">{{ pad(index + 1) }}</span>
                  {{ section.title }}
                </h2>
                <div class="case__body">
                  <!-- description_html is sanitized server-side (utils/markdown.ts) -->
                  <div class="case__prose" v-html="section.html" />
                  <span v-if="index === sections.length - 1 && sections.length > 1" class="case__stamp" aria-hidden="true">SELESAI</span>
                </div>
              </section>
            </div>
          </template>
        </article>
      </div>

      <section v-if="others.length" class="lain" aria-labelledby="lain-judul">
        <div class="lain__head">
          <h2 id="lain-judul" class="lain__title">
            Berkas lain di map ini
          </h2>
          <NuxtLink v-if="home" :to="`/karya/${home.slug}`" class="ar-btn ar-btn--sm" :style="{ background: home.color }">
            Kembali ke map {{ home.label }} →
          </NuxtLink>
        </div>
        <ul class="ar-grid-3 lain__grid">
          <li v-for="(item, index) in others" :key="item.project.id">
            <KaryaFileCard :project="item.project" :no="item.no" :tilt="OTHER_TILT[index]" :dot="cycle(DOT_COLORS, index + 1)" />
          </li>
        </ul>
      </section>
    </div>
  </main>
</template>

<style scoped>
.berkas {
  padding: 40px 40px 56px;
}

.berkas__sheet {
  position: relative;
  padding: 56px 64px 72px;
  border-radius: 12px;
  background: var(--ar-paper);
  box-shadow: 0 30px 50px -36px rgba(20, 33, 61, 0.8);
}

.berkas__clip {
  position: absolute;
  top: -30px;
  left: 72px;
  rotate: -6deg;
}

.berkas__cover {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 56px;
}

.berkas__intro {
  display: flex;
  flex: 999 1 520px;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.berkas__kicker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 0;
  letter-spacing: 0.08em;
}

.berkas__no {
  padding: 6px 12px;
  border-radius: 8px;
  background: var(--folder);
}

.berkas__title {
  margin: 0;
  font-size: clamp(56px, 8.5vw, 128px);
  font-weight: 700;
  line-height: 0.9;
  letter-spacing: -0.055em;
  overflow-wrap: anywhere;
}

.berkas__sub {
  margin: 0;
  font-size: 30px;
  font-style: italic;
  font-weight: 500;
  letter-spacing: -0.01em;
}

.berkas__lead {
  max-width: 620px;
  margin: 0;
  font-size: 20px;
  line-height: 1.55;
}

.berkas__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 6px;
}

.berkas__card {
  position: relative;
  display: flex;
  flex: 1 1 340px;
  flex-direction: column;
  gap: 18px;
  max-width: 400px;
  padding: 26px 26px 30px;
  border-radius: 12px;
  background: var(--ar-cream);
  rotate: 1.5deg;
  box-shadow: 0 24px 36px -28px rgba(20, 33, 61, 0.8);
}

.berkas__card-tape {
  top: -12px;
  left: calc(50% - 48px);
  width: 96px;
  --tape: rgba(154, 209, 212, 0.8);
  rotate: -3deg;
}

.berkas__card-title {
  margin: 0;
  font: 600 13px var(--ar-mono);
  letter-spacing: 0.08em;
}

.berkas__facts {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin: 0;
}

.berkas__facts dt {
  margin-bottom: 8px;
  font-size: 12px;
  letter-spacing: 0;
}

.berkas__facts dd {
  margin: 0;
}

.berkas__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.berkas__tag {
  background: var(--ar-paper);
  text-decoration: none;
  transition: background-color 0.2s ease;
}

.berkas__tag:hover {
  background: var(--ar-sticky);
}

.berkas__stack {
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--ar-ink);
  color: var(--ar-light);
  font: 500 12px var(--ar-mono);
}

.berkas__pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.berkas__pair > span {
  display: flex;
  flex-direction: column;
  padding: 12px;
  border-radius: 10px;
  background: var(--ar-paper);
}

.berkas__pair dt {
  margin-bottom: 4px;
  font-size: 11px;
}

.berkas__pair dd {
  font-weight: 600;
}

.berkas__stamp {
  position: absolute;
  right: -30px;
  bottom: -36px;
  rotate: -14deg;
}

.berkas__figure {
  position: relative;
  margin: 64px 0 0;
  padding: 16px 16px 14px;
  border-radius: 10px;
  background: var(--ar-ink);
  rotate: -0.4deg;
}

.berkas__figure--b {
  rotate: 0.5deg;
  margin-top: 40px;
}

.berkas__figure img,
.berkas__figure video {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 6px;
  object-fit: cover;
  object-position: top;
}

.berkas__figure-tape {
  top: -14px;
  left: 40px;
  width: 120px;
  height: 30px;
  rotate: -5deg;
}

.berkas__figure-tape--right {
  right: 40px;
  left: auto;
  rotate: 4deg;
}

.berkas__figure figcaption {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding-top: 12px;
  color: #c9d3df;
  font-size: 12px;
}

.berkas__toc {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 72px;
}

.berkas__toc .ar-tab {
  translate: 0 0;
}

.berkas__toc .ar-tab:hover {
  translate: 0 -3px;
}

.berkas__rule {
  height: 4px;
  border-radius: 0 4px 4px 4px;
  background: var(--ar-ink);
}

.berkas__sections {
  display: flex;
  flex-direction: column;
  gap: 56px;
  padding-top: 56px;
}

.case {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 40px;
  scroll-margin-top: calc(6 * var(--u));
}

.case__title {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  margin: 0;
  font-size: 30px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.03em;
}

.case__no {
  padding: 4px 10px;
  border-radius: 8px;
  font: 600 13px var(--ar-mono);
  letter-spacing: 0;
}

.case__body {
  position: relative;
  min-width: 0;
}

.case__prose {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-width: 780px;
  font-size: 18px;
  line-height: 1.6;
}

.case__prose :deep(p),
.case__prose :deep(ul),
.case__prose :deep(ol),
.case__prose :deep(blockquote),
.case__prose :deep(pre),
.case__prose :deep(h3),
.case__prose :deep(h4) {
  margin: 0;
}

.case__prose :deep(h3),
.case__prose :deep(h4) {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.case__prose :deep(a) {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.case__prose :deep(code) {
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--ar-light);
  font: 500 0.88em var(--ar-mono);
}

/* Lists become a checklist of filed items. */
.case__prose :deep(ul) {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 28px;
  padding: 0;
  list-style: none;
}

.case__prose :deep(ul li) {
  position: relative;
  padding: 14px 16px 14px 52px;
  border-radius: 12px;
  background: var(--ar-light);
  font-size: 16px;
  line-height: 1.5;
}

.case__prose :deep(ul li)::before {
  content: '';
  position: absolute;
  top: 14px;
  left: 16px;
  width: 20px;
  height: 20px;
  border: 2px solid var(--ar-ink);
  border-radius: 5px;
  background: #c5e063;
}

.case__prose :deep(ul li)::after {
  content: '';
  position: absolute;
  top: 19px;
  left: 23px;
  width: 6px;
  height: 11px;
  border: solid var(--ar-ink);
  border-width: 0 2.4px 2.4px 0;
  rotate: 45deg;
}

.case__prose :deep(ol) {
  padding-left: 1.4em;
}

.case__prose :deep(blockquote) {
  align-self: flex-start;
  max-width: 620px;
  padding: 22px 24px;
  border-radius: 4px;
  background: var(--ar-sticky);
  rotate: -1.2deg;
  box-shadow: 0 16px 24px -18px rgba(20, 33, 61, 0.7);
  font-weight: 500;
}

.case__prose :deep(img) {
  max-width: 100%;
  border-radius: 10px;
}

.case--final .case__body {
  padding: 36px 40px;
  border-radius: 16px;
  background: var(--ar-ink);
  color: var(--ar-light);
}

.case--final .case__prose :deep(p:first-child) {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: -0.015em;
}

.case--final .case__prose :deep(ul li) {
  background: rgba(238, 242, 246, 0.1);
}

.case--final .case__prose :deep(code) {
  background: rgba(238, 242, 246, 0.15);
}

.case__stamp {
  position: absolute;
  top: -18px;
  right: 40px;
  padding: 8px 14px;
  border: 3px solid #f2c14e;
  border-radius: 8px;
  background: var(--ar-ink);
  color: #f2c14e;
  font: 700 15px var(--ar-mono);
  letter-spacing: 0.12em;
  rotate: 6deg;
}

.lain {
  margin-top: 96px;
}

.lain__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 36px;
}

.lain__title {
  margin: 0;
  font-size: 40px;
  font-weight: 700;
  letter-spacing: -0.03em;
}

.lain__grid {
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (max-width: 991px) {
  .case {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  .case__title {
    flex-direction: row;
    align-items: center;
  }
}

@media (max-width: 767px) {
  .berkas {
    padding: 14px 10px 24px;
  }

  .berkas__sheet {
    padding: 40px 18px 44px;
  }

  .berkas__clip {
    left: 28px;
  }

  .berkas__cover {
    gap: 40px;
  }

  .berkas__kicker {
    gap: 8px;
    font-size: 12px;
  }

  .berkas__title {
    font-size: clamp(40px, 13vw, 64px);
    overflow-wrap: break-word;
  }

  .berkas__sub {
    font-size: 21px;
  }

  .berkas__lead {
    font-size: 17px;
  }

  .berkas__actions .ar-btn {
    flex: 1 1 100%;
  }

  .berkas__card {
    flex-basis: 100%;
    max-width: none;
    padding: 24px 18px 26px;
    rotate: 0.6deg;
  }

  .berkas__stamp {
    right: -6px;
    bottom: -30px;
    width: 84px;
    height: 84px;
  }

  .berkas__figure {
    margin-top: 48px;
    padding: 10px 10px 10px;
  }

  .berkas__figure-tape {
    width: 84px;
    height: 24px;
  }

  .berkas__figure figcaption {
    flex-direction: column;
    gap: 2px;
    font-size: 11px;
  }

  .berkas__toc.ar-strip {
    flex-wrap: nowrap;
    margin: 48px -18px 0;
    padding: 0 18px;
  }

  .berkas__toc .ar-tab {
    min-height: 44px;
  }

  .berkas__sections {
    gap: 44px;
    padding-top: 36px;
  }

  .case__title {
    font-size: 24px;
  }

  .case__prose {
    font-size: 16px;
  }

  .case__prose :deep(ul) {
    grid-template-columns: 1fr;
  }

  .case__prose :deep(ul li) {
    font-size: 15px;
  }

  .case--final .case__body {
    padding: 34px 20px 24px;
  }

  .case--final .case__prose :deep(p:first-child) {
    font-size: 19px;
  }

  .case__stamp {
    right: 18px;
    font-size: 13px;
  }

  .lain {
    margin-top: 72px;
  }

  .lain__title {
    font-size: 28px;
  }

  .lain__head .ar-btn {
    width: 100%;
  }
}

@media (max-width: 399px) {
  .berkas__pair {
    grid-template-columns: 1fr;
  }
}
</style>

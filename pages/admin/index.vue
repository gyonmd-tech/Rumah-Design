<script setup lang="ts">
import AdminIcon from '~/components/admin/AdminIcon.vue'
import AAreaChart from '~/components/admin/charts/AAreaChart.vue'
import ABarList from '~/components/admin/charts/ABarList.vue'
import ADonut from '~/components/admin/charts/ADonut.vue'
import ASparkline from '~/components/admin/charts/ASparkline.vue'
import AStackedBar from '~/components/admin/charts/AStackedBar.vue'
import ABadge from '~/components/admin/ui/ABadge.vue'
import AStat from '~/components/admin/ui/AStat.vue'
import type { Database, Project, ProjectClickStats } from '~/types/database.types'
import { gradeTone, groupTop, percentChange, splitPeriods, type DailyClicks, type SeoGrade } from '~/utils/admin-stats'
import { PERSONAL_IDENTITY } from '~/utils/identity'
import { categoryLabel } from '~/utils/project'
import { analyzeSeoQuality } from '~/utils/seo'

definePageMeta({ middleware: 'admin', layout: 'admin' })
useSeoMeta({ title: 'Ringkasan — Studio Hygione Darriyan', robots: 'noindex, nofollow' })

const client = useSupabaseClient<Database>()

const { data: projects } = await useAsyncData('admin-dashboard-projects', async () => {
  const { data, error } = await client
    .from('projects')
    .select('id, title, slug, category, status, updated_at, description, seo_title, seo_description, focus_keyword, live_url, thumbnail_url, repo_url')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Project[]
}, { default: () => [] as Project[] })

// Click data is optional: without the migrations the charts show an empty state.
const { data: clickTotals } = await useAsyncData('admin-dashboard-click-totals', async () => {
  const { data, error } = await client.rpc('project_click_stats')
  return error ? null : (data as ProjectClickStats[])
})

const { data: daily } = await useAsyncData('admin-dashboard-click-daily', async () => {
  const { data, error } = await client.rpc('project_click_daily', { p_days: 60 })
  return error ? null : (data as DailyClicks[]).map(d => ({ day: d.day, demo: Number(d.demo), repo: Number(d.repo) }))
})

// Greeting
const now = new Date()
const hour = now.getHours()
const greeting = hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam'
const today = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now)
// The studio has a single owner, so greet by name rather than by email handle.
const firstName = PERSONAL_IDENTITY.brandName.split(' ')[0]

// SEO
const seo = computed(() => projects.value.map((p) => {
  const analysis = analyzeSeoQuality({
    title: p.title,
    slug: p.slug,
    description: p.description,
    seoTitle: p.seo_title,
    seoDescription: p.seo_description,
    focusKeyword: p.focus_keyword,
    liveUrl: p.live_url,
    thumbnailUrl: p.thumbnail_url,
  })
  return { project: p, score: analysis.score, grade: analysis.grade as SeoGrade }
}))
const avgSeo = computed(() => seo.value.length ? Math.round(seo.value.reduce((sum, s) => sum + s.score, 0) / seo.value.length) : 0)
const gradeCounts = computed(() => (['A', 'B', 'C', 'D'] as const).map(grade => ({ grade, count: seo.value.filter(s => s.grade === grade).length })))
const gradeColors: Record<SeoGrade, string> = { A: 'var(--a-cyan)', B: 'var(--a-accent)', C: 'var(--a-amber)', D: 'var(--a-rose)' }
const weakest = computed(() => [...seo.value].sort((a, b) => a.score - b.score).slice(0, 3))

// Projects
const published = computed(() => projects.value.filter(p => p.status === 'published').length)
const drafts = computed(() => projects.value.length - published.value)
const recent = computed(() => projects.value.slice(0, 5))

// Categories
const categoryColors = ['var(--a-accent)', 'var(--a-cyan)', 'var(--a-amber)', 'var(--a-rose)', 'var(--a-muted)']
const categories = computed(() => {
  const counts = new Map<string, number>()
  for (const p of projects.value) counts.set(p.category, (counts.get(p.category) ?? 0) + 1)
  return groupTop([...counts].map(([key, value]) => ({ key, label: categoryLabel(key as Project['category']), value })), 5)
    .map((segment, i) => ({ ...segment, color: categoryColors[i] }))
})

// Clicks
const last30 = computed(() => daily.value?.slice(-30) ?? [])
const demo = computed(() => daily.value ? splitPeriods(daily.value, 'demo', 30) : null)
const repo = computed(() => daily.value ? splitPeriods(daily.value, 'repo', 30) : null)
const dayLabel = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })
const trendLabels = computed(() => last30.value.map(d => dayLabel.format(new Date(`${d.day}T00:00:00Z`))))
const topProjects = computed(() => {
  if (!clickTotals.value) return []
  const byId = new Map(projects.value.map(p => [p.id, p]))
  return [...clickTotals.value]
    .filter(row => byId.has(row.project_id) && Number(row.demo_total) > 0)
    .sort((a, b) => Number(b.demo_total) - Number(a.demo_total))
    .slice(0, 5)
    .map(row => ({ key: row.project_id, label: byId.get(row.project_id)!.title, value: Number(row.demo_total), to: `/admin/projects/${row.project_id}/edit` }))
})

const updatedFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
function gradeOf(id: string) {
  return seo.value.find(s => s.project.id === id)
}
</script>

<template>
  <div class="dash">
    <header class="dash__head">
      <div>
        <p class="a-eyebrow dash__date">{{ today }}</p>
        <h1 class="dash__title">
          {{ greeting }}, <span class="a-serif dash__name">{{ firstName }}</span>
        </h1>
        <p class="dash__lede">Ringkasan portofolio, kunjungan demo, dan kesehatan SEO dalam satu tempat.</p>
      </div>
      <div class="dash__actions">
        <ABadge tone="success">Situs live</ABadge>
        <NuxtLink to="/admin/projects/new" class="dash__cta">
          <AdminIcon name="plus" size="15" stroke-width="2.25" />
          Project baru
        </NuxtLink>
      </div>
    </header>

    <section class="dash__stats" aria-label="Angka utama">
      <AStat
        label="Klik demo · 30 hari"
        :value="demo?.current ?? '–'"
        :delta="demo ? percentChange(demo.current, demo.previous) : null"
        :hint="demo ? 'vs 30 hari sebelumnya' : 'Data klik belum tersedia'"
      >
        <ASparkline :values="last30.map(d => d.demo)" label="Klik demo harian, 30 hari" />
      </AStat>
      <AStat
        label="Klik repository · 30 hari"
        :value="repo?.current ?? '–'"
        :delta="repo ? percentChange(repo.current, repo.previous) : null"
        :hint="repo ? 'vs 30 hari sebelumnya' : 'Data klik belum tersedia'"
      >
        <ASparkline :values="last30.map(d => d.repo)" color="var(--a-accent)" label="Klik repository harian, 30 hari" />
      </AStat>
      <AStat label="Project published" :value="published" :suffix="`/ ${projects.length}`" :hint="drafts ? `${drafts} draft tersimpan` : 'Tidak ada draft'" />
      <AStat label="Rata-rata skor SEO" :value="avgSeo" suffix="/ 100" :hint="avgSeo >= 85 ? 'Metadata dalam kondisi prima' : 'Masih ada ruang perbaikan'">
        <div class="dash__meter" role="meter" :aria-valuenow="avgSeo" aria-valuemin="0" aria-valuemax="100" aria-label="Rata-rata skor SEO">
          <span :style="{ width: `${avgSeo}%`, background: avgSeo >= 85 ? 'var(--a-cyan)' : avgSeo >= 70 ? 'var(--a-accent)' : 'var(--a-amber)' }" />
        </div>
      </AStat>
    </section>

    <section class="dash__row dash__row--wide">
      <article class="a-card dash__panel">
        <header class="dash__panel-head">
          <h2>Tren klik 30 hari</h2>
          <div class="dash__legend">
            <span><i style="background: var(--a-cyan)" />Demo</span>
            <span><i style="background: var(--a-accent)" />Repository</span>
          </div>
        </header>
        <AAreaChart
          v-if="last30.length"
          :labels="trendLabels"
          :series="[
            { label: 'Demo', values: last30.map(d => d.demo), color: 'var(--a-cyan)' },
            { label: 'Repository', values: last30.map(d => d.repo), color: 'var(--a-accent)', dashed: true },
          ]"
          label="Klik demo dan repository per hari selama 30 hari"
        />
        <p v-else class="dash__empty">
          Data tren belum tersedia. Grafik muncul setelah fungsi <code>project_click_daily</code> aktif di Supabase.
        </p>
      </article>

      <article class="a-card dash__panel">
        <header class="dash__panel-head">
          <h2>Project terpopuler</h2>
          <span class="a-eyebrow">Klik demo, total</span>
        </header>
        <ABarList :items="topProjects" unit="klik" empty="Belum ada klik demo yang tercatat." />
      </article>
    </section>

    <section class="dash__row">
      <article class="a-card dash__panel">
        <header class="dash__panel-head">
          <h2>Kesehatan SEO</h2>
          <NuxtLink to="/admin/seo" class="dash__link">Buka SEO →</NuxtLink>
        </header>
        <div class="dash__seo">
          <ADonut
            :segments="gradeCounts.filter(g => g.count).map(g => ({ label: `Grade ${g.grade}`, value: g.count, color: gradeColors[g.grade] }))"
            label="Sebaran grade SEO"
          >
            <span class="dash__donut-num"><span class="a-serif">{{ avgSeo }}</span><small>rata-rata</small></span>
          </ADonut>
          <div class="dash__grades">
            <ABadge v-for="g in gradeCounts" :key="g.grade" :tone="gradeTone(g.grade)">Grade {{ g.grade }} · {{ g.count }}</ABadge>
          </div>
        </div>
        <p class="a-eyebrow dash__sub">Perlu perhatian</p>
        <ul class="dash__list">
          <li v-for="item in weakest" :key="item.project.id">
            <NuxtLink :to="`/admin/projects/${item.project.id}/edit`">{{ item.project.title }}</NuxtLink>
            <ABadge :tone="gradeTone(item.grade)">{{ item.score }}</ABadge>
          </li>
        </ul>
      </article>

      <article class="a-card dash__panel">
        <header class="dash__panel-head">
          <h2>Komposisi kategori</h2>
          <span class="a-eyebrow a-num">{{ projects.length }} project</span>
        </header>
        <AStackedBar :segments="categories" label="Jumlah project per kategori" />
      </article>

      <article class="a-card dash__panel">
        <header class="dash__panel-head">
          <h2>Terakhir diperbarui</h2>
          <NuxtLink to="/admin/projects" class="dash__link">Semua →</NuxtLink>
        </header>
        <ul class="dash__list dash__list--recent">
          <li v-for="p in recent" :key="p.id">
            <div class="dash__recent">
              <NuxtLink :to="`/admin/projects/${p.id}/edit`">{{ p.title }}</NuxtLink>
              <span class="a-num">{{ updatedFormat.format(new Date(p.updated_at)) }}</span>
            </div>
            <div class="dash__recent-badges">
              <ABadge :tone="p.status === 'published' ? 'success' : 'neutral'">{{ p.status === 'published' ? 'Published' : 'Draft' }}</ABadge>
              <ABadge v-if="gradeOf(p.id)" :tone="gradeTone(gradeOf(p.id)!.grade)" :dot="false">SEO {{ gradeOf(p.id)!.score }}</ABadge>
            </div>
          </li>
        </ul>
      </article>
    </section>
  </div>
</template>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.dash__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem 2rem;
  margin-bottom: 0.5rem;
}

.dash__date {
  margin: 0 0 0.4rem;
  text-transform: capitalize;
}

.dash__title {
  margin: 0;
  font-size: clamp(1.75rem, 2.4vw + 1rem, 2.6rem);
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.05;
  color: var(--a-text);
}

.dash__name {
  font-style: italic;
  font-size: 1.12em;
  color: var(--a-accent-text);
}

.dash__lede {
  margin: 0.6rem 0 0;
  max-width: 36rem;
  font-size: 0.95rem;
  color: var(--a-text-2);
}

.dash__actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.dash__cta {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.6rem 1rem;
  border-radius: 0.75rem;
  background: var(--a-accent);
  color: var(--a-on-accent);
  font-size: 0.88rem;
  font-weight: 600;
  text-decoration: none;
  transition: transform 160ms ease, filter 160ms ease;
}

.dash__cta:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}

.dash__stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
}

@media (min-width: 1100px) {
  .dash__stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.dash__meter {
  height: 0.4rem;
  margin-top: 0.6rem;
  border-radius: 999px;
  background: var(--a-surface-2);
  overflow: hidden;
}

.dash__meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
}

.dash__row {
  display: grid;
  gap: 0.9rem;
}

@media (min-width: 900px) {
  .dash__row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dash__row--wide {
    grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  }
}

@media (min-width: 1240px) {
  .dash__row:not(.dash__row--wide) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.dash__panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.2rem 1.25rem 1.3rem;
  min-width: 0;
}

.dash__panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

.dash__panel-head h2 {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--a-text);
}

.dash__legend {
  display: flex;
  gap: 0.9rem;
  font-size: 0.78rem;
  color: var(--a-text-2);
}

.dash__legend span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.dash__legend i {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 999px;
}

.dash__empty {
  margin: auto 0;
  padding: 2rem 0;
  font-size: 0.88rem;
  color: var(--a-muted);
  text-align: center;
}

.dash__empty code {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  color: var(--a-text-2);
}

.dash__link {
  font-size: 0.82rem;
  color: var(--a-accent-text);
  text-decoration: none;
}

.dash__link:hover {
  text-decoration: underline;
}

.dash__seo {
  display: flex;
  align-items: center;
  gap: 1.25rem;
}

.dash__donut-num {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1;
  font-size: 1.8rem;
  color: var(--a-text);
}

.dash__donut-num small {
  margin-top: 0.2rem;
  font-size: 0.68rem;
  color: var(--a-muted);
}

.dash__grades {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.4rem;
}

.dash__sub {
  margin: 0.25rem 0 -0.4rem;
}

.dash__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dash__list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.6rem 0;
  border-top: 1px solid var(--a-border);
  font-size: 0.88rem;
}

.dash__list li:first-child {
  border-top: 0;
}

.dash__list a {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--a-text);
  text-decoration: none;
}

.dash__list a:hover {
  color: var(--a-accent-text);
}

.dash__list--recent li {
  flex-direction: column;
  align-items: stretch;
  gap: 0.4rem;
}

.dash__recent {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
}

.dash__recent span {
  flex: none;
  font-size: 0.78rem;
  color: var(--a-muted);
}

.dash__recent-badges {
  display: flex;
  gap: 0.4rem;
}
</style>

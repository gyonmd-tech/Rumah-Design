<script setup lang="ts">
import AdminIcon from '~/components/admin/AdminIcon.vue'
import type { Database, Project } from '~/types/database.types'
import { analyzeSeoQuality } from '~/utils/seo'
import ABadge from '~/components/admin/ui/ABadge.vue'
import AStat from '~/components/admin/ui/AStat.vue'
import ADonut from '~/components/admin/charts/ADonut.vue'
import { gradeTone, type SeoGrade } from '~/utils/admin-stats'

definePageMeta({ middleware: 'admin', layout: 'admin' })
useSeoMeta({ title: 'SEO — Studio Hygione Darriyan', robots: 'noindex, nofollow' })

const client = useSupabaseClient<Database>()
const searchQuery = ref('')
const selectedFilter = ref<'all' | 'needs_attention' | 'grade_a'>('all')

const { data: projects, status } = await useAsyncData('admin-seo-projects', async () => {
  const { data, error } = await client
    .from('projects')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data as Project[]) ?? []
})

const seoReport = computed(() => {
  const list = projects.value || []
  const analyzed = list.map((project) => {
    const analysis = analyzeSeoQuality({
      title: project.title,
      slug: project.slug,
      description: project.description,
      seoTitle: project.seo_title,
      seoDescription: project.seo_description,
      focusKeyword: project.focus_keyword,
      liveUrl: project.live_url,
      thumbnailUrl: project.thumbnail_url,
    })
    return { project, analysis }
  })

  const total = analyzed.length
  const avgScore = total > 0 ? Math.round(analyzed.reduce((acc, curr) => acc + curr.analysis.score, 0) / total) : 0
  const gradeACount = analyzed.filter(item => item.analysis.grade === 'A').length
  const needsAttention = analyzed.filter(item => item.analysis.score < 75)

  const grades = (['A', 'B', 'C', 'D'] as SeoGrade[]).map(grade => ({
    grade,
    count: analyzed.filter(item => item.analysis.grade === grade).length,
  }))

  return { total, avgScore, gradeACount, needsAttention, analyzed, grades }
})

const filters = computed(() => [
  { id: 'all' as const, label: 'Semua', count: seoReport.value.total },
  { id: 'needs_attention' as const, label: 'Perlu perhatian', count: seoReport.value.needsAttention.length },
  { id: 'grade_a' as const, label: 'Grade A', count: seoReport.value.gradeACount },
])

const gradeColors: Record<SeoGrade, string> = {
  A: 'var(--a-cyan)',
  B: 'var(--a-accent)',
  C: 'var(--a-amber)',
  D: 'var(--a-rose)',
}

const filteredProjects = computed(() => {
  let list = [...seoReport.value.analyzed].sort((a, b) => a.analysis.score - b.analysis.score)

  if (selectedFilter.value === 'needs_attention') {
    list = list.filter(item => item.analysis.score < 75)
  }
  else if (selectedFilter.value === 'grade_a') {
    list = list.filter(item => item.analysis.grade === 'A')
  }

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase()
    list = list.filter(item =>
      item.project.title.toLowerCase().includes(q)
      || item.project.slug.toLowerCase().includes(q)
      || (item.project.focus_keyword ?? '').toLowerCase().includes(q),
    )
  }

  return list
})

// Installed features, not measured runtime health or Google indexing status.
const infraChecks = [
  {
    id: 'ssr',
    icon: 'database',
    label: 'Render di server',
    description: 'HTML lengkap dirender di server sebelum sampai ke mesin pencari.',
  },
  {
    id: 'sitemap',
    icon: 'sitemap',
    label: 'Sitemap dinamis',
    description: 'Slug project published terdaftar otomatis di /sitemap.xml.',
  },
  {
    id: 'og',
    icon: 'image',
    label: 'Open Graph',
    description: 'Kartu pratinjau saat dibagikan ke WhatsApp, X, dan LinkedIn.',
  },
  {
    id: 'schema',
    icon: 'code',
    label: 'Structured data',
    description: 'JSON-LD CreativeWork dan Person di halaman project dan profil.',
  },
]
</script>

<template>
  <div class="a-page">
    <header class="a-page-head">
      <div>
        <p class="a-eyebrow">Kualitas konten</p>
        <h1 class="a-title">Kesehatan <em>SEO</em></h1>
        <p class="a-lede">Audit judul, deskripsi, panjang konten, dan topik tiap project. Ini panduan internal — status indeks dan klik tetap dicek di Google Search Console.</p>
      </div>
      <a href="/sitemap.xml" target="_blank" rel="noopener" class="a-btn a-btn--ghost">
        <AdminIcon name="sitemap" size="15" />
        <span>Buka sitemap.xml</span>
        <AdminIcon name="external" size="12" />
      </a>
    </header>

    <div class="seo__stats">
      <AStat label="Skor rata-rata" :value="seoReport.avgScore" suffix="/100" :hint="`Dari ${seoReport.total} project`">
        <template #icon><AdminIcon name="seo" size="15" /></template>
        <div class="seo__bar" role="img" :aria-label="`Skor rata-rata ${seoReport.avgScore} dari 100`">
          <span :style="{ width: `${seoReport.avgScore}%` }" />
        </div>
      </AStat>
      <AStat label="Grade A" :value="seoReport.gradeACount" hint="Semua pemeriksaan utama lolos">
        <template #icon><AdminIcon name="check-circle" size="15" /></template>
      </AStat>
      <AStat label="Perlu perhatian" :value="seoReport.needsAttention.length" hint="Skor di bawah 75">
        <template #icon><AdminIcon name="alert" size="15" /></template>
      </AStat>
      <div class="a-card seo__dist">
        <span class="a-eyebrow">Sebaran grade</span>
        <div class="seo__dist-body">
          <ADonut
            :segments="seoReport.grades.map(g => ({ label: `Grade ${g.grade}`, value: g.count, color: gradeColors[g.grade] }))"
            :size="76"
            :label="`Sebaran grade SEO dari ${seoReport.total} project`"
          />
          <ul class="seo__legend">
            <li v-for="g in seoReport.grades" :key="g.grade">
              <span class="seo__swatch" :style="{ background: gradeColors[g.grade] }" />
              <span>{{ g.grade }}</span>
              <span class="a-num">{{ g.count }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <section class="a-card">
      <div class="seo__table-head">
        <div>
          <h2 class="a-section__title">Audit per project</h2>
          <p class="a-section__desc">Diurutkan dari skor terendah, supaya yang paling butuh perbaikan ada di atas.</p>
        </div>
        <div class="seo__controls">
          <label class="a-searchbox seo__search">
            <AdminIcon name="search" size="15" />
            <span class="sr-only">Cari project</span>
            <input v-model="searchQuery" type="search" placeholder="Cari project atau topik">
          </label>
          <div class="a-seg" role="group" aria-label="Filter audit">
            <button
              v-for="f in filters"
              :key="f.id"
              type="button"
              :aria-pressed="selectedFilter === f.id"
              @click="selectedFilter = f.id"
            >
              {{ f.label }} <span class="seo__count a-num">{{ f.count }}</span>
            </button>
          </div>
        </div>
      </div>

      <div v-if="status === 'pending'" class="a-empty"><p>Menganalisis project…</p></div>

      <div v-else-if="filteredProjects.length === 0" class="a-empty">
        <span class="a-empty__icon"><AdminIcon name="search" size="18" /></span>
        <p class="a-empty__title">Tidak ada yang cocok</p>
        <p>Coba ubah filter atau kata pencarian.</p>
      </div>

      <div v-else class="a-table-wrap">
        <table class="a-table seo__table">
          <thead>
            <tr>
              <th>Project</th>
              <th>Skor</th>
              <th>Topik utama</th>
              <th>Konten</th>
              <th>Temuan</th>
              <th class="seo__end"><span class="sr-only">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="{ project, analysis } in filteredProjects" :key="project.id">
              <td>
                <NuxtLink :to="`/admin/projects/${project.id}/edit?tab=seo`" class="seo__name" :title="project.title">{{ project.title }}</NuxtLink>
                <span class="seo__slug a-mono">/{{ project.slug }}</span>
              </td>
              <td>
                <ABadge :tone="gradeTone(analysis.grade as SeoGrade)">{{ analysis.score }} · {{ analysis.grade }}</ABadge>
              </td>
              <td>
                <template v-if="project.focus_keyword">
                  <p class="seo__kw" :title="project.focus_keyword">{{ project.focus_keyword }}</p>
                  <p class="seo__sub">{{ analysis.keywordCount ?? 0 }}× muncul</p>
                </template>
                <span v-else class="seo__sub">Belum diatur</span>
              </td>
              <td>
                <p class="seo__kw a-num">{{ analysis.wordCount }} kata</p>
                <p :class="['seo__sub', analysis.wordCount >= 300 ? 'is-ok' : 'is-warn']">{{ analysis.wordCount >= 300 ? 'Memadai' : 'Terlalu singkat' }}</p>
              </td>
              <td>
                <ul v-if="analysis.auditItems.some(a => a.status !== 'pass')" class="seo__issues">
                  <li
                    v-for="issue in analysis.auditItems.filter(a => a.status !== 'pass').slice(0, 2)"
                    :key="issue.id"
                    :class="`is-${issue.status}`"
                  >
                    <AdminIcon name="alert" size="12" />
                    <span>{{ issue.message }}</span>
                  </li>
                </ul>
                <span v-else class="seo__sub is-ok">Semua pemeriksaan lolos</span>
              </td>
              <td class="seo__end">
                <NuxtLink :to="`/admin/projects/${project.id}/edit?tab=seo`" class="a-btn a-btn--ghost a-btn--sm">
                  <span>Perbaiki</span>
                  <AdminIcon name="arrow-right" size="13" />
                </NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="a-card a-section">
      <div class="a-section__head">
        <div>
          <h2 class="a-section__title">Fondasi teknis</h2>
          <p class="a-section__desc">Fitur yang terpasang di situs. Daftar ini bukan hasil pemeriksaan otomatis — verifikasi respons production bila ada perubahan.</p>
        </div>
      </div>
      <ul class="seo__infra">
        <li v-for="check in infraChecks" :key="check.id">
          <span class="seo__infra-icon"><AdminIcon :name="check.icon" size="15" /></span>
          <div>
            <p class="seo__infra-label">{{ check.label }}</p>
            <p class="a-hint">{{ check.description }}</p>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.seo__stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
}

@media (min-width: 1100px) {
  .seo__stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .seo__dist {
    grid-column: auto;
  }
}

.seo__bar {
  height: 0.375rem;
  margin-top: 0.35rem;
  overflow: hidden;
  border-radius: 999px;
  background: var(--a-surface-2);
}

.seo__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--a-accent);
}

.seo__dist {
  grid-column: span 2 / span 2;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 1.1rem 1.2rem 1rem;
}

.seo__dist-body {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.seo__legend {
  display: grid;
  grid-template-columns: repeat(2, auto);
  gap: 0.3rem 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.8rem;
  color: var(--a-text-2);
}

.seo__legend li {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.seo__legend .a-num {
  color: var(--a-text);
  font-weight: 600;
}

.seo__swatch {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 0.15rem;
}

.seo__table-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem 1.25rem 1rem;
  border-bottom: 1px solid var(--a-border);
}

.seo__controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.seo__search {
  flex: 1 1 14rem;
}

.seo__count {
  color: var(--a-muted);
}

.seo__table {
  min-width: 880px;
}

.seo__end {
  text-align: right !important;
  white-space: nowrap;
}

.seo__name {
  display: block;
  max-width: 15rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  color: var(--a-text);
  text-decoration: none;
}

.seo__name:hover {
  color: var(--a-accent-text);
}

.seo__slug {
  display: block;
  max-width: 15rem;
  margin-top: 0.15rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--a-muted);
}

.seo__kw {
  max-width: 11rem;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--a-text);
}

.seo__sub {
  margin: 0.15rem 0 0;
  font-size: 0.76rem;
  color: var(--a-muted);
}

.seo__sub.is-ok { color: var(--a-cyan-text); }
.seo__sub.is-warn { color: var(--a-amber-text); }

.seo__issues {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  max-width: 17rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.seo__issues li {
  display: flex;
  gap: 0.4rem;
  font-size: 0.76rem;
  line-height: 1.4;
  color: var(--a-text-2);
}

.seo__issues li > :deep(svg) {
  flex: none;
  margin-top: 0.1rem;
}

.seo__issues li.is-warning > :deep(svg) { color: var(--a-amber); }
.seo__issues li.is-fail > :deep(svg) { color: var(--a-rose); }

.seo__issues span {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.seo__infra {
  display: grid;
  gap: 1rem 1.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (min-width: 768px) {
  .seo__infra {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.seo__infra li {
  display: flex;
  gap: 0.8rem;
}

.seo__infra-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 0.65rem;
  background: var(--a-surface-2);
  color: var(--a-accent-text);
}

.seo__infra-label {
  margin: 0 0 0.15rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--a-text);
}
</style>

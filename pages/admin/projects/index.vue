<script setup lang="ts">
import AdminIcon from '~/components/admin/AdminIcon.vue'
import AdminModal from '~/components/admin/AdminModal.vue'
import ABadge from '~/components/admin/ui/ABadge.vue'
import AStat from '~/components/admin/ui/AStat.vue'
import type { Database, Project, ProjectClickStats, ProjectStatus } from '~/types/database.types'
import { gradeTone, type SeoGrade } from '~/utils/admin-stats'
import { PROJECT_CATEGORIES, categoryLabel } from '~/utils/project'
import { analyzeSeoQuality } from '~/utils/seo'

definePageMeta({ middleware: 'admin', layout: 'admin' })
useSeoMeta({ title: 'Projects — Studio Hygione Darriyan', robots: 'noindex, nofollow' })

const client = useSupabaseClient<Database>()
const { toggleProjectStatus, deleteProject } = useProjectAdmin()
const { success, error: toastError, info } = useToast()

const searchQuery = ref('')
const selectedCategory = ref<string>('all')
const selectedStatus = ref<string>('all')
const selectedSeoGrade = ref<'all' | SeoGrade>('all')
const sortBy = ref<'updated_desc' | 'updated_asc' | 'title_asc' | 'seo_desc' | 'seo_asc' | 'clicks_desc'>('updated_desc')
const viewMode = ref<'table' | 'grid' | 'list'>('table')

const projectToDelete = ref<Project | null>(null)
const isDeleting = ref(false)

const { data: projects, status, refresh } = await useAsyncData('admin-projects-list', async () => {
  const { data, error } = await client
    .from('projects')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data as Project[]) ?? []
})

// Demo/repository click counts (ADR-009). Null when unavailable (e.g. the
// migration is not applied yet); the table then shows "–".
const { data: clickStats } = await useAsyncData('admin-project-clicks', async () => {
  const { data, error } = await client.rpc('project_click_stats')
  if (error) {
    console.error('Unable to load click statistics:', error.message)
    return null
  }
  return new Map((data as ProjectClickStats[]).map(row => [row.project_id, row]))
})

function projectClicks(project: Project) {
  if (!clickStats.value) return null
  return clickStats.value.get(project.id) ?? { project_id: project.id, demo_total: 0, demo_30d: 0, repo_total: 0, repo_30d: 0 }
}

// One SEO analysis per project, shared by stats, filters, sorting and badges.
const seoById = computed(() => new Map((projects.value ?? []).map(p => [p.id, analyzeSeoQuality({
  title: p.title,
  slug: p.slug,
  description: p.description,
  seoTitle: p.seo_title,
  seoDescription: p.seo_description,
  focusKeyword: p.focus_keyword,
  liveUrl: p.live_url,
  thumbnailUrl: p.thumbnail_url,
})])))

function seoOf(project: Project) {
  return seoById.value.get(project.id)!
}

const stats = computed(() => {
  const list = projects.value ?? []
  const total = list.length
  const published = list.filter(p => p.status === 'published').length
  const scores = list.map(p => seoOf(p).score)
  const avgSeo = total ? Math.round(scores.reduce((a, b) => a + b, 0) / total) : 0
  const gradeA = list.filter(p => seoOf(p).grade === 'A').length
  const clickRows = clickStats.value ? [...clickStats.value.values()] : null
  const demoClicks30d = clickRows ? clickRows.reduce((sum, row) => sum + Number(row.demo_30d), 0) : null
  const repoClicks30d = clickRows ? clickRows.reduce((sum, row) => sum + Number(row.repo_30d), 0) : null
  return { total, published, draft: total - published, avgSeo, gradeA, demoClicks30d, repoClicks30d }
})

const hasFilters = computed(() => Boolean(searchQuery.value.trim()) || selectedCategory.value !== 'all' || selectedStatus.value !== 'all' || selectedSeoGrade.value !== 'all')

function resetFilters() {
  searchQuery.value = ''
  selectedCategory.value = 'all'
  selectedStatus.value = 'all'
  selectedSeoGrade.value = 'all'
}

const filteredProjects = computed(() => {
  let result = [...(projects.value ?? [])]

  const q = searchQuery.value.toLowerCase().trim()
  if (q) {
    result = result.filter(p =>
      p.title.toLowerCase().includes(q)
      || p.slug.toLowerCase().includes(q)
      || p.category.toLowerCase().includes(q)
      || p.tech_stack.some(t => t.toLowerCase().includes(q))
      || p.style_tags.some(s => s.toLowerCase().includes(q)),
    )
  }
  if (selectedCategory.value !== 'all') result = result.filter(p => p.category === selectedCategory.value)
  if (selectedStatus.value !== 'all') result = result.filter(p => p.status === selectedStatus.value)
  if (selectedSeoGrade.value !== 'all') result = result.filter(p => seoOf(p).grade === selectedSeoGrade.value)

  const time = (p: Project) => new Date(p.updated_at).getTime()
  const sorters: Record<typeof sortBy.value, (a: Project, b: Project) => number> = {
    updated_desc: (a, b) => time(b) - time(a),
    updated_asc: (a, b) => time(a) - time(b),
    title_asc: (a, b) => a.title.localeCompare(b.title),
    seo_desc: (a, b) => seoOf(b).score - seoOf(a).score,
    seo_asc: (a, b) => seoOf(a).score - seoOf(b).score,
    clicks_desc: (a, b) => Number(projectClicks(b)?.demo_total ?? 0) - Number(projectClicks(a)?.demo_total ?? 0),
  }
  return result.sort(sorters[sortBy.value])
})

const shortDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

async function quickToggleStatus(project: Project) {
  const newStatus: ProjectStatus = project.status === 'published' ? 'draft' : 'published'
  try {
    await toggleProjectStatus(project.id, newStatus)
    project.status = newStatus
    success(`"${project.title}" sekarang ${newStatus === 'published' ? 'published' : 'draft'}`)
  }
  catch (err) {
    toastError(err instanceof Error ? err.message : 'Gagal memperbarui status.')
  }
}

async function copyPublicLink(project: Project) {
  const url = `${window.location.origin}/project/${project.slug}`
  try {
    await navigator.clipboard.writeText(url)
    success(`Tautan disalin: /project/${project.slug}`)
  }
  catch {
    info(`URL: ${url}`)
  }
}

function promptDelete(project: Project) {
  projectToDelete.value = project
}

async function confirmDelete() {
  if (!projectToDelete.value) return
  isDeleting.value = true
  try {
    await deleteProject(projectToDelete.value.id)
    success(`Project "${projectToDelete.value.title}" dihapus.`)
    await refresh()
  }
  catch (err) {
    toastError(err instanceof Error ? err.message : 'Gagal menghapus project.')
  }
  finally {
    isDeleting.value = false
    projectToDelete.value = null
  }
}

function exportJsonBackup() {
  if (!projects.value?.length) return
  const blob = new Blob([JSON.stringify(projects.value, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `hygione-darriyan-projects-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
  success('Backup JSON diunduh.')
}

const viewOptions = [
  { value: 'table', label: 'Tabel', icon: 'table' },
  { value: 'grid', label: 'Kartu', icon: 'grid' },
  { value: 'list', label: 'Daftar', icon: 'list' },
] as const
</script>

<template>
  <div class="pj">
    <header class="pj__head">
      <div>
        <p class="a-eyebrow">Katalog portofolio</p>
        <h1 class="pj__title">Projects</h1>
        <p class="pj__lede">Kelola karya, status publikasi, kualitas SEO, dan minat pengunjung pada setiap project.</p>
      </div>
      <div class="pj__actions">
        <button type="button" class="pj-btn pj-btn--ghost" @click="exportJsonBackup">
          <AdminIcon name="download" size="15" />
          Export JSON
        </button>
        <NuxtLink to="/admin/projects/new" class="pj-btn pj-btn--primary">
          <AdminIcon name="plus" size="15" stroke-width="2.25" />
          Project baru
        </NuxtLink>
      </div>
    </header>

    <section class="pj__stats" aria-label="Ringkasan project">
      <AStat label="Total karya" :value="stats.total" :hint="`${stats.gradeA} dengan SEO grade A`" />
      <AStat label="Published" :value="stats.published" :suffix="`/ ${stats.total}`" :hint="stats.draft ? `${stats.draft} draft` : 'Tidak ada draft'" />
      <AStat label="Rata-rata SEO" :value="stats.avgSeo" suffix="/ 100" :hint="stats.avgSeo >= 85 ? 'Metadata prima' : 'Masih bisa ditingkatkan'" />
      <AStat
        label="Klik demo · 30 hari"
        :value="stats.demoClicks30d ?? '–'"
        :hint="stats.repoClicks30d === null ? 'Statistik belum tersedia' : `${stats.repoClicks30d} klik repository`"
      />
    </section>

    <section class="a-card pj__toolbar" aria-label="Pencarian dan filter">
      <div class="pj__toolbar-row">
        <label class="pj__search">
          <AdminIcon name="search" size="16" />
          <span class="sr-only">Cari project</span>
          <input v-model="searchQuery" type="search" placeholder="Cari judul, slug, kategori, teknologi, atau gaya">
        </label>
        <div class="pj__seg" role="group" aria-label="Tampilan">
          <button
            v-for="option in viewOptions"
            :key="option.value"
            type="button"
            :class="{ 'is-active': viewMode === option.value }"
            :aria-pressed="viewMode === option.value"
            @click="viewMode = option.value"
          >
            <AdminIcon :name="option.icon" size="14" />
            <span>{{ option.label }}</span>
          </button>
        </div>
      </div>
      <div class="pj__filters">
        <select v-model="selectedCategory" aria-label="Kategori">
          <option value="all">Semua kategori</option>
          <option v-for="cat in PROJECT_CATEGORIES" :key="cat.value" :value="cat.value">{{ cat.label }}</option>
        </select>
        <select v-model="selectedStatus" aria-label="Status">
          <option value="all">Semua status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <select v-model="selectedSeoGrade" aria-label="Grade SEO">
          <option value="all">Semua grade SEO</option>
          <option value="A">Grade A (≥ 85)</option>
          <option value="B">Grade B (70–84)</option>
          <option value="C">Grade C (50–69)</option>
          <option value="D">Grade D (&lt; 50)</option>
        </select>
        <select v-model="sortBy" aria-label="Urutkan" class="pj__sort">
          <option value="updated_desc">Terbaru diperbarui</option>
          <option value="updated_asc">Terlama diperbarui</option>
          <option value="title_asc">Judul A–Z</option>
          <option value="seo_desc">Skor SEO tertinggi</option>
          <option value="seo_asc">Skor SEO terendah</option>
          <option value="clicks_desc">Klik demo terbanyak</option>
        </select>
      </div>
    </section>

    <div v-if="status === 'pending'" class="a-card pj__state">
      Memuat project…
    </div>

    <div v-else-if="!filteredProjects.length" class="a-card pj__state">
      <p class="pj__state-title">Tidak ada project yang cocok</p>
      <p>Coba kata kunci lain atau longgarkan filter.</p>
      <button v-if="hasFilters" type="button" class="pj-btn pj-btn--ghost" @click="resetFilters">
        <AdminIcon name="refresh" size="14" />
        Reset filter
      </button>
    </div>

    <!-- Table -->
    <div v-else-if="viewMode === 'table'" class="a-card pj__table-wrap">
      <table class="pj__table">
        <thead>
          <tr>
            <th scope="col">Project</th>
            <th scope="col">Kategori</th>
            <th scope="col" class="is-center">SEO</th>
            <th scope="col" class="is-center" title="Total klik (30 hari terakhir)">Klik demo · repo</th>
            <th scope="col">Status</th>
            <th scope="col">Diperbarui</th>
            <th scope="col" class="is-end"><span class="sr-only">Aksi</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="project in filteredProjects" :key="project.id">
            <td>
              <div class="pj__identity">
                <img :src="project.thumbnail_url" alt="" class="pj__thumb" loading="lazy">
                <div class="pj__identity-text">
                  <NuxtLink :to="`/admin/projects/${project.id}/edit`" class="pj__name" :title="project.title">{{ project.title }}</NuxtLink>
                  <p class="pj__meta">
                    <span class="pj__slug">/{{ project.slug }}</span>
                    <button type="button" class="pj__mini" @click="copyPublicLink(project)">Salin</button>
                    <a :href="project.live_url" target="_blank" rel="noopener" class="pj__mini">Demo ↗</a>
                  </p>
                </div>
              </div>
            </td>
            <td>
              <p class="pj__cat">{{ categoryLabel(project.category) }}</p>
              <p class="pj__tags" :title="project.style_tags.join(', ')">{{ project.style_tags.join(', ') || 'Tanpa gaya' }}</p>
            </td>
            <td class="is-center">
              <ABadge :tone="gradeTone(seoOf(project).grade as SeoGrade)" :dot="false">
                {{ seoOf(project).score }} · {{ seoOf(project).grade }}
              </ABadge>
            </td>
            <td class="is-center a-num">
              <template v-if="projectClicks(project)">
                <p class="pj__clicks">{{ projectClicks(project)!.demo_total }} <span>({{ projectClicks(project)!.demo_30d }})</span></p>
                <p class="pj__clicks pj__clicks--sub">repo {{ project.repo_url ? `${projectClicks(project)!.repo_total} (${projectClicks(project)!.repo_30d})` : '—' }}</p>
              </template>
              <span v-else class="pj__muted">–</span>
            </td>
            <td>
              <button type="button" class="pj__status" title="Ubah status" @click="quickToggleStatus(project)">
                <ABadge :tone="project.status === 'published' ? 'success' : 'neutral'">{{ project.status === 'published' ? 'Published' : 'Draft' }}</ABadge>
              </button>
            </td>
            <td class="pj__muted a-num pj__nowrap">{{ shortDate.format(new Date(project.updated_at)) }}</td>
            <td class="is-end">
              <div class="pj__row-actions">
                <NuxtLink :to="`/admin/projects/${project.id}/edit`" class="pj-icon" aria-label="Edit project" title="Edit">
                  <AdminIcon name="edit" size="15" />
                </NuxtLink>
                <button type="button" class="pj-icon pj-icon--danger" aria-label="Hapus project" title="Hapus" @click="promptDelete(project)">
                  <AdminIcon name="trash" size="15" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Cards -->
    <div v-else-if="viewMode === 'grid'" class="pj__grid">
      <article v-for="project in filteredProjects" :key="project.id" class="a-card pj__card">
        <div class="pj__card-media">
          <img :src="project.thumbnail_url" alt="" loading="lazy">
          <ABadge class="pj__card-seo" :tone="gradeTone(seoOf(project).grade as SeoGrade)" :dot="false">SEO {{ seoOf(project).score }}</ABadge>
        </div>
        <div class="pj__card-body">
          <p class="a-eyebrow">{{ categoryLabel(project.category) }}</p>
          <NuxtLink :to="`/admin/projects/${project.id}/edit`" class="pj__name">{{ project.title }}</NuxtLink>
          <p class="pj__meta">
            <span class="pj__slug">/{{ project.slug }}</span>
            <button type="button" class="pj__mini" @click="copyPublicLink(project)">Salin</button>
          </p>
          <ul class="pj__chips">
            <li v-for="tech in project.tech_stack.slice(0, 3)" :key="tech">{{ tech }}</li>
            <li v-if="project.tech_stack.length > 3" class="pj__muted">+{{ project.tech_stack.length - 3 }}</li>
          </ul>
        </div>
        <footer class="pj__card-foot">
          <button type="button" class="pj__status" title="Ubah status" @click="quickToggleStatus(project)">
            <ABadge :tone="project.status === 'published' ? 'success' : 'neutral'">{{ project.status === 'published' ? 'Published' : 'Draft' }}</ABadge>
          </button>
          <span v-if="projectClicks(project)" class="pj__muted a-num">{{ projectClicks(project)!.demo_total }} klik</span>
          <div class="pj__row-actions">
            <NuxtLink :to="`/admin/projects/${project.id}/edit`" class="pj-icon" aria-label="Edit project"><AdminIcon name="edit" size="15" /></NuxtLink>
            <button type="button" class="pj-icon pj-icon--danger" aria-label="Hapus project" @click="promptDelete(project)"><AdminIcon name="trash" size="15" /></button>
          </div>
        </footer>
      </article>
    </div>

    <!-- List -->
    <ul v-else class="a-card pj__list">
      <li v-for="project in filteredProjects" :key="project.id">
        <img :src="project.thumbnail_url" alt="" class="pj__thumb pj__thumb--sm" loading="lazy">
        <div class="pj__identity-text">
          <NuxtLink :to="`/admin/projects/${project.id}/edit`" class="pj__name">{{ project.title }}</NuxtLink>
          <p class="pj__meta"><span class="pj__slug">/{{ project.slug }}</span><span>{{ categoryLabel(project.category) }}</span></p>
        </div>
        <div class="pj__list-end">
          <ABadge :tone="gradeTone(seoOf(project).grade as SeoGrade)" :dot="false">SEO {{ seoOf(project).score }}</ABadge>
          <button type="button" class="pj__status" title="Ubah status" @click="quickToggleStatus(project)">
            <ABadge :tone="project.status === 'published' ? 'success' : 'neutral'">{{ project.status === 'published' ? 'Published' : 'Draft' }}</ABadge>
          </button>
          <div class="pj__row-actions">
            <NuxtLink :to="`/admin/projects/${project.id}/edit`" class="pj-icon" aria-label="Edit project"><AdminIcon name="edit" size="15" /></NuxtLink>
            <button type="button" class="pj-icon pj-icon--danger" aria-label="Hapus project" @click="promptDelete(project)"><AdminIcon name="trash" size="15" /></button>
          </div>
        </div>
      </li>
    </ul>

    <AdminModal
      :show="Boolean(projectToDelete)"
      :title="`Hapus “${projectToDelete?.title}”?`"
      message="Project dan case study-nya akan dihapus permanen dari database. Tindakan ini tidak bisa dibatalkan."
      confirm-label="Hapus permanen"
      cancel-label="Batal"
      :danger="true"
      :busy="isDeleting"
      @confirm="confirmDelete"
      @cancel="projectToDelete = null"
    />
  </div>
</template>

<style scoped>
.pj {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.pj__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem 2rem;
  margin-bottom: 0.25rem;
}

.pj__title {
  margin: 0.35rem 0 0;
  font-size: clamp(1.9rem, 2vw + 1.2rem, 2.6rem);
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1;
  color: var(--a-text);
}

.pj__lede {
  margin: 0.6rem 0 0;
  max-width: 34rem;
  font-size: 0.95rem;
  color: var(--a-text-2);
}

.pj__actions {
  display: flex;
  gap: 0.6rem;
}

.pj-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.6rem 1rem;
  border-radius: 0.75rem;
  border: 1px solid transparent;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 160ms ease, border-color 160ms ease, filter 160ms ease, transform 160ms ease;
}

.pj-btn--primary {
  background: var(--a-accent);
  color: var(--a-on-accent);
}

.pj-btn--primary:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}

.pj-btn--ghost {
  background: var(--a-surface);
  border-color: var(--a-border);
  color: var(--a-text);
}

.pj-btn--ghost:hover {
  border-color: var(--a-border-strong);
  background: var(--a-surface-2);
}

.pj__stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
}

@media (min-width: 1100px) {
  .pj__stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.pj__toolbar {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.85rem;
}

.pj__toolbar-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.pj__search {
  flex: 1 1 18rem;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0 0.85rem;
  border: 1px solid var(--a-border);
  border-radius: 0.75rem;
  background: var(--a-bg);
  color: var(--a-muted);
}

.pj__search:focus-within {
  border-color: var(--a-accent);
  box-shadow: 0 0 0 3px var(--a-accent-soft);
}

.pj__search input {
  flex: 1;
  min-width: 0;
  height: 2.6rem;
  border: 0;
  background: transparent;
  color: var(--a-text);
  font: inherit;
  font-size: 0.9rem;
  outline: none;
}

.pj__search input::placeholder {
  color: var(--a-muted);
}

.pj__seg {
  display: inline-flex;
  padding: 0.2rem;
  border-radius: 0.75rem;
  background: var(--a-bg);
  border: 1px solid var(--a-border);
}

.pj__seg button {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.75rem;
  border: 0;
  border-radius: 0.55rem;
  background: transparent;
  color: var(--a-text-2);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 500;
  cursor: pointer;
}

.pj__seg button.is-active {
  background: var(--a-surface-2);
  color: var(--a-text);
  box-shadow: 0 0 0 1px var(--a-border-strong);
}

.pj__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.pj__filters select {
  height: 2.35rem;
  padding: 0 2rem 0 0.75rem;
  border: 1px solid var(--a-border);
  border-radius: 0.65rem;
  background: var(--a-bg) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%237d7f98' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 0.7rem center;
  color: var(--a-text);
  font: inherit;
  font-size: 0.84rem;
  appearance: none;
  cursor: pointer;
}

.pj__filters select:focus {
  border-color: var(--a-accent);
  outline: none;
}

.pj__sort {
  margin-left: auto;
}

.pj__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 3rem 1rem;
  text-align: center;
  color: var(--a-text-2);
  font-size: 0.9rem;
}

.pj__state p {
  margin: 0;
}

.pj__state-title {
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--a-text);
}

.pj__table-wrap {
  overflow-x: auto;
}

.pj__table {
  width: 100%;
  min-width: 960px;
  border-collapse: collapse;
  font-size: 0.88rem;
}

.pj__table th {
  padding: 0.8rem 1rem;
  border-bottom: 1px solid var(--a-border);
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--a-muted);
  text-align: left;
  white-space: nowrap;
}

.pj__table td {
  padding: 0.85rem 1rem;
  border-bottom: 1px solid var(--a-border);
  vertical-align: middle;
}

.pj__table tbody tr:last-child td {
  border-bottom: 0;
}

.pj__table tbody tr {
  transition: background-color 140ms ease;
}

.pj__table tbody tr:hover {
  background: var(--a-surface-2);
}

.is-center {
  text-align: center !important;
}

.is-end {
  text-align: right !important;
}

.pj__identity {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}

.pj__thumb {
  width: 4.5rem;
  aspect-ratio: 16 / 10;
  border-radius: 0.55rem;
  object-fit: cover;
  background: var(--a-surface-2);
  border: 1px solid var(--a-border);
  flex: none;
}

.pj__thumb--sm {
  width: 3.25rem;
}

.pj__identity-text {
  min-width: 0;
}

.pj__name {
  display: block;
  max-width: 17rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  color: var(--a-text);
  text-decoration: none;
}

.pj__name:hover {
  color: var(--a-accent-text);
}

.pj__meta {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.2rem 0 0;
  font-size: 0.78rem;
  color: var(--a-muted);
}

.pj__slug {
  max-width: 10rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--font-mono);
  font-size: 0.74rem;
}

.pj__mini {
  padding: 0;
  border: 0;
  background: none;
  color: var(--a-accent-text);
  font: inherit;
  text-decoration: none;
  cursor: pointer;
}

.pj__mini:hover {
  text-decoration: underline;
}

.pj__cat {
  margin: 0;
  color: var(--a-text);
}

.pj__tags {
  max-width: 11rem;
  margin: 0.15rem 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.78rem;
  color: var(--a-muted);
}

.pj__clicks {
  margin: 0;
  font-weight: 600;
  color: var(--a-text);
}

.pj__clicks span {
  font-weight: 400;
  color: var(--a-muted);
}

.pj__clicks--sub {
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--a-muted);
}

.pj__muted {
  color: var(--a-muted);
}

.pj__nowrap {
  white-space: nowrap;
}

.pj__status {
  padding: 0;
  border: 0;
  background: none;
  border-radius: 999px;
  cursor: pointer;
  transition: transform 140ms ease;
}

.pj__status:hover {
  transform: translateY(-1px);
}

.pj__row-actions {
  display: inline-flex;
  gap: 0.25rem;
}

.pj-icon {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 0.55rem;
  border: 1px solid transparent;
  background: transparent;
  color: var(--a-text-2);
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.pj-icon:hover {
  background: var(--a-surface-2);
  border-color: var(--a-border);
  color: var(--a-text);
}

.pj-icon--danger:hover {
  background: var(--a-rose-soft);
  border-color: transparent;
  color: var(--a-rose-text);
}

.pj__grid {
  display: grid;
  gap: 0.9rem;
}

@media (min-width: 640px) {
  .pj__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1100px) {
  .pj__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.pj__card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pj__card-media {
  position: relative;
  aspect-ratio: 16 / 10;
  background: var(--a-surface-2);
}

.pj__card-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pj__card-seo {
  position: absolute;
  top: 0.65rem;
  right: 0.65rem;
  backdrop-filter: blur(8px);
}

.pj__card-body {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 1rem 1.1rem 0.5rem;
}

.pj__card-body .pj__name {
  max-width: none;
  font-size: 1.02rem;
}

.pj__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0.4rem 0 0;
  padding: 0;
  list-style: none;
}

.pj__chips li {
  padding: 0.15rem 0.5rem;
  border-radius: 0.4rem;
  background: var(--a-surface-2);
  font-size: 0.74rem;
  color: var(--a-text-2);
}

.pj__card-foot {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: auto;
  padding: 0.75rem 1.1rem;
  border-top: 1px solid var(--a-border);
  font-size: 0.8rem;
}

.pj__card-foot .pj__row-actions {
  margin-left: auto;
}

.pj__list {
  margin: 0;
  padding: 0.25rem 0;
  list-style: none;
}

.pj__list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem;
  padding: 0.7rem 1rem;
  border-top: 1px solid var(--a-border);
}

.pj__list li:first-child {
  border-top: 0;
}

.pj__list .pj__identity-text {
  flex: 1;
}

.pj__list-end {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
</style>

<script setup lang="ts">
import AdminIcon from '~/components/admin/AdminIcon.vue'
import type { Database, Project } from '~/types/database.types'

const { theme } = useAdminTheme()
const isOpen = ref(false)
const query = ref('')
const selectedIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)

const client = useSupabaseClient<Database>()

// Not awaited: the palette must mount (and expose open()) before the list arrives.
const { data: projects } = useLazyAsyncData('command-palette-projects', async () => {
  try {
    const { data } = await client
      .from('projects')
      .select('id, title, slug, category, status')
      .order('updated_at', { ascending: false })
      .limit(20)
    return (data as Project[]) ?? []
  }
  catch {
    return []
  }
})

interface CommandAction {
  id: string
  title: string
  subtitle?: string
  iconName: string
  category: 'Workspace' | 'Project' | 'Tautan'
  action: () => unknown | Promise<unknown>
}

const staticActions: CommandAction[] = [
  {
    id: 'nav-dashboard',
    title: 'Ringkasan',
    subtitle: 'Grafik klik, kesehatan SEO, dan komposisi karya',
    iconName: 'dashboard',
    category: 'Workspace',
    action: () => navigateTo('/admin'),
  },
  {
    id: 'nav-projects',
    title: 'Manajemen Projects',
    subtitle: 'Katalog dan manajemen portofolio',
    iconName: 'projects',
    category: 'Workspace',
    action: () => navigateTo('/admin/projects'),
  },
  {
    id: 'nav-new-project',
    title: 'Tambah Project Baru',
    subtitle: 'Buka form editor untuk karya baru',
    iconName: 'plus',
    category: 'Workspace',
    action: () => navigateTo('/admin/projects/new'),
  },
  {
    id: 'nav-seo',
    title: 'SEO Health Center',
    subtitle: 'Audit SEO & skor kualitas metadata',
    iconName: 'seo',
    category: 'Workspace',
    action: () => navigateTo('/admin/seo'),
  },
  {
    id: 'nav-media',
    title: 'Media Library',
    subtitle: 'Pengelola file dan bucket storage',
    iconName: 'media',
    category: 'Workspace',
    action: () => navigateTo('/admin/media'),
  },
  {
    id: 'nav-settings',
    title: 'Pengaturan Platform',
    subtitle: 'Identitas, SEO global, dan diagnostik',
    iconName: 'settings',
    category: 'Workspace',
    action: () => navigateTo('/admin/settings'),
  },
  {
    id: 'act-view-site',
    title: 'Buka Website Publik',
    subtitle: 'Lihat beranda live di tab baru',
    iconName: 'globe',
    category: 'Tautan',
    action: () => window.open('/', '_blank'),
  },
  {
    id: 'act-view-sitemap',
    title: 'Buka sitemap.xml',
    subtitle: 'Daftar URL indeks mesin pencari',
    iconName: 'sitemap',
    category: 'Tautan',
    action: () => window.open('/sitemap.xml', '_blank'),
  },
]

const filteredResults = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list: CommandAction[] = []

  // Static commands filter
  staticActions.forEach((item) => {
    if (!q || item.title.toLowerCase().includes(q) || item.subtitle?.toLowerCase().includes(q)) {
      list.push(item)
    }
  })

  // Projects filter
  if (projects.value?.length) {
    projects.value.forEach((p) => {
      if (!q || p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)) {
        list.push({
          id: `project-${p.id}`,
          title: p.title,
          subtitle: `/project/${p.slug} · [${p.category}] · ${p.status.toUpperCase()}`,
          iconName: 'projects',
          category: 'Project',
          action: () => navigateTo(`/admin/projects/${p.id}/edit`),
        })
      }
    })
  }

  return list
})

function openPalette() {
  isOpen.value = true
  query.value = ''
  selectedIndex.value = 0
  nextTick(() => {
    inputRef.value?.focus()
  })
}

function closePalette() {
  isOpen.value = false
  query.value = ''
}

async function executeAction(item: CommandAction) {
  closePalette()
  await item.action()
}

function onKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (isOpen.value) closePalette()
    else openPalette()
    return
  }

  if (!isOpen.value) return

  if (e.key === 'Escape') {
    closePalette()
  }
  else if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (filteredResults.value.length > 0) {
      selectedIndex.value = (selectedIndex.value + 1) % filteredResults.value.length
    }
  }
  else if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (filteredResults.value.length > 0) {
      selectedIndex.value = (selectedIndex.value - 1 + filteredResults.value.length) % filteredResults.value.length
    }
  }
  else if (e.key === 'Enter') {
    e.preventDefault()
    const target = filteredResults.value[selectedIndex.value]
    if (target) {
      executeAction(target)
    }
  }
}

watch(query, () => {
  selectedIndex.value = 0
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})

defineExpose({
  open: openPalette,
  close: closePalette,
})
</script>

<template>
  <Teleport to="body">
    <Transition name="cp">
      <div
        v-if="isOpen"
        class="a-scope cp"
        :data-theme="theme"
        role="dialog"
        aria-modal="true"
        aria-label="Cari atau jalankan perintah"
        @click.self="closePalette"
      >
        <div class="cp__panel">
          <div class="cp__search">
            <AdminIcon name="search" size="17" />
            <input
              ref="inputRef"
              v-model="query"
              type="text"
              aria-label="Cari halaman, project, atau aksi"
              placeholder="Cari halaman, project, atau aksi…"
            >
            <button type="button" class="cp__kbd" @click="closePalette">Esc</button>
          </div>

          <div class="cp__results" role="listbox" aria-label="Hasil">
            <p v-if="!filteredResults.length" class="cp__empty">Tidak ada hasil untuk “{{ query }}”</p>

            <button
              v-for="(item, idx) in filteredResults"
              :key="item.id"
              type="button"
              role="option"
              :aria-selected="idx === selectedIndex"
              :class="['cp__item', { 'is-active': idx === selectedIndex }]"
              @mouseenter="selectedIndex = idx"
              @click="executeAction(item)"
            >
              <span class="cp__icon"><AdminIcon :name="item.iconName" size="14" /></span>
              <span class="cp__text">
                <span class="cp__title">{{ item.title }}</span>
                <span v-if="item.subtitle" class="cp__sub">{{ item.subtitle }}</span>
              </span>
              <span class="cp__cat">{{ item.category }}</span>
            </button>
          </div>

          <div class="cp__foot">
            <span><kbd class="cp__kbd">↑↓</kbd> pilih</span>
            <span><kbd class="cp__kbd">↵</kbd> buka</span>
            <span><kbd class="cp__kbd">Esc</kbd> tutup</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.cp {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 0.75rem;
  background: rgb(5 7 15 / 0.6);
  backdrop-filter: blur(6px);
}

@media (min-width: 768px) {
  .cp {
    padding-top: 6rem;
  }
}

.cp__panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 40rem;
  max-height: min(70vh, 34rem);
  overflow: hidden;
  border: 1px solid var(--a-border-strong);
  border-radius: 1rem;
  background: var(--a-surface);
  box-shadow: 0 30px 80px -20px rgb(0 0 0 / 0.55);
}

.cp__search {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  border-bottom: 1px solid var(--a-border);
  color: var(--a-muted);
}

.cp__search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--a-text);
  font: inherit;
  font-size: 1rem;
  outline: none;
}

.cp__search input::placeholder {
  color: var(--a-muted);
}

.cp__kbd {
  padding: 0.1rem 0.4rem;
  border: 1px solid var(--a-border);
  border-radius: 0.35rem;
  background: var(--a-surface-2);
  color: var(--a-text-2);
  font: inherit;
  font-size: 0.7rem;
  cursor: pointer;
}

.cp__results {
  flex: 1;
  overflow-y: auto;
  padding: 0.4rem;
}

.cp__empty {
  margin: 0;
  padding: 2.5rem 1rem;
  text-align: center;
  font-size: 0.88rem;
  color: var(--a-muted);
}

.cp__item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.55rem 0.65rem;
  border: 0;
  border-radius: 0.65rem;
  background: transparent;
  color: var(--a-text-2);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.cp__item.is-active {
  background: var(--a-accent-soft);
  color: var(--a-text);
}

.cp__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 1.9rem;
  height: 1.9rem;
  border-radius: 0.55rem;
  background: var(--a-surface-2);
  color: var(--a-muted);
}

.cp__item.is-active .cp__icon {
  background: var(--a-accent);
  color: var(--a-on-accent);
}

.cp__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.cp__title,
.cp__sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cp__title {
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--a-text);
}

.cp__sub {
  font-size: 0.75rem;
  color: var(--a-muted);
}

.cp__cat {
  flex: none;
  font-size: 0.72rem;
  color: var(--a-muted);
}

.cp__foot {
  display: flex;
  gap: 1rem;
  padding: 0.6rem 1rem;
  border-top: 1px solid var(--a-border);
  font-size: 0.75rem;
  color: var(--a-muted);
}

.cp-enter-active,
.cp-leave-active {
  transition: opacity 150ms ease;
}

.cp-enter-active .cp__panel,
.cp-leave-active .cp__panel {
  transition: transform 150ms ease;
}

.cp-enter-from,
.cp-leave-to {
  opacity: 0;
}

.cp-enter-from .cp__panel,
.cp-leave-to .cp__panel {
  transform: translateY(-6px) scale(0.985);
}
</style>

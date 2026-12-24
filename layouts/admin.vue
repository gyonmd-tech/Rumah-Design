<script setup lang="ts">
import AdminCommandPalette from '~/components/admin/AdminCommandPalette.vue'
import AdminIcon from '~/components/admin/AdminIcon.vue'
import AdminToast from '~/components/admin/AdminToast.vue'
import '~/assets/css/admin.css'

const client = useSupabaseClient()
const user = useSupabaseUser()
const route = useRoute()
const { theme, toggleTheme } = useAdminTheme()
const mobileMenuOpen = ref(false)
const commandPaletteRef = ref<{ open: () => void } | null>(null)

const nav = [
  { to: '/admin', label: 'Ringkasan', icon: 'dashboard', exact: true },
  { to: '/admin/projects', label: 'Projects', icon: 'projects' },
  { to: '/admin/seo', label: 'SEO', icon: 'seo' },
  { to: '/admin/media', label: 'Media', icon: 'media' },
  { to: '/admin/settings', label: 'Pengaturan', icon: 'settings' },
] as const

function isActive(item: (typeof nav)[number]) {
  return 'exact' in item && item.exact ? route.path === item.to || route.path === `${item.to}/` : route.path.startsWith(item.to)
}

const currentTitle = computed(() => {
  if (route.path.startsWith('/admin/projects/new')) return 'Project baru'
  if (route.path.includes('/edit')) return 'Edit project'
  return nav.find(isActive)?.label ?? 'Ringkasan'
})

const userInitial = computed(() => user.value?.email?.charAt(0).toUpperCase() || 'A')

watch(() => route.path, () => {
  mobileMenuOpen.value = false
})

async function logout() {
  await client.auth.signOut()
  await navigateTo('/admin/login')
}

function openCommandPalette() {
  commandPaletteRef.value?.open()
}
</script>

<template>
  <div class="admin-root" :data-theme="theme">
    <!-- Sidebar (desktop) -->
    <aside class="a-side" aria-label="Navigasi studio">
      <NuxtLink to="/admin" class="a-brand">
        <span class="a-brand__mark" aria-hidden="true">HD</span>
        <span>Hygione <span class="a-serif a-brand__studio">studio</span></span>
      </NuxtLink>

      <button type="button" class="a-search" @click="openCommandPalette">
        <AdminIcon name="search" size="14" />
        <span>Cari atau perintah</span>
        <kbd>⌘K</kbd>
      </button>

      <nav class="a-nav">
        <NuxtLink
          v-for="item in nav"
          :key="item.to"
          :to="item.to"
          :class="['a-nav__item', { 'is-active': isActive(item) }]"
          :aria-current="isActive(item) ? 'page' : undefined"
        >
          <AdminIcon :name="item.icon" size="17" />
          <span>{{ item.label }}</span>
        </NuxtLink>
      </nav>

      <div class="a-side__group">
        <p class="a-eyebrow a-side__heading">Situs publik</p>
        <a href="/" target="_blank" rel="noopener" class="a-nav__item a-nav__item--quiet">
          <AdminIcon name="globe" size="16" />
          <span>Lihat website</span>
          <AdminIcon name="external" size="12" class="a-nav__ext" />
        </a>
        <a href="/sitemap.xml" target="_blank" rel="noopener" class="a-nav__item a-nav__item--quiet">
          <AdminIcon name="sitemap" size="16" />
          <span>Sitemap</span>
          <AdminIcon name="external" size="12" class="a-nav__ext" />
        </a>
      </div>

      <div class="a-side__foot">
        <button type="button" class="a-theme" :aria-label="theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'" @click="toggleTheme">
          <AdminIcon :name="theme === 'dark' ? 'sun' : 'moon'" size="16" />
          <span>{{ theme === 'dark' ? 'Mode terang' : 'Mode gelap' }}</span>
        </button>
        <div class="a-user">
          <span class="a-user__avatar" aria-hidden="true">{{ userInitial }}</span>
          <span class="a-user__email" :title="user?.email">{{ user?.email || 'Admin' }}</span>
          <button type="button" class="a-icon-btn" aria-label="Keluar" title="Keluar" @click="logout">
            <AdminIcon name="logout" size="16" />
          </button>
        </div>
      </div>
    </aside>

    <!-- Top bar (mobile) -->
    <header class="a-mobilebar">
      <NuxtLink to="/admin" class="a-brand">
        <span class="a-brand__mark" aria-hidden="true">HD</span>
        <span>Hygione <span class="a-serif a-brand__studio">studio</span></span>
      </NuxtLink>
      <div class="a-mobilebar__actions">
        <button type="button" class="a-icon-btn" aria-label="Cari" @click="openCommandPalette">
          <AdminIcon name="search" size="16" />
        </button>
        <button type="button" class="a-icon-btn" :aria-label="theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'" @click="toggleTheme">
          <AdminIcon :name="theme === 'dark' ? 'sun' : 'moon'" size="16" />
        </button>
        <button type="button" class="a-icon-btn" :aria-expanded="mobileMenuOpen" aria-controls="a-drawer" :aria-label="mobileMenuOpen ? 'Tutup menu' : 'Buka menu'" @click="mobileMenuOpen = !mobileMenuOpen">
          <AdminIcon :name="mobileMenuOpen ? 'close' : 'list'" size="16" />
        </button>
      </div>
      <Transition name="a-drawer">
        <nav v-show="mobileMenuOpen" id="a-drawer" class="a-drawer" aria-label="Navigasi studio">
          <NuxtLink
            v-for="item in nav"
            :key="item.to"
            :to="item.to"
            :class="['a-nav__item', { 'is-active': isActive(item) }]"
            :aria-current="isActive(item) ? 'page' : undefined"
          >
            <AdminIcon :name="item.icon" size="17" />
            <span>{{ item.label }}</span>
          </NuxtLink>
          <div class="a-drawer__foot">
            <a href="/" target="_blank" rel="noopener" class="a-nav__item a-nav__item--quiet">
              <AdminIcon name="globe" size="16" />
              <span>Lihat website</span>
            </a>
            <button type="button" class="a-nav__item a-nav__item--quiet" @click="logout">
              <AdminIcon name="logout" size="16" />
              <span>Keluar</span>
            </button>
          </div>
        </nav>
      </Transition>
    </header>

    <div class="a-main">
      <header class="a-topbar">
        <nav class="a-crumbs" aria-label="Breadcrumb">
          <NuxtLink to="/admin">Studio</NuxtLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{{ currentTitle }}</span>
        </nav>
        <button type="button" class="a-search a-search--top" @click="openCommandPalette">
          <AdminIcon name="search" size="14" />
          <span>Pencarian cepat</span>
          <kbd>⌘K</kbd>
        </button>
      </header>

      <main class="a-content">
        <slot />
      </main>
    </div>

    <AdminCommandPalette ref="commandPaletteRef" />
    <AdminToast />
  </div>
</template>

<style scoped>
.a-side {
  display: none;
}

@media (min-width: 1024px) {
  .a-side {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 40;
    width: 15.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    padding: 1.25rem 0.9rem;
    border-right: 1px solid var(--a-border);
    background: var(--a-bg);
  }
}

.a-brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.25rem 0.5rem;
  font-size: 1.02rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--a-text);
  text-decoration: none;
}

.a-brand__mark {
  display: grid;
  place-items: center;
  width: 1.9rem;
  height: 1.9rem;
  border-radius: 0.6rem;
  background: var(--a-accent);
  color: var(--a-on-accent);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.a-brand__studio {
  font-size: 1.15rem;
  font-style: italic;
  color: var(--a-accent-text);
}

.a-search {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  width: 100%;
  padding: 0.55rem 0.7rem;
  border: 1px solid var(--a-border);
  border-radius: 0.75rem;
  background: var(--a-surface);
  color: var(--a-muted);
  font-size: 0.82rem;
  cursor: pointer;
  transition: border-color 160ms ease, color 160ms ease;
}

.a-search:hover {
  border-color: var(--a-border-strong);
  color: var(--a-text-2);
}

.a-search kbd {
  margin-left: auto;
  padding: 0.05rem 0.4rem;
  border-radius: 0.35rem;
  background: var(--a-surface-2);
  font-family: inherit;
  font-size: 0.7rem;
  color: var(--a-text-2);
}

.a-search--top {
  width: auto;
  min-width: 15rem;
}

.a-nav {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.a-nav__item {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  width: 100%;
  padding: 0.55rem 0.7rem;
  border: 0;
  border-radius: 0.7rem;
  background: transparent;
  color: var(--a-text-2);
  font: inherit;
  font-size: 0.9rem;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 160ms ease, color 160ms ease;
}

.a-nav__item:hover {
  background: var(--a-surface);
  color: var(--a-text);
}

.a-nav__item.is-active {
  background: var(--a-accent-soft);
  color: var(--a-text);
}

.a-nav__item.is-active :deep(svg) {
  color: var(--a-accent-text);
}

.a-nav__item--quiet {
  font-size: 0.85rem;
}

.a-nav__ext {
  margin-left: auto;
  opacity: 0.6;
}

.a-side__group {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.a-side__heading {
  margin: 0 0 0.3rem;
  padding: 0 0.7rem;
}

.a-side__foot {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin-top: auto;
}

.a-theme {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.7rem;
  border: 1px solid var(--a-border);
  border-radius: 0.75rem;
  background: transparent;
  color: var(--a-text-2);
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
}

.a-theme:hover {
  border-color: var(--a-border-strong);
  color: var(--a-text);
}

.a-user {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.55rem 0.55rem 0.6rem;
  border-radius: 0.85rem;
  background: var(--a-surface);
  border: 1px solid var(--a-border);
}

.a-user__avatar {
  display: grid;
  place-items: center;
  width: 1.85rem;
  height: 1.85rem;
  border-radius: 999px;
  background: var(--a-accent-soft);
  color: var(--a-accent-text);
  font-size: 0.78rem;
  font-weight: 600;
  flex: none;
}

.a-user__email {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.8rem;
  color: var(--a-text-2);
}

.a-icon-btn {
  display: grid;
  place-items: center;
  width: 2.1rem;
  height: 2.1rem;
  border: 1px solid transparent;
  border-radius: 0.6rem;
  background: transparent;
  color: var(--a-text-2);
  cursor: pointer;
}

.a-icon-btn:hover {
  border-color: var(--a-border);
  background: var(--a-surface-2);
  color: var(--a-text);
}

.a-mobilebar {
  position: sticky;
  top: 0;
  z-index: 40;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  padding: 0.7rem 1rem;
  border-bottom: 1px solid var(--a-border);
  background: color-mix(in srgb, var(--a-bg) 88%, transparent);
  backdrop-filter: blur(12px);
}

@media (min-width: 1024px) {
  .a-mobilebar {
    display: none;
  }
}

.a-mobilebar__actions {
  display: flex;
  gap: 0.25rem;
}

.a-drawer {
  flex-basis: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding-top: 0.75rem;
}

.a-drawer__foot {
  margin-top: 0.5rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--a-border);
}

.a-drawer-enter-active,
.a-drawer-leave-active {
  transition: opacity 160ms ease, transform 160ms ease;
}

.a-drawer-enter-from,
.a-drawer-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.a-main {
  min-width: 0;
}

@media (min-width: 1024px) {
  .a-main {
    padding-left: 15.5rem;
  }
}

.a-topbar {
  display: none;
}

@media (min-width: 1024px) {
  .a-topbar {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.85rem 2.5rem;
    border-bottom: 1px solid var(--a-border);
    background: color-mix(in srgb, var(--a-bg) 85%, transparent);
    backdrop-filter: blur(12px);
  }
}

.a-crumbs {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  color: var(--a-muted);
}

.a-crumbs a {
  color: inherit;
  text-decoration: none;
}

.a-crumbs a:hover {
  color: var(--a-text);
}

.a-crumbs [aria-current] {
  color: var(--a-text);
  font-weight: 500;
}

.a-content {
  width: 100%;
  max-width: 82rem;
  margin: 0 auto;
  padding: 1.5rem 1rem 3rem;
}

@media (min-width: 640px) {
  .a-content {
    padding: 2rem 1.5rem 4rem;
  }
}

@media (min-width: 1024px) {
  .a-content {
    padding: 2.25rem 2.5rem 4rem;
  }
}
</style>

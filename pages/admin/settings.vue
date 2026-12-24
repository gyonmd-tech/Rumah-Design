<script setup lang="ts">
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings } from '~/utils/site-settings'
import AdminIcon from '~/components/admin/AdminIcon.vue'
import ABadge from '~/components/admin/ui/ABadge.vue'
import type { Database } from '~/types/database.types'
import { isValidHttpsUrl } from '~/utils/project'

definePageMeta({ middleware: 'admin', layout: 'admin' })
useSeoMeta({ title: 'Pengaturan — Studio Hygione Darriyan', robots: 'noindex, nofollow' })

const client = useSupabaseClient<Database>()
const user = useSupabaseUser()
const { success, error: toastError, info } = useToast()

const activeTab = ref<'general' | 'seo' | 'socials' | 'system'>('general')
const busy = ref(false)
const testingConnection = ref(false)
const dbStatus = ref<'online' | 'error' | 'idle'>('idle')
const dbLatency = ref<number | null>(null)

const generalForm = reactive({ ...DEFAULT_SITE_SETTINGS.general })

const seoForm = reactive({ ...DEFAULT_SITE_SETTINGS.seo })

const socialsForm = reactive({ ...DEFAULT_SITE_SETTINGS.socials })

const { data: settingsData, refresh } = await useAsyncData('admin-site-settings', async () => {
  try {
    const { data, error } = await client.from('site_settings').select('*')
    if (error) return []
    return data ?? []
  }
  catch {
    return []
  }
})

watch(
  settingsData,
  (loaded) => {
    if (!loaded?.length) return
    const settings = mergeSiteSettings(loaded)
    Object.assign(generalForm, settings.general)
    Object.assign(seoForm, settings.seo)
    Object.assign(socialsForm, settings.socials)
  },
  { immediate: true },
)

function validateSettings(tab: 'general' | 'seo' | 'socials') {
  const errors: string[] = []

  if (tab === 'general') {
    if (!generalForm.site_name.trim() || generalForm.site_name.length > 80) {
      errors.push('Nama situs wajib diisi dan maksimal 80 karakter.')
    }
    if (generalForm.tagline.length > 160) errors.push('Tagline maksimal 160 karakter.')
    if (generalForm.bio.length > 1000) errors.push('Bio maksimal 1.000 karakter.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(generalForm.contact_email.trim())) {
      errors.push('Email kontak tidak valid.')
    }
  }

  if (tab === 'seo') {
    if (!seoForm.default_title.trim() || seoForm.default_title.length > 100) {
      errors.push('Default SEO title wajib diisi dan maksimal 100 karakter.')
    }
    if (!seoForm.default_description.trim() || seoForm.default_description.length > 200) {
      errors.push('Default meta description wajib diisi dan maksimal 200 karakter.')
    }
    if (seoForm.default_og_image && !isValidHttpsUrl(seoForm.default_og_image)) {
      errors.push('Default OG image harus berupa URL HTTPS yang valid.')
    }
  }

  if (tab === 'socials') {
    for (const [platform, url] of Object.entries(socialsForm)) {
      if (url && !isValidHttpsUrl(url)) {
        errors.push(`URL ${platform} harus berupa HTTPS yang valid.`)
      }
    }
  }

  if (errors.length) throw new Error(errors.join(' '))
}

async function saveSettings(tab: 'general' | 'seo' | 'socials') {
  busy.value = true
  try {
    validateSettings(tab)
    let payload = {}
    if (tab === 'general') payload = { ...generalForm }
    else if (tab === 'seo') payload = { ...seoForm }
    else if (tab === 'socials') payload = { ...socialsForm }

    const { error } = await client
      .from('site_settings')
      .upsert({ key: tab, value: payload, updated_at: new Date().toISOString() })

    if (error) throw error
    const labels = { general: 'Identitas', seo: 'SEO global', socials: 'Tautan sosial' }
    success(`${labels[tab]} berhasil disimpan.`)
    await refresh()
  }
  catch (err) {
    toastError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.')
  }
  finally {
    busy.value = false
  }
}

async function testDatabaseConnection() {
  testingConnection.value = true
  dbStatus.value = 'idle'
  const start = performance.now()
  try {
    const { error } = await client.from('projects').select('id').limit(1)
    const end = performance.now()
    if (error) throw error
    dbStatus.value = 'online'
    dbLatency.value = Math.round(end - start)
    info(`Supabase terhubung (${dbLatency.value} ms)`)
  }
  catch {
    dbStatus.value = 'error'
    dbLatency.value = null
    toastError('Gagal terhubung ke database Supabase.')
  }
  finally {
    testingConnection.value = false
  }
}

const tabs = [
  { id: 'general', label: 'Identitas', icon: 'projects' },
  { id: 'seo', label: 'SEO global', icon: 'seo' },
  { id: 'socials', label: 'Tautan sosial', icon: 'globe' },
  { id: 'system', label: 'Sistem', icon: 'database' },
] as const

const socialFields = [
  { key: 'github', label: 'GitHub' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'dribbble', label: 'Dribbble' },
  { key: 'twitter', label: 'X / Twitter' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'medium', label: 'Medium' },
] as const satisfies readonly { key: keyof typeof socialsForm, label: string }[]

const shortUserId = computed(() => {
  const id = user.value?.id
  return id ? `${id.slice(0, 8)}…${id.slice(-6)}` : '—'
})
</script>

<template>
  <div class="a-page a-page--narrow">
    <header class="a-page-head">
      <div>
        <p class="a-eyebrow">Konfigurasi</p>
        <h1 class="a-title"><em>Pengaturan</em> situs</h1>
        <p class="a-lede">Identitas yang tampil di situs publik, metadata SEO bawaan, tautan sosial, dan status sistem.</p>
      </div>
    </header>

    <div class="a-card st__card">
      <div class="a-tabs st__tabs" role="tablist" aria-label="Bagian pengaturan">
        <button
          v-for="tab in tabs"
          :id="`st-tab-${tab.id}`"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          :aria-controls="`st-panel-${tab.id}`"
          @click="activeTab = tab.id"
        >
          <AdminIcon :name="tab.icon" size="15" />
          <span>{{ tab.label }}</span>
        </button>
      </div>

      <!-- Identitas -->
      <form v-show="activeTab === 'general'" id="st-panel-general" role="tabpanel" aria-labelledby="st-tab-general" class="a-section" @submit.prevent="saveSettings('general')">
        <div class="a-grid">
          <div class="a-field">
            <div class="a-field__top">
              <label for="s-site-name" class="a-label">Nama situs</label>
              <span class="a-count" :class="{ 'is-over': generalForm.site_name.length > 80 }">{{ generalForm.site_name.length }}/80</span>
            </div>
            <input id="s-site-name" v-model="generalForm.site_name" type="text" class="a-input a-input--lg" placeholder="Hygione Darriyan">
          </div>
          <div class="a-field">
            <div class="a-field__top">
              <label for="s-tagline" class="a-label">Tagline</label>
              <span class="a-count" :class="{ 'is-over': generalForm.tagline.length > 160 }">{{ generalForm.tagline.length }}/160</span>
            </div>
            <input id="s-tagline" v-model="generalForm.tagline" type="text" class="a-input" placeholder="UI/UX designer & frontend developer">
          </div>
          <div class="a-field">
            <div class="a-field__top">
              <label for="s-bio" class="a-label">Bio singkat</label>
              <span class="a-count" :class="{ 'is-over': generalForm.bio.length > 1000 }">{{ generalForm.bio.length }}/1000</span>
            </div>
            <textarea id="s-bio" v-model="generalForm.bio" rows="4" class="a-input" placeholder="Ceritakan singkat siapa Anda dan apa yang Anda kerjakan." />
          </div>
          <div class="a-field">
            <label for="s-email" class="a-label">Email kontak publik</label>
            <input id="s-email" v-model="generalForm.contact_email" type="email" class="a-input" placeholder="nama@domain.com" aria-describedby="s-email-hint">
            <p id="s-email-hint" class="a-hint">Dipakai tombol Hubungi dan formulir brief di situs publik.</p>
          </div>
        </div>
        <div class="st__foot">
          <button type="submit" class="a-btn a-btn--primary" :disabled="busy">
            <AdminIcon :name="busy ? 'refresh' : 'check'" size="15" :class="busy ? 'a-spin' : ''" />
            <span>{{ busy ? 'Menyimpan…' : 'Simpan identitas' }}</span>
          </button>
        </div>
      </form>

      <!-- SEO global -->
      <form v-show="activeTab === 'seo'" id="st-panel-seo" role="tabpanel" aria-labelledby="st-tab-seo" class="a-section" @submit.prevent="saveSettings('seo')">
        <div class="a-grid">
          <div class="a-field">
            <div class="a-field__top">
              <label for="s-def-title" class="a-label">Judul SEO bawaan</label>
              <span class="a-count" :class="{ 'is-over': seoForm.default_title.length > 60 }">{{ seoForm.default_title.length }}/60</span>
            </div>
            <input id="s-def-title" v-model="seoForm.default_title" type="text" class="a-input">
          </div>
          <div class="a-field">
            <div class="a-field__top">
              <label for="s-def-desc" class="a-label">Deskripsi SEO bawaan</label>
              <span class="a-count" :class="{ 'is-over': seoForm.default_description.length > 160 }">{{ seoForm.default_description.length }}/160</span>
            </div>
            <textarea id="s-def-desc" v-model="seoForm.default_description" rows="3" class="a-input" />
          </div>
          <div class="a-field">
            <label for="s-og-image" class="a-label">Gambar Open Graph bawaan</label>
            <input id="s-og-image" v-model="seoForm.default_og_image" type="url" class="a-input a-input--mono" placeholder="https://…/og.png" aria-describedby="s-og-hint">
            <p id="s-og-hint" class="a-hint">1200 × 630 piksel, HTTPS. Dipakai saat halaman tidak punya gambar sendiri.</p>
          </div>
          <div class="a-panel st__toggle">
            <div>
              <p id="s-indexing-label" class="a-label">Izinkan mesin pencari mengindeks situs</p>
              <p class="a-hint">Matikan hanya untuk sementara, misalnya saat situs sedang dirombak.</p>
            </div>
            <button
              type="button"
              role="switch"
              class="a-switch"
              :aria-checked="seoForm.indexing"
              aria-labelledby="s-indexing-label"
              @click="seoForm.indexing = !seoForm.indexing"
            />
          </div>
          <div v-if="!seoForm.indexing" class="a-alert a-alert--warning">
            <AdminIcon name="alert" size="16" />
            <p>Setelah disimpan, halaman publik akan meminta mesin pencari untuk tidak mengindeksnya.</p>
          </div>
        </div>
        <div class="st__foot">
          <button type="submit" class="a-btn a-btn--primary" :disabled="busy">
            <AdminIcon :name="busy ? 'refresh' : 'check'" size="15" :class="busy ? 'a-spin' : ''" />
            <span>{{ busy ? 'Menyimpan…' : 'Simpan SEO global' }}</span>
          </button>
        </div>
      </form>

      <!-- Tautan sosial -->
      <form v-show="activeTab === 'socials'" id="st-panel-socials" role="tabpanel" aria-labelledby="st-tab-socials" class="a-section" @submit.prevent="saveSettings('socials')">
        <p class="a-hint st__intro">Kosongkan yang tidak dipakai. Semua tautan harus HTTPS.</p>
        <div class="a-grid a-grid--2">
          <div v-for="field in socialFields" :key="field.key" class="a-field">
            <label :for="`s-${field.key}`" class="a-label">{{ field.label }}</label>
            <input
              :id="`s-${field.key}`"
              v-model="socialsForm[field.key]"
              type="url"
              class="a-input a-input--mono"
              :placeholder="`https://${field.key}.com/username`"
            >
          </div>
        </div>
        <div class="st__foot">
          <button type="submit" class="a-btn a-btn--primary" :disabled="busy">
            <AdminIcon :name="busy ? 'refresh' : 'check'" size="15" :class="busy ? 'a-spin' : ''" />
            <span>{{ busy ? 'Menyimpan…' : 'Simpan tautan' }}</span>
          </button>
        </div>
      </form>

      <!-- Sistem -->
      <div v-show="activeTab === 'system'" id="st-panel-system" role="tabpanel" aria-labelledby="st-tab-system" class="a-section">
        <h2 class="a-section__title">Sesi admin</h2>
        <dl class="st__kv">
          <div class="a-kv">
            <dt>Email</dt>
            <dd>{{ user?.email || '—' }}</dd>
          </div>
          <div class="a-kv">
            <dt>User ID</dt>
            <dd class="a-mono" :title="user?.id">{{ shortUserId }}</dd>
          </div>
          <div class="a-kv">
            <dt>Metode masuk</dt>
            <dd>{{ user?.app_metadata?.provider || 'email' }}</dd>
          </div>
          <div class="a-kv">
            <dt>Email terverifikasi</dt>
            <dd>
              <ABadge :tone="user?.email_confirmed_at ? 'success' : 'warning'">{{ user?.email_confirmed_at ? 'Ya' : 'Belum' }}</ABadge>
            </dd>
          </div>
        </dl>

        <hr class="a-divider">

        <h2 class="a-section__title">Koneksi database</h2>
        <div class="a-panel st__db">
          <span :class="['st__db-icon', `is-${dbStatus}`]"><AdminIcon name="database" size="17" /></span>
          <div class="st__db-text">
            <p class="a-label">Supabase Postgres</p>
            <p class="a-hint" role="status">
              <template v-if="dbStatus === 'online'">Terhubung · {{ dbLatency }} ms</template>
              <template v-else-if="dbStatus === 'error'">Gagal terhubung — periksa SUPABASE_URL dan SUPABASE_KEY.</template>
              <template v-else>Belum diuji di sesi ini.</template>
            </p>
          </div>
          <button type="button" class="a-btn a-btn--ghost a-btn--sm" :disabled="testingConnection" @click="testDatabaseConnection">
            <AdminIcon name="refresh" size="14" :class="testingConnection ? 'a-spin' : ''" />
            <span>{{ testingConnection ? 'Mengukur…' : 'Uji koneksi' }}</span>
          </button>
        </div>

        <dl class="st__kv st__kv--3">
          <div class="a-kv">
            <dt>Framework</dt>
            <dd>Nuxt 3 · SSR</dd>
          </div>
          <div class="a-kv">
            <dt>Data & auth</dt>
            <dd>Supabase</dd>
          </div>
          <div class="a-kv">
            <dt>Hosting</dt>
            <dd>Vercel</dd>
          </div>
        </dl>
      </div>
    </div>
  </div>
</template>

<style scoped>
.st__card {
  overflow: hidden;
}

.st__tabs {
  padding: 0 0.75rem;
}

.st__intro {
  margin-bottom: 1.1rem;
}

.st__foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 1.5rem;
  padding-top: 1.1rem;
  border-top: 1px solid var(--a-border);
}

.st__toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.st__toggle p {
  margin: 0;
}

.st__toggle .a-hint {
  margin-top: 0.2rem;
}

.st__kv {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.1rem 1.5rem;
  margin: 1rem 0 0;
}

@media (min-width: 768px) {
  .st__kv {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .st__kv--3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.st__db {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem;
  margin-top: 1rem;
}

.st__db-text {
  flex: 1 1 14rem;
}

.st__db-text p {
  margin: 0;
}

.st__db-text .a-hint {
  margin-top: 0.15rem;
}

.st__db-icon {
  display: grid;
  place-items: center;
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 0.7rem;
  background: var(--a-bg);
  color: var(--a-muted);
}

.st__db-icon.is-online {
  background: var(--a-cyan-soft);
  color: var(--a-cyan-text);
}

.st__db-icon.is-error {
  background: var(--a-rose-soft);
  color: var(--a-rose-text);
}
</style>

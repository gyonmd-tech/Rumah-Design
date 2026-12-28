<script setup lang="ts">
import AdminIcon from '~/components/admin/AdminIcon.vue'
import type { Database } from '~/types/database.types'
import '~/assets/css/admin.css'

definePageMeta({ layout: false })
useSeoMeta({ title: 'Masuk — Studio Hygione Darriyan', robots: 'noindex, nofollow' })

const route = useRoute()
const client = useSupabaseClient<Database>()
const { theme, toggleTheme } = useAdminTheme()
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const busy = ref(false)
const errorMessage = ref(route.query.error === 'forbidden' ? 'Akun ini belum terdaftar sebagai admin studio.' : '')
const isForbidden = ref(route.query.error === 'forbidden')

async function login() {
  busy.value = true
  errorMessage.value = ''
  isForbidden.value = false

  const { error } = await client.auth.signInWithPassword({
    email: email.value.trim(),
    password: password.value,
  })

  if (error) {
    errorMessage.value = 'Email atau kata sandi tidak cocok.'
    busy.value = false
    return
  }

  const { data: isAdmin, error: adminError } = await client.rpc('is_admin')
  if (adminError || !isAdmin) {
    await client.auth.signOut()
    errorMessage.value = 'Login berhasil, tetapi akun ini belum punya akses admin.'
    isForbidden.value = true
    busy.value = false
    return
  }

  const next = typeof route.query.next === 'string' && route.query.next.startsWith('/admin/')
    ? route.query.next
    : '/admin'
  await navigateTo(next)
}
</script>

<template>
  <main class="admin-root lg-root" :data-theme="theme">
    <section class="lg-visual" aria-hidden="true">
      <div class="lg-visual__glow" />
      <div class="lg-brand">
        <span class="lg-brand__mark">HD</span>
        <span>Hygione <span class="a-serif lg-brand__studio">studio</span></span>
      </div>

      <div class="lg-copy">
        <p class="a-eyebrow lg-copy__eyebrow">Ruang kerja portofolio</p>
        <p class="lg-copy__title">
          Kurasi karya,<br>
          <em class="a-serif">tulis ceritanya,</em><br>
          terbitkan.
        </p>
        <ul class="lg-copy__list">
          <li><AdminIcon name="projects" size="15" /> Kelola project dan case study</li>
          <li><AdminIcon name="seo" size="15" /> Periksa kesehatan SEO tiap halaman</li>
          <li><AdminIcon name="trend" size="15" /> Pantau klik ke live demo</li>
        </ul>
      </div>

      <p class="lg-visual__foot">hygionedarriyan.vercel.app</p>
    </section>

    <section class="lg-form-wrap">
      <div class="lg-top">
        <NuxtLink to="/" class="a-btn a-btn--quiet a-btn--sm">
          <AdminIcon name="arrow-left" size="14" />
          <span>Kembali ke website</span>
        </NuxtLink>
        <button
          type="button"
          class="a-btn a-btn--quiet a-btn--sm"
          :aria-label="theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'"
          @click="toggleTheme"
        >
          <AdminIcon :name="theme === 'dark' ? 'sun' : 'moon'" size="15" />
        </button>
      </div>

      <div class="lg-form">
        <div class="lg-brand lg-brand--mobile">
          <span class="lg-brand__mark">HD</span>
          <span>Hygione <span class="a-serif lg-brand__studio">studio</span></span>
        </div>

        <div>
          <h1 class="a-title">Masuk ke <em>studio</em></h1>
          <p class="a-lede">Gunakan akun admin Supabase Auth Anda.</p>
        </div>

        <div v-if="errorMessage" role="alert" class="a-alert a-alert--danger">
          <AdminIcon name="alert" size="16" />
          <div class="lg-alert-body">
            <p>{{ errorMessage }}</p>
            <div v-if="isForbidden" class="lg-help">
              <p><strong>Cara mendaftarkan admin</strong></p>
              <ol>
                <li>Supabase Dashboard → Authentication → Users, salin <strong>User UID</strong>.</li>
                <li>Table Editor → <code>public.admin_users</code> → Insert row.</li>
                <li>Isi <code>user_id</code> dengan UID tersebut, simpan, lalu masuk lagi.</li>
              </ol>
            </div>
          </div>
        </div>

        <form class="lg-fields" @submit.prevent="login">
          <div class="a-field">
            <label for="l-email" class="a-label">Email</label>
            <input
              id="l-email"
              v-model="email"
              type="email"
              autocomplete="email"
              class="a-input"
              placeholder="nama@domain.com"
              required
            >
          </div>

          <div class="a-field">
            <label for="l-password" class="a-label">Kata sandi</label>
            <div class="a-affix">
              <input
                id="l-password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                class="a-input lg-password"
                required
              >
              <button
                type="button"
                class="a-btn a-btn--quiet a-btn--sm a-affix__post"
                :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                <AdminIcon :name="showPassword ? 'eye-off' : 'eye'" size="16" />
              </button>
            </div>
          </div>

          <button type="submit" class="a-btn a-btn--primary a-btn--block lg-submit" :disabled="busy">
            <AdminIcon :name="busy ? 'refresh' : 'arrow-right'" size="16" :class="busy ? 'a-spin' : ''" />
            <span>{{ busy ? 'Memverifikasi…' : 'Masuk' }}</span>
          </button>
        </form>
      </div>
    </section>
  </main>
</template>

<style scoped>
.lg-root {
  display: grid;
  min-height: 100vh;
}

@media (min-width: 1024px) {
  .lg-root {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  }
}

.lg-visual {
  display: none;
}

@media (min-width: 1024px) {
  .lg-visual {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
    padding: 2.5rem 3rem;
    border-right: 1px solid var(--a-border);
    background: var(--a-surface);
  }
}

.lg-visual__glow {
  position: absolute;
  inset: -20% -10% auto auto;
  width: 36rem;
  height: 36rem;
  border-radius: 999px;
  background: radial-gradient(circle, var(--a-accent-soft), transparent 65%);
  pointer-events: none;
}

.lg-brand {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--a-text);
}

.lg-brand__mark {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 0.6rem;
  background: var(--a-accent);
  color: var(--a-on-accent);
  font-size: 0.74rem;
  font-weight: 700;
}

.lg-brand__studio {
  font-size: 1.2rem;
  font-style: italic;
  color: var(--a-accent-text);
}

.lg-brand--mobile {
  margin-bottom: 0.5rem;
}

@media (min-width: 1024px) {
  .lg-brand--mobile {
    display: none;
  }
}

.lg-copy {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  max-width: 30rem;
}

.lg-copy__eyebrow {
  margin: 0;
}

.lg-copy__title {
  margin: 0;
  font-size: clamp(2.6rem, 3.2vw + 1rem, 4rem);
  font-weight: 600;
  letter-spacing: -0.04em;
  line-height: 0.98;
  color: var(--a-text);
}

.lg-copy__title em {
  font-weight: 400;
  letter-spacing: -0.02em;
  color: var(--a-accent-text);
}

.lg-copy__list {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.92rem;
  color: var(--a-text-2);
}

.lg-copy__list li {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.lg-copy__list :deep(svg) {
  color: var(--a-cyan-text);
}

.lg-visual__foot {
  position: relative;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--a-muted);
}

.lg-form-wrap {
  display: flex;
  flex-direction: column;
  padding: 1.25rem;
}

@media (min-width: 640px) {
  .lg-form-wrap {
    padding: 1.75rem 2.5rem;
  }
}

.lg-top {
  display: flex;
  justify-content: space-between;
}

.lg-form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  width: 100%;
  max-width: 24rem;
  margin: auto;
  padding: 2.5rem 0;
}

.lg-alert-body {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.lg-help ol {
  margin: 0.35rem 0 0;
  padding-left: 1.1rem;
  list-style: decimal;
}

.lg-help li + li {
  margin-top: 0.2rem;
}

.lg-help code {
  padding: 0.05rem 0.3rem;
  border-radius: 0.3rem;
  background: color-mix(in srgb, currentColor 12%, transparent);
  font-family: var(--font-mono);
  font-size: 0.85em;
}

.lg-fields {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.lg-password {
  padding-right: 3rem;
}

.lg-submit {
  min-height: 2.85rem;
  margin-top: 0.4rem;
}
</style>

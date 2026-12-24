<script setup lang="ts">
const publicSiteUrl = useRuntimeConfig().public.siteUrl
import AdminIcon from '~/components/admin/AdminIcon.vue'
import type { Project, ProjectCategory, ProjectStatus } from '~/types/database.types'
import type { ProjectFormPayload } from '~/types/project-form'
import { renderSafeMarkdown } from '~/utils/markdown'
import {
  isValidHttpsUrl,
  PROJECT_CATEGORIES,
  PROJECT_LIMITS,
  parseTags,
  slugify,
  STYLE_TAG_SUGGESTIONS,
  TECH_STACK_SUGGESTIONS,
  validateTags,
} from '~/utils/project'
import { analyzeSeoQuality } from '~/utils/seo'
import { gradeTone, type SeoGrade } from '~/utils/admin-stats'
import ABadge from '~/components/admin/ui/ABadge.vue'

interface FormProps {
  project?: Project
  busy?: boolean
}

const props = withDefaults(defineProps<FormProps>(), {
  busy: false,
})

const emit = defineEmits<{ submit: [payload: ProjectFormPayload] }>()

type FormTab = 'general' | 'media' | 'content' | 'seo'
const FORM_TABS: { id: FormTab, label: string, icon: string }[] = [
  { id: 'general', label: 'Informasi', icon: 'projects' },
  { id: 'media', label: 'Media', icon: 'media' },
  { id: 'content', label: 'Case study', icon: 'edit' },
  { id: 'seo', label: 'SEO', icon: 'seo' },
]
// Deep links such as the SEO center's "?tab=seo" open the matching tab.
const requestedTab = useRoute().query.tab
const activeTab = ref<FormTab>(FORM_TABS.some(tab => tab.id === requestedTab) ? requestedTab as FormTab : 'general')
const serpDevice = ref<'desktop' | 'mobile'>('desktop')
const markdownView = ref<'write' | 'preview' | 'split'>('write')

const form = reactive({
  title: props.project?.title ?? '',
  slug: props.project?.slug ?? '',
  description: props.project?.description ?? '',
  liveUrl: props.project?.live_url ?? '',
  repoUrl: props.project?.repo_url ?? '',
  category: (props.project?.category ?? 'web-app') as ProjectCategory,
  styleTags: props.project?.style_tags.join(', ') ?? '',
  techStack: props.project?.tech_stack.join(', ') ?? '',
  status: (props.project?.status ?? 'draft') as ProjectStatus,
  previewMediaUrl: props.project?.preview_media_url ?? '',
  seoTitle: props.project?.seo_title ?? '',
  seoDescription: props.project?.seo_description ?? '',
  focusKeyword: props.project?.focus_keyword ?? '',
})

const isSlugLocked = ref(Boolean(props.project))
const thumbnailFile = ref<File | null>(null)
const thumbnailPreview = ref(props.project?.thumbnail_url ?? '')
const isDragOver = ref(false)
const errors = ref<string[]>([])

// Real-time SEO Analysis
const seoTone = computed(() => gradeTone(seoAnalysis.value.grade as SeoGrade))

const seoAnalysis = computed(() => {
  return analyzeSeoQuality({
    title: form.title,
    slug: form.slug,
    description: form.description,
    seoTitle: form.seoTitle,
    seoDescription: form.seoDescription,
    focusKeyword: form.focusKeyword,
    liveUrl: form.liveUrl,
    thumbnailUrl: thumbnailPreview.value,
  })
})

// Markdown preview render
const EMPTY_PREVIEW = '<p class="is-placeholder">Belum ada konten case study untuk dipratinjau.</p>'
const renderedMarkdown = ref(EMPTY_PREVIEW)
let markdownRenderVersion = 0

watch(
  () => form.description,
  async (markdown) => {
    const version = ++markdownRenderVersion
    try {
      const html = await renderSafeMarkdown(markdown)
      if (version === markdownRenderVersion) {
        renderedMarkdown.value = html || EMPTY_PREVIEW
      }
    }
    catch {
      if (version === markdownRenderVersion) {
        renderedMarkdown.value = '<p class="is-placeholder">Gagal merender markdown.</p>'
      }
    }
  },
  { immediate: true },
)

function onTitleInput() {
  if (!isSlugLocked.value) {
    form.slug = slugify(form.title)
  }
}

function onSlugInput() {
  isSlugLocked.value = true
  form.slug = slugify(form.slug)
}

function unlockSlug() {
  isSlugLocked.value = false
  form.slug = slugify(form.title)
}

// Tag helpers
function addTechTag(tag: string) {
  const current = parseTags(form.techStack)
  if (!current.includes(tag)) {
    form.techStack = [...current, tag].join(', ')
  }
}

function removeTechTag(tag: string) {
  const current = parseTags(form.techStack)
  form.techStack = current.filter(t => t !== tag).join(', ')
}

function addStyleTag(tag: string) {
  const current = parseTags(form.styleTags)
  if (!current.includes(tag)) {
    form.styleTags = [...current, tag].join(', ')
  }
}

function removeStyleTag(tag: string) {
  const current = parseTags(form.styleTags)
  form.styleTags = current.filter(t => t !== tag).join(', ')
}

// Markdown formatting tools
function insertMarkdown(syntax: string, placeholder = 'teks') {
  const textarea = document.getElementById('project-markdown-editor') as HTMLTextAreaElement | null
  if (!textarea) return

  const start = textarea.selectionStart
  const end = textarea.selectionEnd
  const selected = form.description.substring(start, end) || placeholder
  const before = form.description.substring(0, start)
  const after = form.description.substring(end)

  let replacement = ''
  if (syntax === 'bold') replacement = `**${selected}**`
  else if (syntax === 'italic') replacement = `*${selected}*`
  else if (syntax === 'h2') replacement = `\n## ${selected}\n`
  else if (syntax === 'h3') replacement = `\n### ${selected}\n`
  else if (syntax === 'quote') replacement = `\n> ${selected}\n`
  else if (syntax === 'code') replacement = `\`${selected}\``
  else if (syntax === 'codeblock') replacement = `\n\`\`\`javascript\n${selected}\n\`\`\`\n`
  else if (syntax === 'link') replacement = `[${selected}](https://)`
  else if (syntax === 'image') replacement = `![${selected}](https://)`
  else if (syntax === 'list') replacement = `\n- ${selected}\n- item berikutnya`
  else if (syntax === 'hr') replacement = `\n---\n`

  form.description = before + replacement + after
}

// Image handling
function onFileSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) {
    thumbnailFile.value = file
    thumbnailPreview.value = URL.createObjectURL(file)
  }
}

function onDrop(e: DragEvent) {
  isDragOver.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file && file.type.startsWith('image/')) {
    thumbnailFile.value = file
    thumbnailPreview.value = URL.createObjectURL(file)
  }
}

function removeThumbnail() {
  thumbnailFile.value = null
  thumbnailPreview.value = ''
}

function validateAndSubmit() {
  errors.value = []

  const title = form.title.trim()
  const slug = form.slug.trim()
  const liveUrl = form.liveUrl.trim()
  const repoUrl = form.repoUrl.trim()
  const techStack = parseTags(form.techStack)
  const styleTags = parseTags(form.styleTags)

  if (!title) errors.value.push('Judul project wajib diisi.')
  if (!slug) errors.value.push('Slug URL wajib diisi.')
  if (!liveUrl) {
    errors.value.push('Live URL wajib diisi.')
  }
  else if (!isValidHttpsUrl(liveUrl)) {
    errors.value.push('Live URL harus dimulai dengan https://')
  }

  if (repoUrl && !isValidHttpsUrl(repoUrl)) {
    errors.value.push('Repo URL harus dimulai dengan https://')
  }

  if (!thumbnailFile.value && !thumbnailPreview.value) {
    errors.value.push('Thumbnail project wajib diunggah.')
  }

  errors.value.push(
    ...validateTags(techStack, 'Tech stack'),
    ...validateTags(styleTags, 'Style tags'),
  )

  if (errors.value.length > 0) {
    if (errors.value.some(e => e.includes('Thumbnail'))) activeTab.value = 'media'
    else activeTab.value = 'general'
    return
  }

  emit('submit', {
    title,
    slug,
    description: form.description.trim(),
    liveUrl,
    repoUrl,
    category: form.category,
    styleTags,
    techStack,
    status: form.status,
    thumbnailFile: thumbnailFile.value,
    previewMediaUrl: form.previewMediaUrl.trim() || undefined,
    seoTitle: form.seoTitle.trim() || undefined,
    seoDescription: form.seoDescription.trim() || undefined,
    focusKeyword: form.focusKeyword.trim() || undefined,
  })
}
</script>

<template>
  <form class="pf" novalidate @submit.prevent="validateAndSubmit">
    <div v-if="errors.length" role="alert" class="a-alert a-alert--danger">
      <AdminIcon name="alert" size="16" />
      <div>
        <p><strong>Periksa lagi isian berikut</strong></p>
        <ul class="pf__errors">
          <li v-for="err in errors" :key="err">{{ err }}</li>
        </ul>
      </div>
    </div>

    <div class="a-card pf__card">
      <div class="a-tabs pf__tabs" role="tablist" aria-label="Bagian editor project">
        <button
          v-for="tab in FORM_TABS"
          :id="`pf-tab-${tab.id}`"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          :aria-controls="`pf-panel-${tab.id}`"
          @click="activeTab = tab.id"
        >
          <AdminIcon :name="tab.icon" size="15" />
          <span>{{ tab.label }}</span>
          <span v-if="tab.id === 'media' && thumbnailPreview" class="pf__dot" aria-label="thumbnail sudah ada" />
          <ABadge v-if="tab.id === 'seo'" :tone="seoTone" :dot="false">{{ seoAnalysis.score }}</ABadge>
        </button>
      </div>

      <!-- Informasi -->
      <div v-show="activeTab === 'general'" id="pf-panel-general" role="tabpanel" aria-labelledby="pf-tab-general" class="a-section">
        <div class="a-grid a-grid--2">
          <div class="a-field a-span-2">
            <div class="a-field__top">
              <label for="p-title" class="a-label">Judul project<span class="a-req">*</span></label>
              <span class="a-count">{{ form.title.length }}/120</span>
            </div>
            <input
              id="p-title"
              v-model="form.title"
              type="text"
              maxlength="120"
              class="a-input a-input--lg"
              placeholder="Contoh: Pundi — dashboard keuangan modern"
              required
              @input="onTitleInput"
            >
          </div>

          <div class="a-field a-span-2">
            <div class="a-field__top">
              <label for="p-slug" class="a-label">Slug URL<span class="a-req">*</span></label>
              <button v-if="isSlugLocked" type="button" class="a-link" @click="unlockSlug">
                <AdminIcon name="refresh" size="12" />
                <span>Samakan dengan judul</span>
              </button>
            </div>
            <div class="a-affix">
              <span class="a-affix__pre">/project/</span>
              <input
                id="p-slug"
                v-model="form.slug"
                type="text"
                class="a-input a-input--mono pf__slug"
                placeholder="nama-project"
                required
                @input="onSlugInput"
              >
            </div>
          </div>

          <div class="a-field">
            <label for="p-category" class="a-label">Kategori<span class="a-req">*</span></label>
            <select id="p-category" v-model="form.category" class="a-input">
              <option v-for="cat in PROJECT_CATEGORIES" :key="cat.value" :value="cat.value">
                {{ cat.label }}
              </option>
            </select>
          </div>

          <div class="a-field">
            <span id="p-status-label" class="a-label">Status</span>
            <div class="a-seg pf__status" role="radiogroup" aria-labelledby="p-status-label">
              <button
                type="button"
                role="radio"
                :aria-checked="form.status === 'published'"
                :class="{ 'is-active': form.status === 'published' }"
                @click="form.status = 'published'"
              >
                <span class="pf__status-dot pf__status-dot--live" />
                Published
              </button>
              <button
                type="button"
                role="radio"
                :aria-checked="form.status === 'draft'"
                :class="{ 'is-active': form.status === 'draft' }"
                @click="form.status = 'draft'"
              >
                <span class="pf__status-dot" />
                Draft
              </button>
            </div>
          </div>

          <div class="a-field">
            <div class="a-field__top">
              <label for="p-live-url" class="a-label">Live demo URL<span class="a-req">*</span></label>
              <a v-if="isValidHttpsUrl(form.liveUrl)" :href="form.liveUrl" target="_blank" rel="noopener" class="a-link">
                <span>Buka</span>
                <AdminIcon name="external" size="11" />
              </a>
            </div>
            <input
              id="p-live-url"
              v-model="form.liveUrl"
              type="url"
              class="a-input a-input--mono"
              placeholder="https://project.vercel.app"
              required
            >
          </div>

          <div class="a-field">
            <div class="a-field__top">
              <label for="p-repo-url" class="a-label">Repository</label>
              <span class="a-count">Opsional</span>
            </div>
            <input
              id="p-repo-url"
              v-model="form.repoUrl"
              type="url"
              class="a-input a-input--mono"
              placeholder="https://github.com/username/repo"
            >
          </div>

          <div class="a-field a-span-2">
            <div class="a-field__top">
              <label for="p-tech-stack" class="a-label">Tech stack</label>
              <span class="a-count" :class="{ 'is-over': parseTags(form.techStack).length > PROJECT_LIMITS.tags }">{{ parseTags(form.techStack).length }}/{{ PROJECT_LIMITS.tags }}</span>
            </div>
            <input
              id="p-tech-stack"
              v-model="form.techStack"
              type="text"
              class="a-input"
              placeholder="Nuxt, Vue, Tailwind CSS, Supabase"
              aria-describedby="p-tech-hint"
            >
            <p id="p-tech-hint" class="a-hint">Pisahkan dengan koma, atau pilih dari saran.</p>
            <div class="a-chips">
              <button
                v-for="tag in TECH_STACK_SUGGESTIONS"
                :key="tag"
                type="button"
                class="a-chip"
                :aria-pressed="parseTags(form.techStack).includes(tag)"
                @click="parseTags(form.techStack).includes(tag) ? removeTechTag(tag) : addTechTag(tag)"
              >
                <AdminIcon :name="parseTags(form.techStack).includes(tag) ? 'check' : 'plus'" size="11" />
                {{ tag }}
              </button>
            </div>
          </div>

          <div class="a-field a-span-2">
            <div class="a-field__top">
              <label for="p-style-tags" class="a-label">Style tags</label>
              <span class="a-count" :class="{ 'is-over': parseTags(form.styleTags).length > PROJECT_LIMITS.tags }">{{ parseTags(form.styleTags).length }}/{{ PROJECT_LIMITS.tags }}</span>
            </div>
            <input
              id="p-style-tags"
              v-model="form.styleTags"
              type="text"
              class="a-input"
              placeholder="Minimal, Dark, Editorial"
              aria-describedby="p-style-hint"
            >
            <p id="p-style-hint" class="a-hint">Gaya visual untuk filter di halaman Karya.</p>
            <div class="a-chips">
              <button
                v-for="tag in STYLE_TAG_SUGGESTIONS"
                :key="tag"
                type="button"
                class="a-chip"
                :aria-pressed="parseTags(form.styleTags).includes(tag)"
                @click="parseTags(form.styleTags).includes(tag) ? removeStyleTag(tag) : addStyleTag(tag)"
              >
                <AdminIcon :name="parseTags(form.styleTags).includes(tag) ? 'check' : 'plus'" size="11" />
                {{ tag }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Media -->
      <div v-show="activeTab === 'media'" id="pf-panel-media" role="tabpanel" aria-labelledby="pf-tab-media" class="a-section">
        <div class="a-field">
          <div class="a-field__top">
            <span class="a-label">Thumbnail<span class="a-req">*</span></span>
            <span class="a-count">16:10 · WebP, PNG, JPG · maks. 10 MB</span>
          </div>

          <div
            :class="['a-drop', { 'is-over': isDragOver }]"
            @dragover.prevent="isDragOver = true"
            @dragleave.prevent="isDragOver = false"
            @drop.prevent="onDrop"
          >
            <template v-if="thumbnailPreview">
              <img :src="thumbnailPreview" alt="Pratinjau thumbnail" class="pf__thumb">
              <div class="a-row">
                <label class="a-btn a-btn--ghost a-btn--sm">
                  <input type="file" accept="image/*" class="pf__file" @change="onFileSelect">
                  <AdminIcon name="refresh" size="13" />
                  <span>Ganti gambar</span>
                </label>
                <button type="button" class="a-btn a-btn--danger-soft a-btn--sm" @click="removeThumbnail">
                  <AdminIcon name="trash" size="13" />
                  <span>Hapus</span>
                </button>
              </div>
            </template>
            <template v-else>
              <span class="a-empty__icon"><AdminIcon name="upload" size="20" /></span>
              <div>
                <p class="pf__drop-title">Tarik gambar ke sini</p>
                <p class="a-hint">atau pilih dari perangkat Anda</p>
              </div>
              <label class="a-btn a-btn--primary a-btn--sm">
                <input type="file" accept="image/*" class="pf__file" @change="onFileSelect">
                <AdminIcon name="image" size="14" />
                <span>Pilih gambar</span>
              </label>
            </template>
          </div>
        </div>

        <hr class="a-divider">

        <div class="a-field">
          <div class="a-field__top">
            <label for="p-preview-media" class="a-label">Preview media saat hover</label>
            <span class="a-count">Opsional</span>
          </div>
          <input
            id="p-preview-media"
            v-model="form.previewMediaUrl"
            type="url"
            class="a-input a-input--mono"
            placeholder="https://…/preview.mp4"
            aria-describedby="p-preview-hint"
          >
          <p id="p-preview-hint" class="a-hint">Video MP4/WebM atau GIF singkat yang diputar saat kartu project di-hover.</p>
        </div>
      </div>

      <!-- Case study -->
      <div v-show="activeTab === 'content'" id="pf-panel-content" role="tabpanel" aria-labelledby="pf-tab-content" class="a-section">
        <div class="pf__editor-head">
          <div v-show="markdownView !== 'preview'" class="pf__toolbar" role="toolbar" aria-label="Format markdown">
            <button type="button" title="Tebal" aria-label="Tebal" @click="insertMarkdown('bold')"><AdminIcon name="bold" size="14" /></button>
            <button type="button" title="Miring" aria-label="Miring" @click="insertMarkdown('italic')"><AdminIcon name="italic" size="14" /></button>
            <span class="pf__sep" aria-hidden="true" />
            <button type="button" title="Heading 2" @click="insertMarkdown('h2')">H2</button>
            <button type="button" title="Heading 3" @click="insertMarkdown('h3')">H3</button>
            <span class="pf__sep" aria-hidden="true" />
            <button type="button" title="Kutipan" aria-label="Kutipan" @click="insertMarkdown('quote')"><AdminIcon name="quote" size="14" /></button>
            <button type="button" title="Kode" aria-label="Kode" @click="insertMarkdown('code')"><AdminIcon name="code" size="14" /></button>
            <button type="button" title="Tautan" aria-label="Tautan" @click="insertMarkdown('link')"><AdminIcon name="link" size="14" /></button>
            <button type="button" title="Gambar" aria-label="Gambar" @click="insertMarkdown('image')"><AdminIcon name="image" size="14" /></button>
            <button type="button" title="Daftar" aria-label="Daftar" @click="insertMarkdown('list')"><AdminIcon name="list" size="14" /></button>
          </div>
          <div class="a-seg pf__view">
            <button type="button" :aria-pressed="markdownView === 'write'" @click="markdownView = 'write'">Tulis</button>
            <button type="button" :aria-pressed="markdownView === 'preview'" @click="markdownView = 'preview'">Pratinjau</button>
            <button type="button" class="pf__view-split" :aria-pressed="markdownView === 'split'" @click="markdownView = 'split'">Berdampingan</button>
          </div>
        </div>

        <div :class="['pf__editor', { 'is-split': markdownView === 'split' }]">
          <label v-show="markdownView !== 'preview'" class="pf__editor-pane">
            <span class="sr-only">Isi case study (markdown)</span>
            <textarea
              id="project-markdown-editor"
              v-model="form.description"
              rows="18"
              class="a-input a-input--mono pf__textarea"
              placeholder="## Latar belakang&#10;Masalah apa yang diselesaikan dan untuk siapa…&#10;&#10;## Proses&#10;Riset, wireframe, keputusan desain…&#10;&#10;## Hasil&#10;Apa yang berubah setelah project live…"
            />
          </label>
          <div v-show="markdownView !== 'write'" class="pf__preview">
            <div class="a-prose" v-html="renderedMarkdown" />
          </div>
        </div>

        <div class="pf__meta">
          <span>{{ seoAnalysis.wordCount }} kata · ±{{ seoAnalysis.readingTimeMinutes }} menit baca</span>
          <span>Markdown disanitasi sebelum dirender</span>
        </div>
      </div>

      <!-- SEO -->
      <div v-show="activeTab === 'seo'" id="pf-panel-seo" role="tabpanel" aria-labelledby="pf-tab-seo" class="a-section">
        <div class="pf__seo">
          <div class="a-grid">
            <div class="a-field">
              <label for="p-keyword" class="a-label">Topik utama</label>
              <input
                id="p-keyword"
                v-model="form.focusKeyword"
                type="text"
                class="a-input"
                placeholder="Contoh: dashboard keuangan case study"
                aria-describedby="p-keyword-hint"
              >
              <p id="p-keyword-hint" class="a-hint">Panduan menulis saja — skor ini tidak mengukur ranking atau status indeks Google.</p>
            </div>

            <div class="a-field">
              <div class="a-field__top">
                <label for="p-seo-title" class="a-label">Judul SEO</label>
                <span class="a-count" :class="{ 'is-over': form.seoTitle.length > 60 }">{{ form.seoTitle.length }}/60</span>
              </div>
              <input
                id="p-seo-title"
                v-model="form.seoTitle"
                type="text"
                maxlength="100"
                class="a-input"
                :placeholder="form.title ? `${form.title} — Hygione Darriyan` : 'Judul di tab browser dan hasil pencarian'"
              >
            </div>

            <div class="a-field">
              <div class="a-field__top">
                <label for="p-seo-desc" class="a-label">Deskripsi SEO</label>
                <span class="a-count" :class="{ 'is-over': form.seoDescription.length > 160 }">{{ form.seoDescription.length }}/160</span>
              </div>
              <textarea
                id="p-seo-desc"
                v-model="form.seoDescription"
                rows="3"
                maxlength="200"
                class="a-input"
                placeholder="Ringkasan 120–160 karakter yang mengundang klik dari hasil pencarian."
              />
            </div>

            <div class="a-panel pf__topics">
              <p class="a-label">Bahan cerita yang membantu</p>
              <p class="a-hint">Masalah pengguna, peran Anda, proses desain, keputusan teknis, dan hasil yang benar-benar terukur. Pilih hanya yang memang dikerjakan — tidak perlu mengulang kata kunci.</p>
            </div>
          </div>

          <div class="pf__seo-side">
            <div class="pf__serp-head">
              <span class="a-label">Pratinjau Google</span>
              <div class="a-seg">
                <button type="button" :aria-pressed="serpDevice === 'desktop'" @click="serpDevice = 'desktop'">Desktop</button>
                <button type="button" :aria-pressed="serpDevice === 'mobile'" @click="serpDevice = 'mobile'">Mobile</button>
              </div>
            </div>
            <div :class="['pf__serp', { 'is-mobile': serpDevice === 'mobile' }]">
              <p class="pf__serp-url"><span class="pf__serp-fav">HD</span>{{ publicSiteUrl }} › project › {{ form.slug || 'slug-project' }}</p>
              <p class="pf__serp-title">{{ seoAnalysis.serpTitle }}</p>
              <p class="pf__serp-desc">{{ seoAnalysis.serpDescription }}</p>
            </div>

            <div class="pf__score">
              <span class="a-label">Skor konten</span>
              <ABadge :tone="seoTone">{{ seoAnalysis.score }}/100 · Grade {{ seoAnalysis.grade }}</ABadge>
            </div>
            <ul class="pf__checks">
              <li v-for="check in seoAnalysis.auditItems" :key="check.id" :class="`is-${check.status}`">
                <AdminIcon :name="check.status === 'pass' ? 'check-circle' : 'alert'" size="15" />
                <div>
                  <p class="pf__check-label">{{ check.label }}</p>
                  <p class="pf__check-msg">{{ check.message }}</p>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <div class="pf__bar">
      <NuxtLink to="/admin/projects" class="a-btn a-btn--quiet">
        <AdminIcon name="arrow-left" size="14" />
        <span>Batal</span>
      </NuxtLink>
      <span class="pf__bar-status">
        <ABadge :tone="form.status === 'published' ? 'success' : 'neutral'">
          {{ form.status === 'published' ? 'Akan dipublikasikan' : 'Disimpan sebagai draft' }}
        </ABadge>
      </span>
      <button type="submit" class="a-btn a-btn--primary" :disabled="busy">
        <AdminIcon :name="busy ? 'refresh' : 'check'" size="15" :class="busy ? 'a-spin' : ''" />
        <span>{{ busy ? 'Menyimpan…' : (project ? 'Simpan perubahan' : 'Simpan project') }}</span>
      </button>
    </div>
  </form>
</template>

<style scoped>
.pf {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.pf__errors {
  margin: 0.3rem 0 0;
  padding-left: 1.1rem;
  list-style: disc;
}

.pf__card {
  overflow: hidden;
}

.pf__tabs {
  padding: 0 0.75rem;
}

.pf__dot {
  width: 0.4rem;
  height: 0.4rem;
  border-radius: 999px;
  background: var(--a-cyan);
}

.pf__slug {
  padding-left: 5.4rem;
}

.pf__status {
  display: flex;
}

.pf__status button {
  flex: 1;
  justify-content: center;
  min-height: 2.15rem;
}

.pf__status-dot {
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 999px;
  background: var(--a-muted);
}

.pf__status-dot--live {
  background: var(--a-cyan);
}

.pf__file {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.pf__thumb {
  width: 100%;
  max-width: 28rem;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  border-radius: 0.75rem;
  border: 1px solid var(--a-border);
  background: var(--a-surface-2);
}

.pf__drop-title {
  margin: 0;
  font-weight: 600;
  color: var(--a-text);
}

.pf__editor-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.85rem;
}

.pf__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.1rem;
  padding: 0.2rem;
  border: 1px solid var(--a-border);
  border-radius: 0.7rem;
  background: var(--a-bg);
}

.pf__toolbar button {
  display: grid;
  place-items: center;
  min-width: 2rem;
  height: 2rem;
  padding: 0 0.4rem;
  border: 0;
  border-radius: 0.5rem;
  background: transparent;
  color: var(--a-text-2);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.pf__toolbar button:hover {
  background: var(--a-surface-2);
  color: var(--a-text);
}

.pf__sep {
  width: 1px;
  height: 1.1rem;
  margin: 0 0.25rem;
  background: var(--a-border-strong);
}

.pf__view {
  margin-left: auto;
}

.pf__view-split {
  display: none !important;
}

@media (min-width: 1024px) {
  .pf__view-split {
    display: inline-flex !important;
  }
}

.pf__editor {
  display: grid;
  gap: 1rem;
}

@media (min-width: 1024px) {
  .pf__editor.is-split {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.pf__editor-pane {
  display: block;
}

.pf__textarea {
  min-height: 26rem;
  line-height: 1.65;
}

.pf__preview {
  min-height: 26rem;
  max-height: 40rem;
  overflow-y: auto;
  padding: 1.25rem 1.4rem;
  border: 1px solid var(--a-border);
  border-radius: 0.75rem;
  background: var(--a-bg);
}

.pf__meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.85rem;
  font-size: 0.78rem;
  color: var(--a-muted);
}

.pf__seo {
  display: grid;
  gap: 1.5rem;
}

@media (min-width: 1024px) {
  .pf__seo {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 2rem;
  }
}

.pf__topics {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.pf__topics p {
  margin: 0;
}

.pf__seo-side {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.pf__serp-head,
.pf__score {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

/* Mirrors Google's own result styling, so it stays light in both themes. */
.pf__serp {
  padding: 1rem 1.1rem;
  border-radius: 0.85rem;
  background: #ffffff;
  border: 1px solid rgb(0 0 0 / 0.08);
  font-family: Arial, Helvetica, sans-serif;
}

.pf__serp.is-mobile {
  max-width: 22rem;
}

.pf__serp-url {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  color: #202124;
}

.pf__serp-fav {
  display: grid;
  flex: none;
  place-items: center;
  width: 1.15rem;
  height: 1.15rem;
  border-radius: 999px;
  background: #eceaf8;
  color: #3d33a6;
  font-size: 0.5rem;
  font-weight: 700;
}

.pf__serp-title {
  margin: 0.35rem 0 0.2rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 1.15rem;
  line-height: 1.3;
  color: #1a0dab;
}

.pf__serp.is-mobile .pf__serp-title {
  white-space: normal;
  font-size: 1rem;
}

.pf__serp-desc {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 0.85rem;
  line-height: 1.5;
  color: #4d5156;
}

.pf__checks {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--a-border);
  border-radius: 0.85rem;
}

.pf__checks li {
  display: flex;
  gap: 0.65rem;
  padding: 0.7rem 0.9rem;
  border-top: 1px solid var(--a-border);
}

.pf__checks li:first-child {
  border-top: 0;
}

.pf__checks li > :deep(svg) {
  flex: none;
  margin-top: 0.1rem;
}

.pf__checks li.is-pass > :deep(svg) { color: var(--a-cyan); }
.pf__checks li.is-warning > :deep(svg) { color: var(--a-amber); }
.pf__checks li.is-fail > :deep(svg) { color: var(--a-rose); }

.pf__check-label {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--a-text);
}

.pf__check-msg {
  margin: 0.1rem 0 0;
  font-size: 0.78rem;
  line-height: 1.45;
  color: var(--a-muted);
}

.pf__bar {
  position: sticky;
  bottom: 1rem;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem;
  border: 1px solid var(--a-border-strong);
  border-radius: 1rem;
  background: color-mix(in srgb, var(--a-surface) 92%, transparent);
  box-shadow: var(--a-shadow);
  backdrop-filter: blur(12px);
}

.pf__bar-status {
  display: none;
  margin-right: auto;
}

.pf__bar .a-btn--primary {
  margin-left: auto;
}

@media (min-width: 640px) {
  .pf__bar-status {
    display: inline-flex;
  }

  .pf__bar .a-btn--primary {
    margin-left: 0;
  }
}
</style>

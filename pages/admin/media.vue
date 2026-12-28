<script setup lang="ts">
import AdminIcon from '~/components/admin/AdminIcon.vue'
import type { Database } from '~/types/database.types'

definePageMeta({ middleware: 'admin', layout: 'admin' })
useSeoMeta({ title: 'Media — Studio Hygione Darriyan', robots: 'noindex, nofollow' })

const client = useSupabaseClient<Database>()
const user = useSupabaseUser()
const { success, error: toastError } = useToast()

const MAX_MEDIA_SIZE = 10 * 1024 * 1024
const ALLOWED_MEDIA_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
}

const isUploading = ref(false)
const isDragOver = ref(false)
const uploadProgress = ref(0)
const searchQuery = ref('')
const lightboxItem = ref<MediaFile | null>(null)
const { theme } = useAdminTheme()

interface MediaFile {
  id: string
  name: string
  path: string
  url: string
  size: number
  created_at: string
  metadata?: { mimetype?: string }
}

const { data: files, refresh } = await useAsyncData('admin-media-files', async () => {
  const userId = user.value?.id
  if (!userId) return []

  const { data, error } = await client.storage
    .from('project-media')
    .list(userId, { sortBy: { column: 'created_at', order: 'desc' }, limit: 100 })

  if (error) throw error

  return await Promise.all(
    (data ?? []).map(async (file) => {
      const path = userId + '/' + file.name
      const { data: urlData } = client.storage
        .from('project-media')
        .getPublicUrl(path)
      return {
        id: file.id ?? path,
        name: file.name,
        path,
        url: urlData.publicUrl,
        size: file.metadata?.size ?? 0,
        created_at: file.created_at ?? '',
        metadata: file.metadata as MediaFile['metadata'],
      } satisfies MediaFile
    }),
  )
})

const filteredFiles = computed(() => {
  if (!files.value) return []
  if (!searchQuery.value.trim()) return files.value
  const q = searchQuery.value.toLowerCase()
  return files.value.filter(f => f.name.toLowerCase().includes(q))
})

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') lightboxItem.value = null
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))

const totalSize = computed(() => (files.value ?? []).reduce((sum, file) => sum + file.size, 0))

function extensionOf(file: MediaFile) {
  return file.name.split('.').pop()?.toUpperCase() ?? ''
}

function isImage(file: MediaFile): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  return ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)
}

async function uploadFiles(rawFiles: File[]) {
  if (!rawFiles.length) return

  const userId = user.value?.id
  if (!userId) {
    toastError('Sesi admin tidak ditemukan. Silakan login ulang.')
    return
  }

  isUploading.value = true
  uploadProgress.value = 0

  let successCount = 0
  for (let i = 0; i < rawFiles.length; i++) {
    const file = rawFiles[i]
    const extension = ALLOWED_MEDIA_TYPES[file.type]
    if (!extension) {
      toastError(`Format "${file.name}" tidak didukung.`)
      continue
    }
    if (file.size > MAX_MEDIA_SIZE) {
      toastError(`Ukuran "${file.name}" melebihi 10 MB.`)
      continue
    }

    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-]/gi, '-').toLowerCase()
    const path = `${userId}/${baseName || 'media'}-${crypto.randomUUID()}.${extension}`

    const { error } = await client.storage
      .from('project-media')
      .upload(path, file, {
        cacheControl: '31536000',
        contentType: file.type,
        upsert: false,
      })

    if (!error) {
      successCount++
    }
    else {
      toastError(`Gagal mengunggah "${file.name}": ${error.message}`)
    }

    uploadProgress.value = Math.round(((i + 1) / rawFiles.length) * 100)
  }

  isUploading.value = false
  if (successCount > 0) {
    success(`${successCount} berkas berhasil diunggah.`)
    await refresh()
  }
}

function onFileInput(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.files?.length) {
    uploadFiles(Array.from(input.files))
    input.value = ''
  }
}

function onDrop(e: DragEvent) {
  isDragOver.value = false
  const dropped = e.dataTransfer?.files
  if (dropped?.length) {
    uploadFiles(Array.from(dropped))
  }
}

async function copyUrl(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    success('URL berkas disalin ke clipboard.')
  }
  catch {
    toastError('Gagal menyalin URL.')
  }
}

async function copyMarkdown(file: MediaFile) {
  const alt = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
  const md = `![${alt}](${file.url})`
  try {
    await navigator.clipboard.writeText(md)
    success('Markdown snippet disalin ke clipboard.')
  }
  catch {
    toastError('Gagal menyalin markdown.')
  }
}

const fileToDelete = ref<MediaFile | null>(null)
const isDeleting = ref(false)

function promptDeleteFile(file: MediaFile) {
  fileToDelete.value = file
}

async function confirmDeleteFile() {
  if (!fileToDelete.value) return
  isDeleting.value = true
  const { error } = await client.storage
    .from('project-media')
    .remove([fileToDelete.value.path])

  if (error) {
    toastError(`Gagal menghapus: ${error.message}`)
  }
  else {
    success(`"${fileToDelete.value.name}" berhasil dihapus.`)
    fileToDelete.value = null
    await refresh()
  }
  isDeleting.value = false
}
</script>

<template>
  <div class="a-page">
    <header class="a-page-head">
      <div>
        <p class="a-eyebrow">Supabase Storage · project-media</p>
        <h1 class="a-title">Media <em>library</em></h1>
        <p class="a-lede">Unggah gambar dan video, salin URL atau snippet markdown untuk case study.</p>
      </div>
      <p class="md__summary a-num">
        {{ files?.length ?? 0 }} berkas · {{ formatBytes(totalSize) }}
      </p>
    </header>

    <div
      :class="['a-drop', 'md__drop', { 'is-over': isDragOver }]"
      @dragover.prevent="isDragOver = true"
      @dragleave.prevent="isDragOver = false"
      @drop.prevent="onDrop"
    >
      <template v-if="isUploading">
        <span class="a-empty__icon"><AdminIcon name="upload" size="20" /></span>
        <p class="md__drop-title">Mengunggah…</p>
        <div class="a-progress md__progress" role="progressbar" :aria-valuenow="uploadProgress" aria-valuemin="0" aria-valuemax="100">
          <span :style="{ width: `${uploadProgress}%` }" />
        </div>
        <p class="a-hint a-num">{{ uploadProgress }}%</p>
      </template>
      <template v-else>
        <span class="a-empty__icon"><AdminIcon name="upload" size="20" /></span>
        <div>
          <p class="md__drop-title">Tarik berkas ke sini</p>
          <p class="a-hint">WebP, PNG, JPG, GIF, MP4, WebM · maks. 10 MB per berkas</p>
        </div>
        <label class="a-btn a-btn--primary a-btn--sm">
          <AdminIcon name="upload" size="14" />
          <span>Pilih berkas</span>
          <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" class="md__file" @change="onFileInput">
        </label>
      </template>
    </div>

    <div class="md__toolbar">
      <label class="a-searchbox md__search">
        <AdminIcon name="search" size="15" />
        <span class="sr-only">Cari berkas</span>
        <input v-model="searchQuery" type="search" placeholder="Cari nama berkas">
      </label>
      <span v-if="searchQuery" class="a-hint a-num">{{ filteredFiles.length }} hasil</span>
    </div>

    <div v-if="!filteredFiles.length" class="a-card a-empty">
      <span class="a-empty__icon"><AdminIcon name="media" size="20" /></span>
      <p class="a-empty__title">{{ searchQuery ? 'Tidak ada berkas yang cocok' : 'Library masih kosong' }}</p>
      <p>{{ searchQuery ? 'Coba kata pencarian lain.' : 'Unggah aset pertama lewat area di atas.' }}</p>
    </div>

    <ul v-else class="md__grid">
      <li v-for="file in filteredFiles" :key="file.id" class="a-card md__item">
        <button type="button" class="md__media" :aria-label="`Pratinjau ${file.name}`" @click="lightboxItem = file">
          <img v-if="isImage(file)" :src="file.url" :alt="file.name" loading="lazy">
          <span v-else class="md__video"><AdminIcon name="media" size="22" /></span>
          <span class="md__ext">{{ extensionOf(file) }}</span>
        </button>
        <div class="md__info">
          <p class="md__name" :title="file.name">{{ file.name }}</p>
          <p class="md__size a-num">{{ formatBytes(file.size) }}</p>
        </div>
        <div class="md__actions">
          <button type="button" class="a-btn a-btn--quiet a-btn--sm" title="Salin URL publik" @click="copyUrl(file.url)">
            <AdminIcon name="copy" size="13" />
            <span>URL</span>
          </button>
          <button type="button" class="a-btn a-btn--quiet a-btn--sm" title="Salin markdown ![alt](url)" @click="copyMarkdown(file)">
            <AdminIcon name="code" size="13" />
            <span>MD</span>
          </button>
          <button type="button" class="a-btn a-btn--quiet a-btn--sm md__del" :aria-label="`Hapus ${file.name}`" @click="promptDeleteFile(file)">
            <AdminIcon name="trash" size="13" />
          </button>
        </div>
      </li>
    </ul>

    <Teleport to="body">
      <Transition name="md-fade">
        <div
          v-if="lightboxItem"
          class="a-scope md__lightbox"
          :data-theme="theme"
          role="dialog"
          aria-modal="true"
          :aria-label="lightboxItem.name"
          @click.self="lightboxItem = null"
        >
          <div class="md__lb-panel">
            <div class="md__lb-head">
              <p class="md__name">{{ lightboxItem.name }}</p>
              <button type="button" class="a-btn a-btn--quiet a-btn--sm" aria-label="Tutup pratinjau" @click="lightboxItem = null">
                <AdminIcon name="close" size="16" />
              </button>
            </div>
            <div class="md__lb-body">
              <img v-if="isImage(lightboxItem)" :src="lightboxItem.url" :alt="lightboxItem.name">
              <video v-else :src="lightboxItem.url" controls playsinline />
            </div>
            <div class="md__lb-foot">
              <span class="a-hint a-num">{{ formatBytes(lightboxItem.size) }}</span>
              <button type="button" class="a-btn a-btn--ghost a-btn--sm" @click="copyMarkdown(lightboxItem)">
                <AdminIcon name="code" size="13" />
                <span>Salin markdown</span>
              </button>
              <button type="button" class="a-btn a-btn--primary a-btn--sm" @click="copyUrl(lightboxItem.url)">
                <AdminIcon name="copy" size="13" />
                <span>Salin URL</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <AdminModal
      :show="Boolean(fileToDelete)"
      :title="`Hapus “${fileToDelete?.name}”?`"
      message="Berkas akan dihapus permanen dari Supabase Storage. Project yang masih memakai URL-nya akan kehilangan gambar."
      confirm-label="Hapus permanen"
      cancel-label="Batal"
      :danger="true"
      :busy="isDeleting"
      @confirm="confirmDeleteFile"
      @cancel="fileToDelete = null"
    />
  </div>
</template>

<style scoped>
.md__summary {
  margin: 0;
  font-size: 0.88rem;
  color: var(--a-muted);
}

.md__drop {
  padding: 2.25rem 1.25rem;
}

.md__drop-title {
  margin: 0;
  font-weight: 600;
  color: var(--a-text);
}

.md__progress {
  max-width: 20rem;
}

.md__file {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.md__toolbar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.md__search {
  flex: 0 1 22rem;
}

.md__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (min-width: 768px) {
  .md__grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (min-width: 1100px) {
  .md__grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (min-width: 1400px) {
  .md__grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
}

.md__item {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.md__media {
  position: relative;
  display: block;
  aspect-ratio: 4 / 3;
  padding: 0;
  border: 0;
  border-bottom: 1px solid var(--a-border);
  background: var(--a-surface-2);
  cursor: zoom-in;
  overflow: hidden;
}

.md__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 300ms ease;
}

.md__media:hover img {
  transform: scale(1.04);
}

.md__video {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--a-muted);
}

.md__ext {
  position: absolute;
  top: 0.5rem;
  left: 0.5rem;
  padding: 0.1rem 0.4rem;
  border-radius: 0.35rem;
  background: rgb(0 0 0 / 0.55);
  color: #fff;
  font-size: 0.64rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  backdrop-filter: blur(6px);
}

.md__info {
  padding: 0.7rem 0.85rem 0.25rem;
  min-width: 0;
}

.md__name {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--a-text);
}

.md__size {
  margin: 0.1rem 0 0;
  font-size: 0.74rem;
  color: var(--a-muted);
}

.md__actions {
  display: flex;
  gap: 0.15rem;
  margin-top: auto;
  padding: 0.35rem 0.45rem 0.5rem;
}

.md__del {
  margin-left: auto;
}

.md__del:hover {
  background: var(--a-rose-soft) !important;
  color: var(--a-rose-text) !important;
}

.md__lightbox {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(5 7 15 / 0.78);
  backdrop-filter: blur(6px);
}

.md__lb-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 60rem;
  max-height: calc(100vh - 2rem);
  overflow: hidden;
  border: 1px solid var(--a-border-strong);
  border-radius: 1rem;
  background: var(--a-surface);
  box-shadow: 0 30px 80px -20px rgb(0 0 0 / 0.6);
}

.md__lb-head,
.md__lb-foot {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.7rem 0.9rem;
}

.md__lb-head {
  justify-content: space-between;
  border-bottom: 1px solid var(--a-border);
}

.md__lb-foot {
  justify-content: flex-end;
  border-top: 1px solid var(--a-border);
}

.md__lb-foot .a-hint {
  margin-right: auto;
}

.md__lb-body {
  display: grid;
  place-items: center;
  min-height: 0;
  padding: 1rem;
  background: var(--a-bg);
}

.md__lb-body img,
.md__lb-body video {
  max-width: 100%;
  max-height: 70vh;
  border-radius: 0.6rem;
  object-fit: contain;
}

.md-fade-enter-active,
.md-fade-leave-active {
  transition: opacity 180ms ease;
}

.md-fade-enter-from,
.md-fade-leave-to {
  opacity: 0;
}
</style>

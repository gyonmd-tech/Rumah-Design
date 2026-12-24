<script setup lang="ts">
import AdminIcon from '~/components/admin/AdminIcon.vue'
import ABadge from '~/components/admin/ui/ABadge.vue'
import type { Database, Project } from '~/types/database.types'
import type { ProjectFormPayload } from '~/types/project-form'

definePageMeta({ middleware: 'admin', layout: 'admin' })
useSeoMeta({ title: 'Edit project — Studio Hygione Darriyan', robots: 'noindex, nofollow' })

const route = useRoute()
const client = useSupabaseClient<Database>()
const { saveProject } = useProjectAdmin()
const { success, error: toastError } = useToast()
const busy = ref(false)

const { data: project } = await useAsyncData(`admin-project-${route.params.id}`, async () => {
  const { data, error } = await client.from('projects').select('*').eq('id', String(route.params.id)).maybeSingle()
  if (error) throw error
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Project tidak ditemukan' })
  return data as Project
})

async function save(payload: ProjectFormPayload) {
  if (!project.value) return
  busy.value = true
  try {
    await saveProject(payload, project.value)
    success(`Project "${payload.title}" berhasil diperbarui.`)
    await navigateTo('/admin/projects')
  }
  catch (error) {
    toastError(error instanceof Error ? error.message : 'Project gagal diperbarui.')
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="project" class="a-page a-page--narrow">
    <header class="a-page-head">
      <div class="ed__head">
        <div class="a-row">
          <p class="a-eyebrow">Edit project</p>
          <ABadge :tone="project.status === 'published' ? 'success' : 'neutral'">
            {{ project.status === 'published' ? 'Published' : 'Draft' }}
          </ABadge>
        </div>
        <h1 class="a-title ed__title" :title="project.title">{{ project.title }}</h1>
        <p class="ed__meta">
          <span class="a-mono">/project/{{ project.slug }}</span>
          <a
            v-if="project.status === 'published'"
            :href="`/project/${project.slug}`"
            target="_blank"
            rel="noopener"
            class="a-link"
          >
            <span>Lihat halaman publik</span>
            <AdminIcon name="external" size="11" />
          </a>
        </p>
      </div>
      <NuxtLink to="/admin/projects" class="a-btn a-btn--ghost">
        <AdminIcon name="arrow-left" size="14" />
        <span>Semua project</span>
      </NuxtLink>
    </header>

    <AdminProjectForm :project="project" :busy="busy" @submit="save" />
  </div>
</template>

<style scoped>
.ed__head {
  flex: 1 1 20rem;
}

.ed__title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}

.ed__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 1rem;
  margin: 0.6rem 0 0;
  font-size: 0.9rem;
  color: var(--a-muted);
}
</style>

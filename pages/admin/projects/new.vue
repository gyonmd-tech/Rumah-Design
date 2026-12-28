<script setup lang="ts">
import AdminIcon from '~/components/admin/AdminIcon.vue'
import type { ProjectFormPayload } from '~/types/project-form'

definePageMeta({ middleware: 'admin', layout: 'admin' })
useSeoMeta({ title: 'Project baru — Studio Hygione Darriyan', robots: 'noindex, nofollow' })

const { saveProject } = useProjectAdmin()
const { success, error: toastError } = useToast()
const busy = ref(false)

async function save(payload: ProjectFormPayload) {
  busy.value = true
  try {
    await saveProject(payload)
    success(`Project "${payload.title}" berhasil disimpan.`)
    await navigateTo('/admin/projects')
  }
  catch (error) {
    toastError(error instanceof Error ? error.message : 'Project gagal disimpan.')
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="a-page a-page--narrow">
    <header class="a-page-head">
      <div>
        <p class="a-eyebrow">Projects</p>
        <h1 class="a-title">Project <em>baru</em></h1>
        <p class="a-lede">Isi informasi dasar, unggah thumbnail, lalu tulis case study-nya. Simpan sebagai draft dulu kalau belum siap tayang.</p>
      </div>
      <NuxtLink to="/admin/projects" class="a-btn a-btn--ghost">
        <AdminIcon name="arrow-left" size="14" />
        <span>Semua project</span>
      </NuxtLink>
    </header>

    <AdminProjectForm :busy="busy" @submit="save" />
  </div>
</template>

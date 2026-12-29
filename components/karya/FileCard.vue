<script setup lang="ts">
import { responsiveImage } from '~/utils/image'
import { categoryLabel } from '~/utils/project'
import { splitTitle } from '~/utils/karya-archive'
import type { ProjectSummary } from '~/types/database.types'

const props = defineProps<{
  project: ProjectSummary
  no: string
  tilt?: string
  dot?: string
  eager?: boolean
}>()

const title = computed(() => splitTitle(props.project.title))
const label = computed(() => categoryLabel(props.project.category))
</script>

<template>
  <NuxtLink :to="`/project/${project.slug}`" class="ar-card" :style="{ '--tilt': tilt ?? '0deg' }">
    <KaryaClip class="ar-card__clip" />
    <span class="file-card__meta ar-mono">
      <span class="file-card__letter" :style="{ background: dot ?? '#f2c14e' }" aria-hidden="true">{{ label.charAt(0) }}</span>
      Berkas {{ no }} · {{ label }}
    </span>
    <span class="file-card__media">
      <img
        v-bind="responsiveImage(project.thumbnail_url, '(min-width: 992px) 380px, (min-width: 768px) 45vw, 90vw', 768)"
        :alt="`Tampilan ${project.title}`"
        class="ar-card__img"
        :loading="eager ? 'eager' : 'lazy'"
        decoding="async"
      >
      <span class="ar-live file-card__live" aria-hidden="true">LIVE</span>
    </span>
    <span class="ar-card__title">{{ title.name }}</span>
    <span v-if="title.sub || project.seo_description" class="ar-card__sub">{{ title.sub || project.seo_description }}</span>
  </NuxtLink>
</template>

<style scoped>
.file-card__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  letter-spacing: 0;
}

.file-card__letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 600;
}

.file-card__media {
  position: relative;
  display: block;
}

.file-card__live {
  position: absolute;
  right: 10px;
  bottom: 10px;
}

.ar-card__sub {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>

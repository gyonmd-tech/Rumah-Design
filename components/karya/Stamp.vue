<script setup lang="ts">
/** Round red archive stamp; `label` sits in the middle, the ring text runs around it. */
withDefaults(defineProps<{ label: string, size?: number, big?: boolean }>(), { size: 112, big: false })
const id = `stamp-${useId()}`
</script>

<template>
  <svg aria-hidden="true" viewBox="0 0 120 120" :width="size" :height="size" class="karya-stamp">
    <defs>
      <path :id="id" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
    </defs>
    <circle cx="60" cy="60" r="56" fill="none" stroke="#b8323f" stroke-width="3" />
    <circle cx="60" cy="60" r="33" fill="none" stroke="#b8323f" stroke-width="1.5" />
    <text font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#b8323f" letter-spacing="2">
      <textPath :href="`#${id}`">ARSIP KARYA · HYGIONE DARRIYAN ·</textPath>
    </text>
    <text
      x="60"
      :y="big ? 68 : 66"
      text-anchor="middle"
      :font-family="big ? 'Instrument Sans, sans-serif' : 'IBM Plex Mono, monospace'"
      font-weight="700"
      :font-size="big ? 24 : 13"
      fill="#b8323f"
      letter-spacing="1"
    >{{ label }}</text>
  </svg>
</template>

<style scoped>
.karya-stamp {
  opacity: 0.88;
}
</style>

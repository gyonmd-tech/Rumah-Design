<script setup lang="ts">
import type { SlotIcon } from '~/utils/karya-archive'

defineProps<{ name: SlotIcon, size?: number }>()
</script>

<template>
  <svg aria-hidden="true" viewBox="0 0 40 40" :width="size ?? 36" :height="size ?? 36" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <template v-if="name === 'layout'">
      <rect x="5" y="7" width="30" height="26" rx="3" /><path d="M5 15h30M15 15v18" />
    </template>
    <path v-else-if="name === 'cursor'" d="M11 6l19 12-9 2.5-4 9z" />
    <template v-else-if="name === 'circles'">
      <circle cx="13" cy="15" r="6" /><circle cx="27" cy="15" r="6" /><circle cx="20" cy="27" r="6" />
    </template>
    <template v-else-if="name === 'play'">
      <rect x="5" y="8" width="30" height="24" rx="4" /><path d="M17 14l9 6-9 6z" />
    </template>
    <path v-else-if="name === 'wave'" d="M4 20c4-8 8-8 12 0s8 8 12 0 6-6 8-2" />
    <template v-else-if="name === 'film'">
      <rect x="7" y="5" width="26" height="30" rx="3" /><path d="M7 12h26M7 28h26M13 5v30M27 5v30" />
    </template>
    <template v-else-if="name === 'mark'">
      <path d="M20 5l13 8v14l-13 8-13-8V13z" /><path d="M14 22l5 5 8-11" />
    </template>
    <template v-else-if="name === 'palette'">
      <path d="M20 5a15 15 0 1 0 0 30c2 0 3-1.5 2.5-3.5-.6-2.4 1-4.5 3.5-4.5H30a5 5 0 0 0 5-5C35 12 28 5 20 5z" /><circle cx="13" cy="18" r="2" /><circle cx="19" cy="12" r="2" /><circle cx="27" cy="14" r="2" />
    </template>
    <template v-else>
      <path d="M8 7h17a6 6 0 0 1 6 6v20H14a6 6 0 0 1-6-6z" /><path d="M8 27a6 6 0 0 1 6-6h17" />
    </template>
  </svg>
</template>

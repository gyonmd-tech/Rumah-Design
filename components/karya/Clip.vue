<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 22 })
</script>

<template>
  <svg aria-hidden="true" viewBox="0 0 24 56" :width="size" :height="Math.round(size * 2.35)" class="karya-clip">
    <path d="M7 14 V40 a5 5 0 0 0 10 0 V9 a7 7 0 0 0 -14 0 V42 a9 9 0 0 0 18 0 V16" fill="none" stroke="#7d8799" stroke-width="2.4" stroke-linecap="round" />
  </svg>
</template>

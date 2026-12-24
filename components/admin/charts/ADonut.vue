<script setup lang="ts">
import { donutArcs } from '~/utils/admin-stats'

interface Segment { label: string, value: number, color: string }

const props = withDefaults(defineProps<{ segments: Segment[], size?: number, label: string }>(), { size: 112 })

const R = 15.915 // circumference ≈ 100
const C = 2 * Math.PI * R
const arcs = computed(() => donutArcs(props.segments.map(s => s.value), C, 1.2))
const total = computed(() => props.segments.reduce((sum, s) => sum + s.value, 0))
</script>

<template>
  <div class="a-donut" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg viewBox="0 0 40 40" role="img" :aria-label="`${label}: ${segments.map(s => `${s.label} ${s.value}`).join(', ')}`">
      <circle cx="20" cy="20" :r="R" fill="none" stroke="var(--a-surface-2)" stroke-width="5" />
      <circle
        v-for="(arc, i) in arcs"
        :key="segments[i].label"
        cx="20"
        cy="20"
        :r="R"
        fill="none"
        :stroke="segments[i].color"
        stroke-width="5"
        stroke-linecap="round"
        :stroke-dasharray="arc.dash"
        :stroke-dashoffset="arc.offset"
        transform="rotate(-90 20 20)"
      />
    </svg>
    <div class="a-donut__center">
      <slot :total="total" />
    </div>
  </div>
</template>

<style scoped>
.a-donut {
  position: relative;
  flex: none;
}

.a-donut svg {
  display: block;
  width: 100%;
  height: 100%;
}

.a-donut__center {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  text-align: center;
}
</style>

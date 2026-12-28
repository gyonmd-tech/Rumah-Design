<script setup lang="ts">
import { areaPath, linePath, scalePoints } from '~/utils/admin-stats'

const props = withDefaults(defineProps<{ values: number[], color?: string, label: string, height?: number }>(), {
  color: 'var(--a-cyan)',
  height: 32,
})

const W = 120
const points = computed(() => scalePoints(props.values, W, props.height, 3))
const hasData = computed(() => props.values.some(v => v > 0))
</script>

<template>
  <svg class="a-spark" :viewBox="`0 0 ${W} ${height}`" :height="height" preserveAspectRatio="none" role="img" :aria-label="label">
    <template v-if="hasData">
      <path :d="areaPath(points, height)" :fill="color" fill-opacity="0.12" />
      <path :d="linePath(points)" fill="none" :stroke="color" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
    </template>
    <line v-else x1="0" :y1="height - 3" :x2="W" :y2="height - 3" stroke="var(--a-border-strong)" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" />
  </svg>
</template>

<style scoped>
.a-spark {
  display: block;
  width: 100%;
  overflow: visible;
}
</style>

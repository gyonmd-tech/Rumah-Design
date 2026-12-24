<script setup lang="ts">
import { areaPath, linePath, scalePoints } from '~/utils/admin-stats'

interface Series { label: string, values: number[], color: string, dashed?: boolean }

const props = withDefaults(defineProps<{ series: Series[], labels: string[], height?: number, label: string }>(), { height: 180 })

const W = 600
const PAD_TOP = 10
const plotHeight = computed(() => props.height - 24)
// All series share one scale so lines are comparable.
const max = computed(() => Math.max(1, ...props.series.flatMap(s => s.values)))
const scaled = computed(() => props.series.map(s => ({
  ...s,
  points: scalePoints(s.values, W, plotHeight.value - PAD_TOP, 0, max.value).map(p => ({ x: p.x, y: p.y + PAD_TOP })),
})))
const gridLines = computed(() => [0, 0.5, 1].map(f => PAD_TOP + (plotHeight.value - PAD_TOP) * f))
const ticks = computed(() => {
  const n = props.labels.length
  if (!n) return []
  const idx = [...new Set([0, Math.floor((n - 1) / 2), n - 1])]
  return idx.map(i => ({ x: n > 1 ? (i / (n - 1)) * W : W / 2, text: props.labels[i], anchor: i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }))
})

// Hover readout
const hover = ref<number | null>(null)
const svg = ref<SVGSVGElement | null>(null)
function onMove(event: PointerEvent) {
  const box = svg.value?.getBoundingClientRect()
  const n = props.labels.length
  if (!box || n < 2) return
  const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
  hover.value = Math.round(ratio * (n - 1))
}
const hoverX = computed(() => hover.value == null ? 0 : (hover.value / Math.max(1, props.labels.length - 1)) * W)
const hoverLeft = computed(() => `${(hoverX.value / W) * 100}%`)
</script>

<template>
  <div class="a-area">
    <svg
      ref="svg"
      :viewBox="`0 0 ${W} ${height}`"
      :height="height"
      preserveAspectRatio="none"
      role="img"
      :aria-label="label"
      @pointermove="onMove"
      @pointerleave="hover = null"
    >
      <line v-for="y in gridLines" :key="y" x1="0" :x2="W" :y1="y" :y2="y" stroke="var(--a-chart-grid)" vector-effect="non-scaling-stroke" />
      <template v-for="(s, i) in scaled" :key="s.label">
        <path v-if="i === 0" :d="areaPath(s.points, plotHeight)" :fill="s.color" fill-opacity="0.12" />
        <path
          :d="linePath(s.points)"
          fill="none"
          :stroke="s.color"
          stroke-width="2"
          stroke-linejoin="round"
          stroke-linecap="round"
          :stroke-dasharray="s.dashed ? '5 4' : undefined"
          vector-effect="non-scaling-stroke"
        />
      </template>
      <line v-if="hover != null" :x1="hoverX" :x2="hoverX" :y1="PAD_TOP" :y2="plotHeight" stroke="var(--a-border-strong)" vector-effect="non-scaling-stroke" />
      <text v-for="t in ticks" :key="t.x" :x="t.x" :y="height - 4" :text-anchor="t.anchor" class="a-area__tick">{{ t.text }}</text>
    </svg>
    <div v-if="hover != null" class="a-area__tip" :style="{ left: hoverLeft }">
      <p class="a-area__tip-day">{{ labels[hover] }}</p>
      <p v-for="s in series" :key="s.label" class="a-num">
        <span class="a-area__swatch" :style="{ background: s.color }" />{{ s.label }} <strong>{{ s.values[hover] ?? 0 }}</strong>
      </p>
    </div>
    <ul class="sr-only">
      <li v-for="s in series" :key="s.label">{{ s.label }}: {{ s.values.reduce((a, b) => a + b, 0) }} total</li>
    </ul>
  </div>
</template>

<style scoped>
.a-area {
  position: relative;
}

.a-area svg {
  display: block;
  width: 100%;
  overflow: visible;
  touch-action: pan-y;
}

.a-area__tick {
  fill: var(--a-muted);
  font-size: 11px;
}

.a-area__tip {
  position: absolute;
  top: 0;
  transform: translateX(-50%);
  min-width: 8rem;
  padding: 0.5rem 0.65rem;
  border-radius: 0.65rem;
  background: var(--a-surface-2);
  border: 1px solid var(--a-border-strong);
  box-shadow: var(--a-shadow);
  font-size: 0.75rem;
  color: var(--a-text-2);
  pointer-events: none;
}

.a-area__tip p {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.a-area__tip strong {
  margin-left: auto;
  color: var(--a-text);
}

.a-area__tip-day {
  margin-bottom: 0.2rem !important;
  color: var(--a-muted);
}

.a-area__swatch {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 999px;
}
</style>

<script setup lang="ts">
interface Segment { key: string, label: string, value: number, color: string }

const props = defineProps<{ segments: Segment[], label: string }>()

const total = computed(() => props.segments.reduce((sum, s) => sum + s.value, 0))
</script>

<template>
  <div class="a-stack">
    <div class="a-stack__bar" role="img" :aria-label="`${label}: ${segments.map(s => `${s.label} ${s.value}`).join(', ')}`">
      <span
        v-for="s in segments"
        :key="s.key"
        class="a-stack__part"
        :style="{ flexGrow: s.value, background: s.color }"
        :title="`${s.label}: ${s.value}`"
      />
    </div>
    <ul class="a-stack__legend">
      <li v-for="s in segments" :key="s.key">
        <span class="a-stack__swatch" :style="{ background: s.color }" aria-hidden="true" />
        <span class="a-stack__name">{{ s.label }}</span>
        <span class="a-num a-stack__count">{{ s.value }}</span>
        <span class="a-num a-stack__pct">{{ total ? Math.round((s.value / total) * 100) : 0 }}%</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.a-stack__bar {
  display: flex;
  gap: 3px;
  height: 0.75rem;
  border-radius: 999px;
  overflow: hidden;
  background: var(--a-surface-2);
}

.a-stack__part {
  flex-basis: 0;
  min-width: 4px;
}

.a-stack__legend {
  display: grid;
  gap: 0.5rem;
  margin: 1rem 0 0;
  padding: 0;
  list-style: none;
  font-size: 0.82rem;
}

.a-stack__legend li {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.a-stack__swatch {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 0.2rem;
  flex: none;
}

.a-stack__name {
  flex: 1;
  color: var(--a-text);
}

.a-stack__count {
  color: var(--a-text);
  font-weight: 600;
}

.a-stack__pct {
  width: 2.6rem;
  text-align: right;
  color: var(--a-muted);
}
</style>

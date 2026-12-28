<script setup lang="ts">
/** Summary card: label, large serif number, optional delta and a chart slot. */
const props = defineProps<{
  label: string
  value: string | number
  suffix?: string
  hint?: string
  /** Percentage change vs. the previous period; null hides it. */
  delta?: number | null
}>()

const deltaTone = computed(() => props.delta == null ? '' : props.delta > 0 ? 'up' : props.delta < 0 ? 'down' : 'flat')
</script>

<template>
  <div class="a-card a-stat">
    <div class="a-stat__head">
      <span class="a-eyebrow">{{ label }}</span>
      <slot name="icon" />
    </div>
    <p class="a-stat__value a-num">
      <span class="a-serif">{{ value }}</span><span v-if="suffix" class="a-stat__suffix">{{ suffix }}</span>
    </p>
    <slot />
    <p v-if="delta != null || hint" class="a-stat__foot">
      <span v-if="delta != null" :class="['a-stat__delta', `is-${deltaTone}`]">
        {{ delta > 0 ? '↑' : delta < 0 ? '↓' : '→' }} {{ Math.abs(delta) }}%
      </span>
      <span v-if="hint">{{ hint }}</span>
    </p>
  </div>
</template>

<style scoped>
.a-stat {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 1.1rem 1.2rem 1rem;
  min-width: 0;
}

.a-stat__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  color: var(--a-muted);
}

.a-stat__value {
  margin: 0;
  font-size: 2.35rem;
  line-height: 1;
  color: var(--a-text);
}

.a-stat__suffix {
  margin-left: 0.25rem;
  font-size: 0.95rem;
  color: var(--a-muted);
}

.a-stat__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.6rem;
  margin: 0.15rem 0 0;
  font-size: 0.75rem;
  color: var(--a-muted);
}

.a-stat__delta { font-weight: 600; }
.a-stat__delta.is-up { color: var(--a-cyan-text); }
.a-stat__delta.is-down { color: var(--a-rose-text); }
.a-stat__delta.is-flat { color: var(--a-text-2); }
</style>

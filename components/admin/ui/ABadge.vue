<script setup lang="ts">
import type { Tone } from '~/utils/admin-stats'

/** Soft status pill: tinted background, same-hue text and a dot (ADR-010). */
withDefaults(defineProps<{ tone?: Tone, dot?: boolean }>(), { tone: 'neutral', dot: true })
</script>

<template>
  <span :class="['a-badge', `a-badge--${tone}`]">
    <span v-if="dot" class="a-badge__dot" aria-hidden="true" />
    <slot />
  </span>
</template>

<style scoped>
.a-badge {
  --bg: var(--a-surface-2);
  --fg: var(--a-text-2);
  --dot: var(--a-muted);
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  background: var(--bg);
  color: var(--fg);
  font-size: 0.72rem;
  font-weight: 500;
  line-height: 1.35;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.a-badge__dot {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 999px;
  background: var(--dot);
  flex: none;
}

.a-badge--accent { --bg: var(--a-accent-soft); --fg: var(--a-accent-text); --dot: var(--a-accent); }
.a-badge--success { --bg: var(--a-cyan-soft); --fg: var(--a-cyan-text); --dot: var(--a-cyan); }
.a-badge--warning { --bg: var(--a-amber-soft); --fg: var(--a-amber-text); --dot: var(--a-amber); }
.a-badge--danger { --bg: var(--a-rose-soft); --fg: var(--a-rose-text); --dot: var(--a-rose); }
</style>

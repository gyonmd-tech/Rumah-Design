<script setup lang="ts">
interface Item { key: string, label: string, value: number, to?: string, hint?: string }

const props = withDefaults(defineProps<{ items: Item[], color?: string, unit?: string, empty?: string }>(), {
  color: 'var(--a-cyan)',
  unit: '',
  empty: 'Belum ada data.',
})

const max = computed(() => Math.max(1, ...props.items.map(i => i.value)))
</script>

<template>
  <ol v-if="items.length" class="a-bars">
    <li v-for="(item, index) in items" :key="item.key" class="a-bars__item">
      <div class="a-bars__row">
        <span class="a-bars__rank a-num">{{ index + 1 }}</span>
        <NuxtLink v-if="item.to" :to="item.to" class="a-bars__label">{{ item.label }}</NuxtLink>
        <span v-else class="a-bars__label">{{ item.label }}</span>
        <span class="a-bars__value a-num">{{ item.value }}<span v-if="unit"> {{ unit }}</span></span>
      </div>
      <div class="a-bars__track" aria-hidden="true">
        <div class="a-bars__fill" :style="{ width: `${Math.max(2, (item.value / max) * 100)}%`, background: color, opacity: 1 - index * 0.12 }" />
      </div>
    </li>
  </ol>
  <p v-else class="a-bars__empty">{{ empty }}</p>
</template>

<style scoped>
.a-bars {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.a-bars__row {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  font-size: 0.85rem;
}

.a-bars__rank {
  width: 1rem;
  color: var(--a-muted);
  font-size: 0.75rem;
}

.a-bars__label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--a-text);
  text-decoration: none;
}

a.a-bars__label:hover {
  color: var(--a-accent-text);
}

.a-bars__value {
  color: var(--a-text-2);
  font-weight: 600;
}

.a-bars__track {
  height: 0.4rem;
  margin: 0.4rem 0 0 1.6rem;
  border-radius: 999px;
  background: var(--a-surface-2);
  overflow: hidden;
}

.a-bars__fill {
  height: 100%;
  border-radius: 999px;
  transition: width 500ms cubic-bezier(0.16, 1, 0.3, 1);
}

.a-bars__empty {
  margin: 0;
  font-size: 0.85rem;
  color: var(--a-muted);
}
</style>

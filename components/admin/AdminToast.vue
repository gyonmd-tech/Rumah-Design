<script setup lang="ts">
import AdminIcon from '~/components/admin/AdminIcon.vue'

const { toasts, dismiss } = useToast()

const icons = { success: 'check-circle', error: 'alert', warning: 'alert', info: 'sparkles' } as const
</script>

<template>
  <div class="at" aria-live="polite" aria-atomic="false">
    <TransitionGroup name="at">
      <div v-for="toast in toasts" :key="toast.id" :class="['at__item', `is-${toast.type}`]" :role="toast.type === 'error' ? 'alert' : 'status'">
        <AdminIcon :name="icons[toast.type]" size="16" class="at__icon" />
        <div class="at__text">
          <p v-if="toast.title" class="at__title">{{ toast.title }}</p>
          <p class="at__msg">{{ toast.message }}</p>
        </div>
        <button type="button" class="at__close" aria-label="Tutup notifikasi" @click="dismiss(toast.id)">
          <AdminIcon name="close" size="14" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.at {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 80;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  width: min(24rem, calc(100vw - 2rem));
  pointer-events: none;
}

.at__item {
  --ic: var(--a-accent);
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
  padding: 0.8rem 0.6rem 0.8rem 0.9rem;
  border: 1px solid var(--a-border-strong);
  border-radius: 0.9rem;
  background: var(--a-surface);
  box-shadow: 0 18px 40px -16px rgb(0 0 0 / 0.45);
  pointer-events: auto;
}

.at__item.is-success { --ic: var(--a-cyan); }
.at__item.is-error { --ic: var(--a-rose); }
.at__item.is-warning { --ic: var(--a-amber); }

.at__icon {
  flex: none;
  margin-top: 0.1rem;
  color: var(--ic);
}

.at__text {
  flex: 1;
  min-width: 0;
}

.at__title {
  margin: 0 0 0.1rem;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--a-text);
}

.at__msg {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 0.84rem;
  line-height: 1.45;
  color: var(--a-text-2);
}

.at__close {
  display: grid;
  flex: none;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border: 0;
  border-radius: 0.5rem;
  background: transparent;
  color: var(--a-muted);
  cursor: pointer;
}

.at__close:hover {
  background: var(--a-surface-2);
  color: var(--a-text);
}

.at-enter-active,
.at-leave-active {
  transition: opacity 200ms ease, transform 200ms ease;
}

.at-enter-from,
.at-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>

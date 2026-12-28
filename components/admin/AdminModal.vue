<script setup lang="ts">
import AdminIcon from '~/components/admin/AdminIcon.vue'
const props = withDefaults(
  defineProps<{
    show: boolean
    title: string
    message: string
    confirmLabel?: string
    cancelLabel?: string
    danger?: boolean
    busy?: boolean
  }>(),
  {
    confirmLabel: 'Konfirmasi',
    cancelLabel: 'Batal',
    danger: false,
    busy: false,
  },
)

const { theme } = useAdminTheme()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.show && !props.busy) {
    emit('cancel')
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="am">
      <div
        v-if="show"
        class="a-scope am"
        :data-theme="theme"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="am-title"
        aria-describedby="am-message"
        @click.self="!busy && emit('cancel')"
      >
        <div class="am__panel">
          <div class="am__body">
            <span :class="['am__icon', { 'is-danger': danger }]" aria-hidden="true">
              <AdminIcon :name="danger ? 'trash' : 'alert'" size="17" />
            </span>
            <div class="am__text">
              <h2 id="am-title" class="am__title">{{ title }}</h2>
              <p id="am-message" class="am__message">{{ message }}</p>
            </div>
          </div>
          <div class="am__actions">
            <button type="button" class="a-btn a-btn--ghost" :disabled="busy" @click="emit('cancel')">
              {{ cancelLabel }}
            </button>
            <button
              type="button"
              :class="['a-btn', danger ? 'a-btn--danger' : 'a-btn--primary']"
              :disabled="busy"
              @click="emit('confirm')"
            >
              {{ busy ? 'Memproses…' : confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.am {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(5 7 15 / 0.6);
  backdrop-filter: blur(6px);
}

.am__panel {
  width: 100%;
  max-width: 28rem;
  overflow: hidden;
  border: 1px solid var(--a-border-strong);
  border-radius: 1rem;
  background: var(--a-surface);
  box-shadow: 0 30px 80px -20px rgb(0 0 0 / 0.55);
}

.am__body {
  display: flex;
  gap: 0.9rem;
  padding: 1.35rem 1.35rem 1.1rem;
}

.am__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 0.75rem;
  background: var(--a-accent-soft);
  color: var(--a-accent-text);
}

.am__icon.is-danger {
  background: var(--a-rose-soft);
  color: var(--a-rose-text);
}

.am__text {
  min-width: 0;
}

.am__title {
  margin: 0.1rem 0 0;
  overflow-wrap: anywhere;
  font-size: 1.05rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--a-text);
}

.am__message {
  margin: 0.4rem 0 0;
  font-size: 0.88rem;
  line-height: 1.55;
  color: var(--a-text-2);
}

.am__actions {
  display: flex;
  flex-wrap: wrap-reverse;
  justify-content: flex-end;
  gap: 0.5rem;
  padding: 0.85rem 1.1rem;
  border-top: 1px solid var(--a-border);
  background: var(--a-surface-2);
}

.am-enter-active,
.am-leave-active {
  transition: opacity 160ms ease;
}

.am-enter-from,
.am-leave-to {
  opacity: 0;
}
</style>

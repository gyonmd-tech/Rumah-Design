<script setup lang="ts">
/**
 * Honest landing page for a catalog that has routes but no published entries
 * yet (Produk, Program). Category links work and filter the page; every view
 * says plainly that nothing has been released, and points somewhere useful.
 */
const props = defineProps<{
  kicker: string
  title: string
  accent: string
  intro: string
  basePath: string
  allLabel: string
  noun: string
  categories: ReadonlyArray<{ slug: string, label: string }>
}>()

const route = useRoute()
const active = computed(() => props.categories.find(item => item.slug === route.query.kategori) ?? null)

const root = ref<HTMLElement | null>(null)
useSiteMotion(root)
</script>

<template>
  <main id="main" ref="root" class="upcoming">
    <header class="upcoming__hero wrap">
      <p class="kicker" data-reveal>
        {{ kicker }}
      </p>
      <h1 class="title-xxl" data-reveal="chars">
        {{ title }} <span class="alt">{{ accent }}</span>
      </h1>
      <p class="p-m upcoming__intro" data-reveal>
        {{ intro }}
      </p>
    </header>

    <section class="upcoming__body wrap" aria-labelledby="upcoming-state">
      <nav class="upcoming__cats" :aria-label="`Kategori ${noun}`">
        <NuxtLink :to="basePath" class="upcoming__cat" :aria-current="!active ? 'page' : undefined">
          {{ allLabel }}
        </NuxtLink>
        <NuxtLink
          v-for="item in categories"
          :key="item.slug"
          :to="`${basePath}?kategori=${item.slug}`"
          class="upcoming__cat"
          :aria-current="active?.slug === item.slug ? 'page' : undefined"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>

      <div class="upcoming__state">
        <span class="label upcoming__tag">Belum dirilis</span>
        <h2 id="upcoming-state" class="title-m">
          <template v-if="active">
            Belum ada {{ noun }} <span class="alt">{{ active.label }}.</span>
          </template>
          <template v-else>
            Belum ada {{ noun }} <span class="alt">yang dipublikasikan.</span>
          </template>
        </h2>
        <p class="p-m muted">
          Halaman ini akan menampilkan {{ noun }} setelah benar-benar tersedia. Sambil menunggu, Anda bisa menjelajahi karya yang sudah dirilis atau mengajak saya berkolaborasi.
        </p>
        <div class="upcoming__actions">
          <SiteButton label="Jelajahi karya" to="/karya" variant="ink" />
          <SiteButton label="Ajak kolaborasi" to="/kolaborasi" variant="pink" />
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.upcoming__hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(1.25 * var(--u));
  padding-top: calc(11 * var(--u));
  padding-bottom: calc(3 * var(--u));
  text-align: center;
}

.upcoming__intro {
  max-width: 52ch;
}

.upcoming__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(3 * var(--u));
  padding-bottom: var(--section-y);
}

.upcoming__cats {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: calc(0.5 * var(--u));
}

.upcoming__cat {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 calc(0.9 * var(--u));
  border: 2px solid var(--c-ink);
  font-size: var(--fs-p-s);
  font-weight: 700;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.upcoming__cat:hover {
  background: var(--c-paper-deep);
}

.upcoming__cat[aria-current='page'] {
  background: var(--c-ink);
  color: var(--c-paper);
}

.upcoming__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--u);
  width: 100%;
  max-width: 52rem;
  padding: calc(3 * var(--u)) calc(2 * var(--u));
  border: 2px dashed var(--c-line);
  text-align: center;
}

.upcoming__tag {
  padding: calc(0.3 * var(--u)) calc(0.6 * var(--u));
  background: var(--c-cyan);
}

.upcoming__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: calc(0.75 * var(--u));
}
</style>

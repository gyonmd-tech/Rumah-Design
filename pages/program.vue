<script setup lang="ts">
import { PROGRAM_CATEGORIES } from '~/utils/navigation'

usePortfolioPageSeo({
  title: 'Program & Inisiatif',
  description: 'Program dan inisiatif kreatif Hygione Darriyan: proyek independen, open source, serta eksperimen dan riset. Belum ada program yang dipublikasikan.',
  path: '/program',
})
// No program is published yet: keep the empty listing out of search results.
useSeoMeta({ robots: 'noindex, follow' })
</script>

<template>
  <SiteUpcomingCatalog
    kicker="Program & inisiatif"
    title="Program"
    accent="kreatif."
    intro="Di sini nantinya tercatat inisiatif kreatif, proyek independen, kontribusi open source, serta eksperimen dan riset yang saya jalankan. Belum ada program yang dipublikasikan."
    base-path="/program"
    all-label="Semua program"
    noun="program"
    :categories="PROGRAM_CATEGORIES"
  />
</template>

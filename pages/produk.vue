<script setup lang="ts">
import { PRODUCT_CATEGORIES } from '~/utils/navigation'

usePortfolioPageSeo({
  title: 'Produk Digital',
  description: 'Katalog produk digital Hygione Darriyan: template website, aset desain, resource kreator, dan digital tools. Belum ada produk yang dirilis.',
  path: '/produk',
})
// Nothing is for sale yet: keep the empty catalog out of search results.
useSeoMeta({ robots: 'noindex, follow' })
</script>

<template>
  <SiteUpcomingCatalog
    kicker="Produk digital"
    title="Produk"
    accent="digital."
    intro="Ruang ini disiapkan untuk template website, aset desain, resource kreator, dan digital tools buatan saya. Saat ini belum ada produk yang dirilis atau dijual."
    base-path="/produk"
    all-label="Semua produk"
    noun="produk"
    :categories="PRODUCT_CATEGORIES"
  />
</template>

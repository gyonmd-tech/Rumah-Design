import { describe, expect, it } from 'vitest'
import { NAV_GROUPS, projectInDiscipline, findDiscipline, resolveNavPreview, resolveNavRoute } from '../utils/navigation'
import type { ProjectSummary } from '../types/database.types'

const project = (over: Partial<ProjectSummary>): ProjectSummary => ({
  id: '1', title: 'Pundi', slug: 'pundi', category: 'web-app', style_tags: [], tech_stack: [], thumbnail_url: '', preview_media_url: null, live_url: 'https://pundi.test', seo_description: null, ...over,
})

describe('navigation config', () => {
  it('keeps the approved group order and submenu counts', () => {
    expect(NAV_GROUPS.map(group => group.id)).toEqual(['karya', 'produk', 'layanan', 'program', 'tentang'])
    expect(NAV_GROUPS.map(group => group.items.length)).toEqual([6, 6, 6, 5, 5])
  })

  it('opens every group with a link to its landing page', () => {
    for (const group of NAV_GROUPS) expect(group.items[0].to).toBe(group.to)
  })

  it('uses unique item ids', () => {
    const ids = NAV_GROUPS.flatMap(group => group.items.map(item => item.id))
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('resolveNavRoute', () => {
  it('maps karya filters, including legacy categories, to their discipline', () => {
    expect(resolveNavRoute('/karya')).toMatchObject({ group: 'karya', item: 'karya:semua' })
    expect(resolveNavRoute('/karya/branding').item).toBe('karya:branding')
    expect(resolveNavRoute('/karya/web-app/', { jenis: 'dashboard' }).item).toBe('karya:web-app')
    expect(resolveNavRoute('/karya', { kategori: 'eksperimen' }).item).toBe('karya:eksperimen')
    expect(resolveNavRoute('/karya', { kategori: 'dashboard' }).item).toBe('karya:web-app')
    expect(resolveNavRoute('/karya', { jenis: 'ai-tool' }).item).toBe('karya:eksperimen')
  })

  it('keeps project detail pages under Karya without claiming an item', () => {
    expect(resolveNavRoute('/project/pundi')).toEqual({ group: 'karya', item: null, collab: false })
  })

  it('places service detail pages and the process page under Layanan', () => {
    expect(resolveNavRoute('/layanan/ui-ux-design').item).toBe('layanan:design-branding')
    expect(resolveNavRoute('/layanan/fullstack-development').item).toBe('layanan:technology-development')
    expect(resolveNavRoute('/proses')).toMatchObject({ group: 'layanan', item: 'layanan:proses' })
    expect(resolveNavRoute('/layanan', { kategori: 'media-content' }).item).toBe('layanan:media-content')
  })

  it('reads About anchors from the hash', () => {
    expect(resolveNavRoute('/about').item).toBe('tentang:profil')
    expect(resolveNavRoute('/about', {}, '#cv').item).toBe('tentang:cv')
    expect(resolveNavRoute('/about', {}, '#unknown').item).toBe('tentang:profil')
  })

  it('marks Kolaborasi, and the legacy contact page, as the CTA route', () => {
    expect(resolveNavRoute('/kolaborasi').collab).toBe(true)
    expect(resolveNavRoute('/contact').collab).toBe(true)
    expect(resolveNavRoute('/')).toEqual({ group: null, item: null, collab: false })
  })

  it('ignores unknown category slugs', () => {
    expect(resolveNavRoute('/produk', { kategori: 'nope' }).item).toBe('produk:semua')
    expect(resolveNavRoute('/program', { kategori: 'open-source' }).item).toBe('program:open-source')
  })
})

describe('disciplines and previews', () => {
  it('matches projects by category or by style tag', () => {
    const eksperimen = findDiscipline('eksperimen')!
    expect(projectInDiscipline(project({ category: 'ai-tool' }), eksperimen)).toBe(true)
    expect(projectInDiscipline(project({ category: 'web-app', style_tags: ['3D / Interactive'] }), eksperimen)).toBe(true)
    expect(projectInDiscipline(project({ category: 'dashboard' }), eksperimen)).toBe(false)
  })

  it('only previews real assets and says so when a category is empty', () => {
    const karya = NAV_GROUPS[0]
    const projects = [project({ thumbnail_url: 'https://x.test/a.webp' })]
    expect(resolveNavPreview(karya.items[1], projects)).toMatchObject({ image: 'https://x.test/a.webp' })
    expect(resolveNavPreview(karya.items[4], projects)).toEqual({ image: null, alt: '', caption: 'Belum ada karya di kategori ini' })
  })
})

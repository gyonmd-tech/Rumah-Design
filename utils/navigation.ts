/**
 * Single source of truth for the public navigation (desktop canvas, mobile
 * overlay and footer). Renderers differ; the data and the route matching do not.
 */
import type { ProjectCategory, ProjectSummary } from '~/types/database.types'
import { SERVICES, SERVICE_CATEGORIES } from './portfolio-content'

/* ---------- Karya: parent disciplines over the existing project taxonomy ---------- */

export interface WorkDiscipline {
  slug: string
  label: string
  /** Existing `projects.category` values that belong to this discipline. */
  categories: readonly ProjectCategory[]
  /** Existing style tags that also place a project here (multi-discipline work). */
  styleTags: readonly string[]
}

export const WORK_DISCIPLINES: readonly WorkDiscipline[] = [
  {
    slug: 'web-app',
    label: 'Web & App',
    categories: ['landing-page', 'web-app', 'dashboard', 'portfolio', 'e-commerce', 'blog-editorial', 'saas', 'productivity', 'mobile-app'],
    styleTags: [],
  },
  { slug: 'uiux-visual', label: 'UI/UX & Visual', categories: [], styleTags: [] },
  { slug: 'video-animasi', label: 'Video & Animasi', categories: [], styleTags: [] },
  { slug: 'branding', label: 'Branding', categories: [], styleTags: [] },
  {
    slug: 'eksperimen',
    label: 'Eksperimen',
    categories: ['experimental', 'ai-tool', 'game-interactive'],
    styleTags: ['Experimental', '3D / Interactive'],
  },
]

export function findDiscipline(slug: string | null | undefined) {
  return WORK_DISCIPLINES.find(item => item.slug === slug) ?? null
}

export function projectInDiscipline(project: Pick<ProjectSummary, 'category' | 'style_tags'>, discipline: WorkDiscipline) {
  return discipline.categories.includes(project.category)
    || (project.style_tags ?? []).some(tag => discipline.styleTags.includes(tag))
}

/** The discipline a legacy category filter (e.g. `dashboard`) now lives under. */
export function disciplineOfCategory(category: string) {
  return WORK_DISCIPLINES.find(item => (item.categories as readonly string[]).includes(category)) ?? null
}

/* ---------- Produk & Program: routes exist, catalogs are still empty ---------- */

export const PRODUCT_CATEGORIES = [
  { slug: 'website-templates', label: 'Website Templates' },
  { slug: 'design-assets', label: 'Design Assets' },
  { slug: 'creator-resources', label: 'Creator Resources' },
  { slug: 'digital-tools', label: 'Digital Tools' },
  { slug: 'free-resources', label: 'Free Resources' },
] as const

export const PROGRAM_CATEGORIES = [
  { slug: 'creative-initiatives', label: 'Creative Initiatives' },
  { slug: 'independent-projects', label: 'Proyek independen' },
  { slug: 'open-source', label: 'Open Source' },
  { slug: 'eksperimen-riset', label: 'Eksperimen & Riset' },
] as const

/* ---------- Tentang anchors ---------- */

export const ABOUT_ANCHORS = ['profil', 'keahlian', 'pengalaman', 'perjalanan', 'cv'] as const
export type AboutAnchor = typeof ABOUT_ANCHORS[number]

/* ---------- Navigation groups ---------- */

export type NavGroupId = 'karya' | 'produk' | 'layanan' | 'program' | 'tentang'

/** How a submenu label is set: editorial serif italic or heavy grotesk. */
export type NavVariant = 'serif' | 'sans'

export type NavPreview =
  | { kind: 'work', discipline: string | null }
  | { kind: 'services', category: string | null }
  | { kind: 'image', src: string, alt: string }
  | { kind: 'none', caption: string }

export interface NavItem {
  id: string
  label: string
  to: string
  variant: NavVariant
  preview: NavPreview
}

export interface NavGroup {
  id: NavGroupId
  label: string
  /** Display title in the canvas, e.g. "Karya." */
  title: string
  /** One honest line of context under the title. */
  blurb: string
  /** The group's landing page; the first item links to it. */
  to: string
  items: readonly NavItem[]
}

const alternate = (index: number): NavVariant => (index % 2 === 0 ? 'serif' : 'sans')

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: 'karya',
    blurb: 'Karya multidisiplin yang bisa dilihat, dicoba, dan ditelusuri.',
    label: 'Karya',
    title: 'Karya',
    to: '/karya',
    items: [
      { id: 'karya:semua', label: 'Semua karya', to: '/karya', variant: 'serif', preview: { kind: 'work', discipline: null } },
      ...WORK_DISCIPLINES.map((item, index) => ({
        id: `karya:${item.slug}`,
        label: item.label,
        to: `/karya/${item.slug}`,
        variant: alternate(index + 1),
        preview: { kind: 'work', discipline: item.slug } as const,
      })),
    ],
  },
  {
    id: 'produk',
    blurb: 'Produk digital buatan sendiri. Belum ada yang dirilis.',
    label: 'Produk',
    title: 'Produk',
    to: '/produk',
    items: [
      { id: 'produk:semua', label: 'Semua produk', to: '/produk', variant: 'serif', preview: { kind: 'none', caption: 'Belum ada produk yang dirilis' } },
      ...PRODUCT_CATEGORIES.map((item, index) => ({
        id: `produk:${item.slug}`,
        label: item.label,
        to: `/produk?kategori=${item.slug}`,
        variant: alternate(index + 1),
        preview: { kind: 'none', caption: `Belum ada produk ${item.label}` } as const,
      })),
    ],
  },
  {
    id: 'layanan',
    blurb: 'Desain dan pengembangan, dari brief hingga serah terima.',
    label: 'Layanan',
    title: 'Layanan',
    to: '/layanan',
    items: [
      { id: 'layanan:semua', label: 'Semua layanan', to: '/layanan', variant: 'serif', preview: { kind: 'services', category: null } },
      ...SERVICE_CATEGORIES.map((item, index) => ({
        id: `layanan:${item.slug}`,
        label: item.label,
        to: `/layanan?kategori=${item.slug}`,
        variant: alternate(index + 1),
        preview: { kind: 'services', category: item.slug } as const,
      })),
      { id: 'layanan:proses', label: 'Proses pengerjaan', to: '/proses', variant: 'sans', preview: { kind: 'none', caption: 'Dari brief hingga serah terima' } },
    ],
  },
  {
    id: 'program',
    blurb: 'Inisiatif, proyek independen, dan eksperimen.',
    label: 'Program',
    title: 'Program',
    to: '/program',
    items: [
      { id: 'program:semua', label: 'Semua program', to: '/program', variant: 'serif', preview: { kind: 'none', caption: 'Belum ada program yang dipublikasikan' } },
      ...PROGRAM_CATEGORIES.map((item, index) => ({
        id: `program:${item.slug}`,
        label: item.label,
        to: `/program?kategori=${item.slug}`,
        variant: alternate(index + 1),
        preview: { kind: 'none', caption: `Belum ada program ${item.label}` } as const,
      })),
    ],
  },
  {
    id: 'tentang',
    blurb: 'Siapa saya, apa yang saya kuasai, dan perjalanannya.',
    label: 'Tentang',
    title: 'Tentang',
    to: '/about',
    items: [
      { id: 'tentang:profil', label: 'Profil', to: '/about', variant: 'serif', preview: { kind: 'image', src: '/images/hero-profile-640.webp', alt: 'Potret Hygione Darriyan' } },
      { id: 'tentang:keahlian', label: 'Keahlian', to: '/about#keahlian', variant: 'sans', preview: { kind: 'none', caption: 'Desain, kode, AI, dan operasional' } },
      { id: 'tentang:pengalaman', label: 'Pengalaman', to: '/about#pengalaman', variant: 'serif', preview: { kind: 'none', caption: 'Pendidikan, pekerjaan, dan karya utama' } },
      { id: 'tentang:perjalanan', label: 'Perjalanan kreatif', to: '/about#perjalanan', variant: 'sans', preview: { kind: 'image', src: '/images/hero-profile-640.webp', alt: 'Potret Hygione Darriyan' } },
      { id: 'tentang:cv', label: 'CV & Resume', to: '/about#cv', variant: 'serif', preview: { kind: 'none', caption: 'Tersedia atas permintaan' } },
    ],
  },
]

export const COLLAB_LINK = { label: 'Kolaborasi', to: '/kolaborasi' } as const

export function findGroup(id: NavGroupId | null | undefined) {
  return NAV_GROUPS.find(group => group.id === id) ?? null
}

/* ---------- Route matching ---------- */

export interface NavRouteState {
  group: NavGroupId | null
  item: string | null
  /** The Kolaborasi CTA is the current page. */
  collab: boolean
}

type QueryValue = string | null | Array<string | null> | undefined

function first(value: QueryValue) {
  return typeof value === 'string' ? value : Array.isArray(value) && typeof value[0] === 'string' ? value[0] : ''
}

function within(path: string, base: string) {
  return path === base || path.startsWith(`${base}/`)
}

/**
 * Which group and submenu item the current URL belongs to. Hover and open
 * state never feed into this: it only reads path, query and hash.
 */
export function resolveNavRoute(path: string, query: Record<string, QueryValue> = {}, hash = ''): NavRouteState {
  const clean = path.replace(/\/+$/, '') || '/'
  const kategori = first(query.kategori)
  const none: NavRouteState = { group: null, item: null, collab: false }

  if (within(clean, '/kolaborasi') || within(clean, '/contact')) return { ...none, collab: true }

  if (within(clean, '/karya')) {
    const jenis = first(query.jenis)
    const discipline = findDiscipline(clean.split('/')[2]) ?? findDiscipline(kategori) ?? disciplineOfCategory(jenis || kategori)
    return { ...none, group: 'karya', item: discipline ? `karya:${discipline.slug}` : 'karya:semua' }
  }
  if (within(clean, '/project')) return { ...none, group: 'karya' }

  if (within(clean, '/produk')) {
    const match = PRODUCT_CATEGORIES.find(item => item.slug === kategori)
    return { ...none, group: 'produk', item: match ? `produk:${match.slug}` : clean === '/produk' ? 'produk:semua' : null }
  }

  if (clean === '/proses') return { ...none, group: 'layanan', item: 'layanan:proses' }
  if (within(clean, '/layanan')) {
    const slug = clean.split('/')[2]
    const service = slug ? SERVICES.find(item => item.slug === slug) : null
    const category = service?.category ?? SERVICE_CATEGORIES.find(item => item.slug === kategori)?.slug
    return { ...none, group: 'layanan', item: category ? `layanan:${category}` : slug ? null : 'layanan:semua' }
  }

  if (within(clean, '/program')) {
    const match = PROGRAM_CATEGORIES.find(item => item.slug === kategori)
    return { ...none, group: 'program', item: match ? `program:${match.slug}` : clean === '/program' ? 'program:semua' : null }
  }

  if (clean === '/about') {
    const anchor = hash.replace(/^#/, '')
    const known = (ABOUT_ANCHORS as readonly string[]).includes(anchor) && anchor !== 'profil'
    return { ...none, group: 'tentang', item: known ? `tentang:${anchor}` : 'tentang:profil' }
  }

  return none
}

/* ---------- Preview resolution (real assets only) ---------- */

export interface NavPreviewContent {
  image: string | null
  alt: string
  caption: string
}

export function resolveNavPreview(item: NavItem, projects: readonly ProjectSummary[]): NavPreviewContent {
  const preview = item.preview
  if (preview.kind === 'image') return { image: preview.src, alt: preview.alt, caption: item.label }

  if (preview.kind === 'work') {
    const discipline = findDiscipline(preview.discipline)
    const list = discipline ? projects.filter(project => projectInDiscipline(project, discipline)) : projects
    const cover = list.find(project => project.thumbnail_url)
    return {
      image: cover?.thumbnail_url ?? null,
      alt: cover ? `Pratinjau ${cover.title}` : '',
      caption: list.length ? `${list.length} karya${cover ? ` · ${cover.title}` : ''}` : 'Belum ada karya di kategori ini',
    }
  }

  if (preview.kind === 'services') {
    const services = SERVICES.filter(service => !preview.category || service.category === preview.category)
    const slugs = services.flatMap(service => service.projectSlugs as readonly string[])
    const cover = slugs.map(slug => projects.find(project => project.slug === slug)).find(project => project?.thumbnail_url)
    return {
      image: cover?.thumbnail_url ?? null,
      alt: cover ? `Pratinjau ${cover.title}` : '',
      caption: services.length ? `${services.length} layanan · ${services.map(service => service.name).join(', ')}` : 'Layanan sedang disiapkan',
    }
  }

  return { image: null, alt: '', caption: preview.caption }
}

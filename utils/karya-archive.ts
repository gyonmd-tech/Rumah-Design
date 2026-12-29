/**
 * Lemari arsip: the Karya pages present each work discipline as a folder
 * (map) in a filing cabinet and each project as a file (berkas) inside it.
 * Data comes from the existing taxonomy in `navigation.ts`; this module adds
 * only presentation (colors, copy for empty folders) and pure helpers.
 */
import type { ProjectSummary } from '~/types/database.types'
import { WORK_DISCIPLINES, projectInDiscipline, type WorkDiscipline } from './navigation'
import { slugify } from './project'

export type SlotIcon = 'layout' | 'cursor' | 'circles' | 'play' | 'wave' | 'film' | 'mark' | 'palette' | 'book'

export interface ArchiveFolderStyle {
  color: string
  description: string
  /** What the folder will hold, shown as dashed slots while it is empty. */
  slots: ReadonlyArray<{ icon: SlotIcon, title: string, body: string }>
}

export const ARCHIVE_FOLDERS: Record<string, ArchiveFolderStyle> = {
  'web-app': {
    color: '#f2c14e',
    description: 'Website, aplikasi web, dashboard, dan toko online, dari desain antarmuka sampai fullstack.',
    slots: [],
  },
  'uiux-visual': {
    color: '#9ad1d4',
    description: 'Riset, alur pengguna, wireframe, dan desain antarmuka yang berdiri sendiri, tanpa harus dibangun menjadi aplikasi.',
    slots: [
      { icon: 'layout', title: 'Desain antarmuka', body: 'Layar aplikasi dan website yang dirancang dari riset sampai desain akhir.' },
      { icon: 'cursor', title: 'Alur & prototipe', body: 'Alur pengguna, wireframe, dan prototipe yang bisa diklik.' },
      { icon: 'circles', title: 'Sistem visual', body: 'Komponen, warna, dan tipografi yang menyatukan sebuah produk.' },
    ],
  },
  'video-animasi': {
    color: '#f4a89e',
    description: 'Motion, video promosi, dan animasi antarmuka.',
    slots: [
      { icon: 'play', title: 'Video promosi', body: 'Video pendek untuk memperkenalkan produk atau layanan.' },
      { icon: 'wave', title: 'Animasi antarmuka', body: 'Gerak mikro dan transisi yang membuat antarmuka terasa hidup.' },
      { icon: 'film', title: 'Motion graphic', body: 'Grafis bergerak untuk konten dan presentasi.' },
    ],
  },
  branding: {
    color: '#c3c3ff',
    description: 'Identitas visual: logo, warna, tipografi, dan panduan merek.',
    slots: [
      { icon: 'mark', title: 'Logo & tanda', body: 'Logo utama, variasi, dan ikon merek.' },
      { icon: 'palette', title: 'Warna & tipografi', body: 'Palet warna dan pasangan huruf yang konsisten.' },
      { icon: 'book', title: 'Panduan merek', body: 'Aturan pemakaian identitas di berbagai media.' },
    ],
  },
  eksperimen: {
    color: '#c5e063',
    description: 'Tempat mencoba hal yang belum biasa: WebGL, shader, dan format tulisan baru.',
    slots: [],
  },
}

export const PAPER_SHEET = '#fbfcfd'
export const DOT_COLORS = ['#f2c14e', '#9ad1d4', '#f4a89e', '#c3c3ff', '#c5e063', '#ffe27a', '#e4572e', '#7fb7e8', '#f7b0d0'] as const
export const TAPE_COLORS = ['rgba(228,87,46,0.5)', 'rgba(154,209,212,0.75)', 'rgba(195,195,255,0.8)', 'rgba(197,224,99,0.8)'] as const

export interface ArchiveFolder extends WorkDiscipline, ArchiveFolderStyle {
  /** 1-based position in the cabinet, zero padded ("01"). */
  no: string
  files: ProjectSummary[]
}

export function folderStyle(slug: string): ArchiveFolderStyle {
  return ARCHIVE_FOLDERS[slug] ?? { color: '#eef2f6', description: '', slots: [] }
}

export function pad(value: number) {
  return String(value).padStart(2, '0')
}

/** Every discipline as a folder with its published projects, in cabinet order. */
export function buildFolders(projects: readonly ProjectSummary[]): ArchiveFolder[] {
  return WORK_DISCIPLINES.map((discipline, index) => ({
    ...discipline,
    ...folderStyle(discipline.slug),
    no: pad(index + 1),
    files: projects.filter(project => projectInDiscipline(project, discipline)),
  }))
}

/** "pianAxis — Creative Disruptor" → name + subtitle; plain titles keep no subtitle. */
export function splitTitle(title: string) {
  const [name, ...rest] = title.split(/\s+[—–]\s+/)
  return { name: name.trim(), sub: rest.join(' — ').trim() }
}

/** Stable color for a tag, so the same tag wears the same dot everywhere. */
export function tagColor(tag: string) {
  const sum = [...tag].reduce((total, char) => total + char.charCodeAt(0), 0)
  return DOT_COLORS[sum % DOT_COLORS.length]
}

export function cycle<T>(list: readonly T[], index: number) {
  return list[((index % list.length) + list.length) % list.length]
}

export interface CaseSection {
  id: string
  title: string
  html: string
}

/**
 * Splits sanitized case-study HTML at its `<h2>` headings so each part gets
 * its own tab and section. Text before the first heading becomes "Ringkasan".
 * Splitting only at top-level headings keeps every chunk well formed.
 */
export function splitCaseStudy(html: string): CaseSection[] {
  const parts = html.split(/<h2[^>]*>([\s\S]*?)<\/h2>/i)
  const sections: CaseSection[] = []
  const used = new Set<string>()
  const add = (title: string, body: string) => {
    if (!body.trim() && !title) return
    let id = `bagian-${slugify(title) || 'isi'}`
    while (used.has(id)) id += '-2'
    used.add(id)
    sections.push({ id, title, html: body.trim() })
  }
  if (parts[0].replace(/<[^>]*>/g, '').trim()) add('Ringkasan', parts[0])
  for (let index = 1; index < parts.length; index += 2) {
    const title = parts[index].replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim()
    add(title || 'Catatan', parts[index + 1] ?? '')
  }
  return sections
}

import { describe, expect, it } from 'vitest'
import { buildFolders, splitCaseStudy, splitTitle, tagColor } from '~/utils/karya-archive'
import type { ProjectSummary } from '~/types/database.types'

const project = (slug: string, category: ProjectSummary['category'], style_tags: string[] = []): ProjectSummary => ({
  id: slug,
  title: slug,
  slug,
  category,
  style_tags,
  tech_stack: [],
  thumbnail_url: `https://x.test/${slug}.webp`,
  preview_media_url: null,
  live_url: `https://${slug}.test`,
  seo_description: null,
})

describe('karya archive', () => {
  it('files projects into every discipline folder, in cabinet order', () => {
    const folders = buildFolders([project('a', 'web-app'), project('b', 'portfolio', ['Experimental']), project('c', 'ai-tool')])
    expect(folders.map(folder => folder.no)).toEqual(['01', '02', '03', '04', '05'])
    expect(folders[0].files.map(item => item.slug)).toEqual(['a', 'b'])
    expect(folders[3].files).toEqual([])
    expect(folders[4].files.map(item => item.slug)).toEqual(['b', 'c'])
  })

  it('splits a title into a name and a subtitle', () => {
    expect(splitTitle('pianAxis — Creative Disruptor')).toEqual({ name: 'pianAxis', sub: 'Creative Disruptor' })
    expect(splitTitle('Zetta Street')).toEqual({ name: 'Zetta Street', sub: '' })
  })

  it('gives a tag the same color every time', () => {
    expect(tagColor('Editorial')).toBe(tagColor('Editorial'))
  })

  it('splits the case study at its h2 headings', () => {
    const sections = splitCaseStudy('<p>Pembuka</p><h2 id="x">Masalah</h2><p>A</p><h2>Hasil &amp; dampak</h2><ul><li>B</li></ul>')
    expect(sections.map(item => [item.id, item.title])).toEqual([
      ['bagian-ringkasan', 'Ringkasan'],
      ['bagian-masalah', 'Masalah'],
      ['bagian-hasil-dampak', 'Hasil & dampak'],
    ])
    expect(sections[2].html).toBe('<ul><li>B</li></ul>')
    expect(splitCaseStudy('<p>Tanpa judul</p>')).toEqual([{ id: 'bagian-ringkasan', title: 'Ringkasan', html: '<p>Tanpa judul</p>' }])
  })
})

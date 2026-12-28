export type AdminTheme = 'dark' | 'light'

const STORAGE_KEY = 'admin-theme'

function storedTheme(): AdminTheme {
  if (!import.meta.client) return 'dark'
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' ? 'light' : 'dark'
  }
  catch {
    return 'dark'
  }
}

/** Studio theme: Midnight (dark, default) or Paper (light), remembered per browser. */
export function useAdminTheme() {
  const theme = useState<AdminTheme>('admin-theme', storedTheme)

  function toggleTheme() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    try {
      localStorage.setItem(STORAGE_KEY, theme.value)
    }
    catch {
      // Not persisted (private mode); the toggle still applies for this visit.
    }
  }

  return { theme, toggleTheme }
}

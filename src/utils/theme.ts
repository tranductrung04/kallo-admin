export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'kallo_theme';

export function resolveInitialTheme(stored: string | null | undefined): ThemeMode {
  return stored === 'light' ? 'light' : 'dark';
}

export function getNextTheme(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

export function applyThemeToDocument(theme: ThemeMode, root: HTMLElement | null): void {
  if (!root) return;
  if (theme === 'dark') {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
}

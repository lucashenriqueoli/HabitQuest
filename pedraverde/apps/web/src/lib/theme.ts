export type Theme = 'light' | 'dark';

/** Tema escolhido; sem escolha, vale o do aparelho. */
export const currentTheme = (): Theme =>
  (document.documentElement.dataset.theme as Theme | undefined) ??
  (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // Sem armazenamento (ex.: modo restrito), o tema vale só até recarregar.
  }
}

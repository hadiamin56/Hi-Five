import type { Site } from '@hifive/contracts';
/** Maps admin-editable theme to CSS custom properties (applied on :root at build and in preview). */
export const themeVars = (t: Site['theme']): Record<string, string> => ({
  '--color-primary': t.primary, '--color-accent': t.accent, '--color-cream': t.cream, '--color-ink': t.ink,
});

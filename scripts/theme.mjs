// One palette for every generated asset. Space theme: deep navy, cyan and violet, soft glow.
export const themes = {
  dark: {
    bg: '#0B1020', bg2: '#131A33', surface: '#111833', border: '#243056',
    text: '#E6EDF7', muted: '#8B9BB8', cyan: '#22D3EE', violet: '#A78BFA',
    star: '#E6EDF7', glow: 0.9,
  },
  light: {
    bg: '#F5F7FB', bg2: '#E9EEF8', surface: '#FFFFFF', border: '#D5DEEE',
    text: '#0B1020', muted: '#51607A', cyan: '#0891B2', violet: '#7C3AED',
    star: '#51607A', glow: 0.35,
  },
};

// SVGs shown through <img> cannot load web fonts, so these stacks fall back to system fonts.
export const fonts = {
  sans: "'Space Grotesk','Segoe UI',Ubuntu,'Helvetica Neue',Arial,sans-serif",
  mono: "'JetBrains Mono',Consolas,'SFMono-Regular',Menlo,'DejaVu Sans Mono',monospace",
};

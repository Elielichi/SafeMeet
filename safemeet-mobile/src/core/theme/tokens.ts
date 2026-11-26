export const colors = {
  // Base (Dark Mode First)
  bgBase: '#171123', // Midnight Violet
  bgElevated: '#372248', // Dark Amethyst
  bgInput: '#241634', // Dark Amethyst input surface
  bgBorder: '#4A3359', // Dark Amethyst light

  // Marca (Stormy Teal)
  brand500: '#127475',
  brand600: '#1A9A9B',
  brand700: '#0D5657',

  // Acento / Acción (Lemon Lime)
  accent500: '#D3D949',
  accent600: '#BFC433',
  accent700: '#A6AA2A',

  // Semánticos
  safe: '#A7D49B', // Celadon
  warning: '#D3D949', // Lemon Lime
  danger: '#CC4113', // Red Ochre
  dirty: '#7BA36F',
  unlit: '#8B6BB1',
  info: '#127475',

  // Texto
  textPrimary: '#F5F3F7',
  textSecondary: '#C9BFD4',
  textMuted: '#8A7F96',
  textInverse: '#171123',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

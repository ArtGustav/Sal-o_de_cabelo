export const palettes = {
  light: {
    background: '#F6F1EF',
    surface: '#FFFFFF',
    ink: '#2C2023',
    muted: '#66585C',
    primary: '#9B4452',
    primaryDark: '#682D39',
    accent: '#E8B36E',
    soft: '#F3E3E1',
    border: '#E9DEDC',
    success: '#376649',
    danger: '#A13E3A',
  },
  soft: {
    background: '#F2ECE5',
    surface: '#FFFAF5',
    ink: '#382B29',
    muted: '#62534E',
    primary: '#805742',
    primaryDark: '#50372D',
    accent: '#D5A65F',
    soft: '#E9DED3',
    border: '#D7C9BC',
    success: '#386443',
    danger: '#923F37',
  },
  dark: {
    background: '#171417',
    surface: '#252126',
    ink: '#FFF7F5',
    muted: '#D8CDD0',
    primary: '#E49AA5',
    primaryDark: '#592E38',
    accent: '#F0C274',
    soft: '#3A2B31',
    border: '#51434A',
    success: '#91D6A3',
    danger: '#FFAAA2',
  },
};

export const designTokens = {
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
  radii: { control: 10, card: 16, panel: 20, pill: 999 },
  elevation: {
    card: {
      shadowColor: '#25171D',
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
      elevation: 3,
    },
    floating: {
      shadowColor: '#25171D',
      shadowOffset: { width: 0, height: 7 },
      shadowOpacity: 0.2,
      shadowRadius: 12,
      elevation: 7,
    },
  },
};

const semanticColorAliases = {
  '#2C2023': 'ink',
  '#362C2A': 'ink',
  '#3F3331': 'ink',
  '#473836': 'ink',
  '#574542': 'ink',
  '#695753': 'ink',
  '#786A6D': 'muted',
  '#8E7C78': 'muted',
  '#806D68': 'muted',
  '#998984': 'muted',
  '#A3918C': 'muted',
  '#B79F99': 'muted',
  '#9B4452': 'primary',
  '#9A5B62': 'primary',
  '#C28A86': 'primary',
  '#682D39': 'primaryDark',
  '#E8B36E': 'accent',
  '#F3E3E1': 'soft',
  '#F4E7E2': 'soft',
  '#F8ECE8': 'soft',
  '#EAE1DF': 'soft',
  '#F6F1EF': 'background',
  '#FFF8F5': 'background',
  '#E9DEDC': 'border',
  '#F1E7E3': 'border',
  '#F0E2DE': 'border',
  '#F0E5E1': 'border',
  '#F9E8E6': 'soft',
  '#E8F3EA': 'soft',
  '#EDF5EE': 'soft',
  '#D8B1B0': 'border',
  '#4C6653': 'success',
  '#843A38': 'danger',
  '#376649': 'success',
  '#497253': 'success',
  '#A13E3A': 'danger',
  '#9B2C2C': 'danger',
};

export function getPalette(theme = 'light', highContrast = false) {
  const selected = palettes[theme] || palettes.light;
  if (!highContrast) return selected;

  const dark = theme === 'dark';
  return {
    ...selected,
    background: dark ? '#000000' : '#FFFFFF',
    surface: dark ? '#090909' : '#FFFFFF',
    ink: dark ? '#FFFFFF' : '#000000',
    muted: dark ? '#F2F2F2' : '#222222',
    primary: dark ? '#FFC1CC' : '#7A0012',
    primaryDark: dark ? '#4A0010' : '#4A0010',
    accent: '#FFD700',
    soft: dark ? '#222222' : '#F0F0F0',
    border: dark ? '#FFFFFF' : '#222222',
    success: dark ? '#B8F0C7' : '#005A1D',
    danger: dark ? '#FFB4AB' : '#8B0000',
  };
}

export function resolveThemeColor(value, palette, property = 'color') {
  if (typeof value !== 'string') return value;
  const normalized = value.toUpperCase();
  if (normalized === '#FFFFFF') {
    if (property === 'backgroundColor') return palette.surface;
    if (property.startsWith('border')) return palette.border;
    return value;
  }
  const semanticKey = semanticColorAliases[normalized];
  if (!semanticKey) return value;
  if (semanticKey === 'soft' && property === 'color') return value;
  return palette[semanticKey];
}

export function getFontScale(size = 'standard') {
  if (size === 'large') return 1.16;
  if (size === 'extraLarge') return 1.32;
  return 1;
}

const colors = palettes.light;
export default colors;

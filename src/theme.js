export const palettes = {
  light: {
    background: '#F8F5EE',
    surface: '#FFFEFA',
    ink: '#241E12',
    muted: '#675F4E',
    primary: '#78520A',
    primaryDark: '#503608',
    accent: '#C99E47',
    soft: '#F3E9D1',
    border: '#E1D5B6',
    onPrimary: '#FFF9EC',
    shadow: '#5E4B26',
    success: '#376649',
    danger: '#A13E3A',
  },
  soft: {
    background: '#F0E7D5',
    surface: '#FBF7EC',
    ink: '#302717',
    muted: '#655638',
    primary: '#785A1E',
    primaryDark: '#533C10',
    accent: '#D0A84D',
    soft: '#E6D8B6',
    border: '#D8C8A3',
    onPrimary: '#FFF9EC',
    shadow: '#574519',
    success: '#386443',
    danger: '#923F37',
  },
  dark: {
    background: '#080808',
    surface: '#171716',
    ink: '#FFF7E5',
    muted: '#CDC3A7',
    primary: '#71500C',
    primaryDark: '#3D2D10',
    accent: '#D9B34F',
    soft: '#2C2518',
    border: '#4D432C',
    onPrimary: '#FFF9EC',
    shadow: '#000000',
    success: '#91D6A3',
    danger: '#FFAAA2',
  },
  gold: {
    background: '#000000',
    surface: '#11100D',
    ink: '#FFF7E4',
    muted: '#E0CE9E',
    primary: '#745000',
    primaryDark: '#3D2B04',
    accent: '#FFDE8A',
    soft: '#2A2112',
    border: '#6A542C',
    onPrimary: '#FFF9E8',
    shadow: '#000000',
    success: '#96D6A3',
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
  '#F8F5EE': 'background',
  '#F0E7D5': 'background',
  '#080808': 'background',
  '#FFFEFA': 'surface',
  '#FBF7EC': 'surface',
  '#171716': 'surface',
  '#11100D': 'surface',
  '#090909': 'surface',
  '#241E12': 'ink',
  '#302717': 'ink',
  '#FFF7E5': 'ink',
  '#FFF7E4': 'ink',
  '#675F4E': 'muted',
  '#655638': 'muted',
  '#CDC3A7': 'muted',
  '#E0CE9E': 'muted',
  '#78520A': 'primary',
  '#785A1E': 'primary',
  '#71500C': 'primary',
  '#745000': 'primary',
  '#503608': 'primaryDark',
  '#533C10': 'primaryDark',
  '#3D2D10': 'primaryDark',
  '#3D2B04': 'primaryDark',
  '#C99E47': 'accent',
  '#D0A84D': 'accent',
  '#D9B34F': 'accent',
  '#FFDE8A': 'accent',
  '#F3E9D1': 'soft',
  '#E6D8B6': 'soft',
  '#2C2518': 'soft',
  '#2A2112': 'soft',
  '#E1D5B6': 'border',
  '#D8C8A3': 'border',
  '#4D432C': 'border',
  '#6A542C': 'border',
  '#FFF9EC': 'onPrimary',
  '#FFF9E8': 'onPrimary',
  '#5E4B26': 'shadow',
  '#574519': 'shadow',
  '#386443': 'success',
  '#91D6A3': 'success',
  '#96D6A3': 'success',
  '#923F37': 'danger',
  '#FFAAA2': 'danger',
  '#6A4500': 'primary',
  '#7A0012': 'primary',
  '#382500': 'primaryDark',
  '#4A0010': 'primaryDark',
  '#FFD700': 'accent',
  '#005A1D': 'success',
  '#B8F0C7': 'success',
  '#8B0000': 'danger',
  '#FFB4AB': 'danger',
  '#F0F0F0': 'soft',
  '#F2F2F2': 'muted',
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
  '#25171D': 'shadow',
  '#171316': 'surface',
  '#168A54': 'success',
  '#B9A778': 'border',
  '#E49AA5': 'primary',
  '#592E38': 'primaryDark',
  '#E8B36E': 'accent',
  '#F0C274': 'accent',
  '#3A2B31': 'soft',
  '#51434A': 'border',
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
  '#F7E5E3': 'onPrimary',
  '#F3D9DC': 'onPrimary',
  '#D8B1B0': 'border',
  '#B9A778': 'border',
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

  const dark = theme === 'dark' || theme === 'gold';
  return {
    ...selected,
    background: dark ? '#000000' : '#FFFFFF',
    surface: dark ? '#090909' : '#FFFFFF',
    ink: dark ? '#FFFFFF' : '#000000',
    muted: dark ? '#F2F2F2' : '#222222',
    primary: dark ? '#6A4500' : '#7A0012',
    primaryDark: dark ? '#382500' : '#4A0010',
    accent: '#FFD700',
    soft: dark ? '#222222' : '#F0F0F0',
    border: dark ? '#FFFFFF' : '#222222',
    onPrimary: '#FFFFFF',
    shadow: '#000000',
    success: dark ? '#B8F0C7' : '#005A1D',
    danger: dark ? '#FFB4AB' : '#8B0000',
  };
}

export function resolveThemeColor(value, palette, property = 'color') {
  if (typeof value !== 'string') return value;
  const normalized = value.toUpperCase();
  if (normalized === '#222222') {
    if (property.startsWith('border')) return palette.border;
    if (property === 'backgroundColor') return palette.soft;
    return palette.muted;
  }
  if (normalized === '#FFFFFF') {
    if (property === 'backgroundColor') return palette.surface;
    if (property.startsWith('border')) return palette.border;
    return value;
  }
  const semanticKey = semanticColorAliases[normalized];
  if (!semanticKey) return value;
  return palette[semanticKey];
}

export function getFontScale(size = 'standard') {
  if (size === 'large') return 1.16;
  if (size === 'extraLarge') return 1.32;
  return 1;
}

const colors = palettes.light;
export default colors;

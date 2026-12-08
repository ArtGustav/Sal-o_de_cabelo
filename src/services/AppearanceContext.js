import { useColorScheme } from 'react-native';
import { useMemo } from 'react';
import { getFontScale, getPalette } from '../theme';
import { useSalon } from './SalonContext';

export function useAppearance() {
  const { preferences } = useSalon();
  const systemColorScheme = useColorScheme();
  const effectiveTheme = preferences.theme === 'system'
    ? systemColorScheme === 'dark' ? 'dark' : 'light'
    : preferences.theme;
  const colors = useMemo(
    () => getPalette(effectiveTheme, preferences.highContrast),
    [effectiveTheme, preferences.highContrast],
  );
  const fontScale = getFontScale(preferences.fontSize);

  return {
    colors,
    effectiveTheme,
    fontScale,
    largeTargets: preferences.largeTargets,
    preferences,
  };
}

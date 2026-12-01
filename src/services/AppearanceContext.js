import { useMemo } from 'react';
import { getFontScale, getPalette } from '../theme';
import { useSalon } from './SalonContext';

export function useAppearance() {
  const { preferences } = useSalon();
  const colors = useMemo(
    () => getPalette(preferences.theme, preferences.highContrast),
    [preferences.theme, preferences.highContrast],
  );
  const fontScale = getFontScale(preferences.fontSize);

  return {
    colors,
    fontScale,
    largeTargets: preferences.largeTargets,
    preferences,
  };
}

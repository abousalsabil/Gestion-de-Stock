import { useColorScheme } from 'react-native';
import { colors } from '../constants/theme';

export function useTheme() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? colors.dark : colors.light;

  return {
    colors: theme,
    isDark,
  };
}

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Package, Palette, AlertCircle, Euro } from 'lucide-react-native';
import { useTheme } from '../../hooks/useTheme';
import { spacing, borderRadius, typography, shadows } from '../../constants/theme';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: 'package' | 'palette' | 'alert-circle' | 'euro';
  iconColor: string;
  subtitle?: string;
}

export function StatCard({ title, value, icon, iconColor, subtitle }: StatCardProps) {
  const { colors } = useTheme();

  const getIcon = () => {
    switch (icon) {
      case 'package':
        return <Package size={24} color={iconColor} />;
      case 'palette':
        return <Palette size={24} color={iconColor} />;
      case 'alert-circle':
        return <AlertCircle size={24} color={iconColor} />;
      case 'euro':
        return <Euro size={24} color={iconColor} />;
      default:
        return <Package size={24} color={iconColor} />;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }, shadows.md]}>
      <View style={[styles.iconContainer, { backgroundColor: `${iconColor}20` }]}>
        {getIcon()}
      </View>
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.textSecondary }]}>{title}</Text>
        <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
        {subtitle && <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    gap: 18,
    minHeight: 80,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '400',
    color: '#757575',
    marginBottom: 4,
  },
  value: {
    fontSize: 20,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '400',
    marginTop: 2,
  },
});

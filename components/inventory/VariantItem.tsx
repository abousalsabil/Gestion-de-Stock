import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Variant, Product } from '../../types';
import { useTheme } from '../../hooks/useTheme';
import { spacing, borderRadius, typography, shadows } from '../../constants/theme';

interface VariantItemProps {
  variant: Variant;
  product: Product;
  onPress?: () => void;
}

export function VariantItem({ variant, product, onPress }: VariantItemProps) {
  const { colors } = useTheme();
  const isLowStock = variant.stockQuantity < product.minStock;

  const getUnitLabel = (type: string) => {
    switch (type) {
      case 'meter': return 'm';
      case 'kilogram': return 'kg';
      default: return 'pcs';
    }
  };

  return (
    <TouchableOpacity 
      style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }, shadows.sm]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Text style={[styles.productName, { color: colors.text }]}>{product.name}</Text>
          <Text style={[styles.variantName, { color: colors.textSecondary }]}>{variant.name}</Text>
        </View>
        {isLowStock && (
          <View style={[styles.badge, { backgroundColor: `${colors.warning}20` }]}>
            <MaterialCommunityIcons name="alert" size={16} color={colors.warning} />
          </View>
        )}
      </View>

      <View style={styles.details}>
        <View style={styles.detailItem}>
          <MaterialCommunityIcons name="package-variant" size={16} color={colors.textSecondary} />
          <Text style={[styles.detailText, { color: colors.text }]}>
            {variant.stockQuantity} {getUnitLabel(product.unitType)}
          </Text>
        </View>

        {variant.location && (
          <View style={styles.detailItem}>
            <MaterialCommunityIcons name="map-marker" size={16} color={colors.textSecondary} />
            <Text style={[styles.detailText, { color: colors.textSecondary }]}>{variant.location}</Text>
          </View>
        )}

        <View style={styles.detailItem}>
          <MaterialCommunityIcons name="currency-eur" size={16} color={colors.textSecondary} />
          <Text style={[styles.detailText, { color: colors.text }]}>{variant.unitPrice.toFixed(2)}€</Text>
        </View>
      </View>

      {variant.eanCode && (
        <Text style={[styles.barcode, { color: colors.textSecondary }]}>EAN: {variant.eanCode}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  titleContainer: {
    flex: 1,
  },
  productName: {
    ...typography.body,
    fontWeight: '600',
    marginBottom: 2,
  },
  variantName: {
    ...typography.caption,
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  details: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  detailText: {
    ...typography.caption,
  },
  barcode: {
    ...typography.small,
    marginTop: spacing.xs,
  },
});

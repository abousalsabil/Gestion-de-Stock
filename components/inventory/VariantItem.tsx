import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { AlertTriangle, Package, MapPin, Euro } from 'lucide-react-native';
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
            <AlertTriangle size={16} color={colors.warning} />
          </View>
        )}
      </View>

      <View style={styles.details}>
        <View style={styles.detailItem}>
          <Package size={16} color={colors.textSecondary} />
          <Text style={[styles.detailText, { color: colors.text }]}>
            {variant.stockQuantity} {getUnitLabel(product.unitType)}
          </Text>
        </View>

        {variant.location && (
          <View style={styles.detailItem}>
            <MapPin size={16} color={colors.textSecondary} />
            <Text style={[styles.detailText, { color: colors.textSecondary }]}>{variant.location}</Text>
          </View>
        )}

        <View style={styles.detailItem}>
          <Euro size={16} color={colors.textSecondary} />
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
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
    minHeight: 80,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  titleContainer: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 2,
  },
  variantName: {
    fontSize: 14,
    fontWeight: '400',
    color: '#757575',
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  details: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    marginBottom: 4,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontSize: 14,
    fontWeight: '400',
    color: '#0f172a',
  },
  barcode: {
    fontSize: 12,
    fontWeight: '400',
    marginTop: 4,
    color: '#757575',
  },
});

import React from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { useInventory } from '../../hooks/useInventory';
import { spacing, borderRadius, typography, shadows } from '../../constants/theme';

export default function MovementsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { movements, variants, products } = useInventory();

  const getVariantInfo = (variantId: string) => {
    const variant = variants.find(v => v.id === variantId);
    if (!variant) return null;
    const product = products.find(p => p.id === variant.productId);
    return { variant, product };
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Mouvements de Stock</Text>
      </View>

      <FlatList
        data={movements}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const info = getVariantInfo(item.variantId);
          if (!info) return null;

          return (
            <View style={[styles.movementCard, { backgroundColor: colors.card, borderColor: colors.border }, shadows.sm]}>
              <View style={styles.movementHeader}>
                <View style={[
                  styles.typeIndicator,
                  { backgroundColor: item.type === 'in' ? `${colors.success}20` : `${colors.danger}20` }
                ]}>
                  <MaterialCommunityIcons
                    name={item.type === 'in' ? 'arrow-down-bold' : 'arrow-up-bold'}
                    size={24}
                    color={item.type === 'in' ? colors.success : colors.danger}
                  />
                </View>
                <View style={styles.movementInfo}>
                  <Text style={[styles.productName, { color: colors.text }]}>
                    {info.product?.name}
                  </Text>
                  <Text style={[styles.variantName, { color: colors.textSecondary }]}>
                    {info.variant.name}
                  </Text>
                </View>
                <View style={styles.movementMeta}>
                  <Text style={[styles.typeLabel, { 
                    color: item.type === 'in' ? colors.success : colors.danger 
                  }]}>
                    {item.type === 'in' ? 'ENTRÉE' : 'SORTIE'}
                  </Text>
                  <Text style={[styles.quantity, { color: colors.text }]}>
                    {item.quantity} {info.product?.unitType === 'meter' ? 'm' : 'pcs'}
                  </Text>
                </View>
              </View>

              {item.notes && (
                <View style={[styles.notesContainer, { backgroundColor: colors.background }]}>
                  <MaterialCommunityIcons name="note-text" size={16} color={colors.textSecondary} />
                  <Text style={[styles.notes, { color: colors.textSecondary }]}>{item.notes}</Text>
                </View>
              )}

              <View style={styles.movementFooter}>
                <View style={styles.dateContainer}>
                  <MaterialCommunityIcons name="calendar" size={14} color={colors.textSecondary} />
                  <Text style={[styles.date, { color: colors.textSecondary }]}>
                    {new Date(item.createdAt).toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="swap-vertical" size={64} color={colors.textSecondary} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              Aucun mouvement enregistré
            </Text>
            <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
              Les entrées et sorties de stock apparaîtront ici
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  title: {
    ...typography.title,
  },
  list: {
    padding: spacing.md,
  },
  movementCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  movementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  typeIndicator: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  movementInfo: {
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
  movementMeta: {
    alignItems: 'flex-end',
  },
  typeLabel: {
    ...typography.small,
    fontWeight: '700',
    marginBottom: 4,
  },
  quantity: {
    ...typography.subtitle,
  },
  notesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  notes: {
    ...typography.caption,
    flex: 1,
  },
  movementFooter: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  date: {
    ...typography.small,
  },
  emptyState: {
    padding: spacing.xxl,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    borderWidth: 1,
    marginTop: spacing.xl,
  },
  emptyText: {
    ...typography.body,
    fontWeight: '600',
    marginTop: spacing.md,
  },
  emptySubtext: {
    ...typography.caption,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
});

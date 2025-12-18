import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { useAuth } from '../../hooks/useAuth';
import { useUserRoles } from '../../hooks/useUserRoles';
import { useInventory } from '../../hooks/useInventory';
import { StatCard } from '../../components/ui/StatCard';
import { spacing, borderRadius, typography, shadows } from '../../constants/theme';

export default function DashboardScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile, signOut } = useAuth();
  const { isAdmin } = useUserRoles();
  const { getDashboardStats, loading, refresh } = useInventory();
  const stats = getDashboardStats();

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <View>
            <Text style={[styles.title, { color: colors.text }]}>Gestion de Stock</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Mercerie</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          {isAdmin() && (
            <TouchableOpacity
              style={[styles.iconButton, { backgroundColor: colors.card }]}
              onPress={() => router.push('/admin/roles')}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="shield-crown" size={24} color={colors.primary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.iconButton, { backgroundColor: colors.card }]}
            onPress={signOut}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="logout" size={24} color={colors.danger} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.scanButton, { backgroundColor: colors.primary }, shadows.md]}
            onPress={() => router.push('/scanner')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="barcode-scan" size={28} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView 
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.primary} />
        }
      >
        <View style={styles.statsGrid}>
          <View style={styles.statRow}>
            <View style={styles.statHalf}>
              <StatCard
                title="Produits"
                value={stats.totalProducts}
                icon="package-variant"
                iconColor={colors.primary}
              />
            </View>
            <View style={styles.statHalf}>
              <StatCard
                title="Variantes"
                value={stats.totalVariants}
                icon="palette"
                iconColor={colors.secondary}
              />
            </View>
          </View>

          <StatCard
            title="Alertes Stock Bas"
            value={stats.lowStockCount}
            icon="alert-circle"
            iconColor={colors.warning}
            subtitle={stats.lowStockCount > 0 ? 'Réapprovisionnement nécessaire' : 'Tout est OK'}
          />

          <StatCard
            title="Valeur Totale du Stock"
            value={`${stats.totalValue.toFixed(2)}€`}
            icon="currency-eur"
            iconColor={colors.success}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Mouvements Récents</Text>
          {stats.recentMovements.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="swap-vertical" size={48} color={colors.textSecondary} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Aucun mouvement enregistré
              </Text>
              <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
                Scannez un code-barres pour commencer
              </Text>
            </View>
          ) : (
            <View>
              {stats.recentMovements.map(movement => (
                <View
                  key={movement.id}
                  style={[styles.movementItem, { backgroundColor: colors.card, borderColor: colors.border }, shadows.sm]}
                >
                  <View style={[
                    styles.movementIcon,
                    { backgroundColor: movement.type === 'in' ? `${colors.success}20` : `${colors.danger}20` }
                  ]}>
                    <MaterialCommunityIcons
                      name={movement.type === 'in' ? 'arrow-down' : 'arrow-up'}
                      size={20}
                      color={movement.type === 'in' ? colors.success : colors.danger}
                    />
                  </View>
                  <View style={styles.movementContent}>
                    <Text style={[styles.movementType, { color: colors.text }]}>
                      {movement.type === 'in' ? 'Entrée' : 'Sortie'}
                    </Text>
                    <Text style={[styles.movementQuantity, { color: colors.textSecondary }]}>
                      Quantité: {movement.quantity}
                    </Text>
                  </View>
                  <Text style={[styles.movementDate, { color: colors.textSecondary }]}>
                    {new Date(movement.createdAt).toLocaleDateString('fr-FR', { 
                      day: 'numeric', 
                      month: 'short' 
                    })}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...typography.title,
  },
  subtitle: {
    ...typography.caption,
    marginTop: 2,
  },
  scanButton: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
  },
  statsGrid: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statHalf: {
    flex: 1,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.subtitle,
    marginBottom: spacing.md,
  },
  emptyState: {
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    borderWidth: 1,
  },
  emptyText: {
    ...typography.body,
    marginTop: spacing.md,
  },
  emptySubtext: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  movementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  movementIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  movementContent: {
    flex: 1,
  },
  movementType: {
    ...typography.body,
    fontWeight: '600',
  },
  movementQuantity: {
    ...typography.caption,
    marginTop: 2,
  },
  movementDate: {
    ...typography.small,
  },
});

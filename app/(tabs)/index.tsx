import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Shield, LogOut, Scan, ArrowUpDown, ArrowDown, ArrowUp, Settings } from 'lucide-react-native';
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
  const { profile, signOut, mfaStatus } = useAuth();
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
              <Shield size={24} color={colors.primary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.iconButton, { backgroundColor: colors.card }]}
            onPress={signOut}
            activeOpacity={0.7}
          >
            <LogOut size={24} color={colors.danger} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.scanButton, { backgroundColor: colors.primary }, shadows.md]}
            onPress={() => router.push('/scanner')}
            activeOpacity={0.8}
          >
            <Scan size={28} color="#ffffff" />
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
                icon="package"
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
            icon="euro"
            iconColor={colors.success}
          />
        </View>

        {/* Section Sécurité MFA */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Sécurité</Text>
            <TouchableOpacity onPress={() => router.push('/auth/mfa-status')}>
              <Settings size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <View style={[styles.securityCard, { backgroundColor: colors.card }, shadows.sm]}>
            <View style={styles.securityHeader}>
              <View style={[styles.securityIcon, { backgroundColor: mfaStatus?.isEnabled ? colors.success : colors.danger }]}>
                <Shield size={24} color="#ffffff" />
              </View>
              <View style={styles.securityInfo}>
                <Text style={[styles.securityTitle, { color: colors.text }]}>
                  MFA {mfaStatus?.isEnabled ? 'Activé' : 'Désactivé'}
                </Text>
                <Text style={[styles.securitySubtitle, { color: colors.textSecondary }]}>
                  {mfaStatus?.isEnabled 
                    ? `Codes restants: ${mfaStatus.backupCodesRemaining}` 
                    : 'Configurez l\'authentification multi-facteurs'
                  }
                </Text>
              </View>
            </View>
            <View style={styles.securityActions}>
              <TouchableOpacity
                style={[styles.securityButton, { backgroundColor: colors.primary }]}
                onPress={() => router.push(mfaStatus?.isEnabled ? '/auth/mfa-status' : '/auth/mfa-setup')}
              >
                <Text style={[styles.securityButtonText, { color: '#ffffff' }]}>
                  {mfaStatus?.isEnabled ? 'Gérer' : 'Configurer'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Mouvements Récents</Text>
          {stats.recentMovements.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <ArrowUpDown size={48} color={colors.textSecondary} />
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
                    {movement.type === 'in' ? 
                      <ArrowDown size={20} color={colors.success} /> :
                      <ArrowUp size={20} color={colors.danger} />
                    }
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
    paddingHorizontal: 20,
    paddingVertical: 16,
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
    fontSize: 16,
    fontWeight: '400',
    color: '#757575',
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
    padding: 20,
  },
  statsGrid: {
    gap: 18,
    marginBottom: 24,
  },
  statRow: {
    flexDirection: 'row',
    gap: 18,
  },
  statHalf: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
    backgroundColor: '#FAFAFA',
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 16,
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  securityCard: {
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.md,
  },
  securityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  securityIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  securityInfo: {
    flex: 1,
  },
  securityTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  securitySubtitle: {
    ...typography.caption,
  },
  securityActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  securityButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  securityButtonText: {
    ...typography.caption,
    fontWeight: '600',
  },
});

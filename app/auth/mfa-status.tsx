import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../hooks/useTheme';
import { useAuth } from '../../hooks/useAuth';
import { MFAService, MFAStatus } from '../../services/security/MFAService';
import { spacing, borderRadius, typography, shadows } from '../../constants/theme';

type ActionType = 'disable' | 'regenerate' | 'setup';

export default function MFAStatusScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const [mfaStatus, setMfaStatus] = useState<MFAStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<ActionType | null>(null);

  useEffect(() => {
    loadMFAStatus();
  }, [user]);

  const loadMFAStatus = async () => {
    if (!user) return;

    try {
      setLoading(true);
      const status = await MFAService.getMFAStatus(user.id);
      setMfaStatus(status);
    } catch (error) {
      console.error('Erreur chargement statut MFA:', error);
      Alert.alert('Erreur', 'Impossible de charger le statut MFA.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadMFAStatus();
  };

  const handleDisableMFA = async () => {
    Alert.alert(
      'Désactiver le MFA',
      'Êtes-vous sûr de vouloir désactiver l\'authentification multi-facteurs ? Cela réduira la sécurité de votre compte.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Désactiver',
          style: 'destructive',
          onPress: confirmDisableMFA
        }
      ]
    );
  };

  const confirmDisableMFA = async () => {
    if (!user) return;

    Alert.prompt(
      'Confirmation',
      'Entrez un code de vérification pour confirmer la désactivation:',
      [
        {
          text: 'Annuler',
          style: 'cancel'
        },
        {
          text: 'Confirmer',
          onPress: async (code) => {
            if (!code) return;

            try {
              setActionLoading('disable');
              const success = await MFAService.disableMFA(user.id, code);
              
              if (success) {
                Alert.alert(
                  'MFA désactivé',
                  'L\'authentification multi-facteurs a été désactivée avec succès.',
                  [{ text: 'OK', onPress: () => loadMFAStatus() }]
                );
              } else {
                Alert.alert('Erreur', 'Code de vérification invalide.');
              }
            } catch (error) {
              console.error('Erreur désactivation MFA:', error);
              Alert.alert('Erreur', 'Impossible de désactiver le MFA.');
            } finally {
              setActionLoading(null);
            }
          }
        }
      ],
      'plain-text',
      '',
      'number-pad'
    );
  };

  const handleRegenerateCodes = async () => {
    Alert.alert(
      'Régénérer les codes',
      'Cette action invalidera tous vos codes de sauvegarde actuels et en générera de nouveaux.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Régénérer',
          onPress: confirmRegenerateCodes
        }
      ]
    );
  };

  const confirmRegenerateCodes = async () => {
    if (!user) return;

    Alert.prompt(
      'Confirmation',
      'Entrez un code de vérification pour confirmer la régénération:',
      [
        {
          text: 'Annuler',
          style: 'cancel'
        },
        {
          text: 'Confirmer',
          onPress: async (code) => {
            if (!code) return;

            try {
              setActionLoading('regenerate');
              const newCodes = await MFAService.regenerateBackupCodes(user.id, code);
              
              Alert.alert(
                'Codes régénérés',
                'Vos nouveaux codes de sauvegarde ont été générés. Conservez-les en lieu sûr.',
                [
                  {
                    text: 'Voir les codes',
                    onPress: () => showBackupCodes(newCodes)
                  },
                  {
                    text: 'OK',
                    onPress: () => loadMFAStatus()
                  }
                ]
              );
            } catch (error) {
              console.error('Erreur régénération codes:', error);
              Alert.alert('Erreur', 'Impossible de régénérer les codes.');
            } finally {
              setActionLoading(null);
            }
          }
        }
      ],
      'plain-text',
      '',
      'number-pad'
    );
  };

  const showBackupCodes = (codes: string[]) => {
    Alert.alert(
      'Vos nouveaux codes de sauvegarde',
      codes.map((code, index) => `${index + 1}. ${code}`).join('\n\n') + 
      '\n\n⚠️ Conservez ces codes en lieu sûr. Chaque code ne peut être utilisé qu\'une seule fois.',
      [{ text: 'Fermer' }]
    );
  };

  const getStatusColor = () => {
    if (!mfaStatus) return colors.textSecondary;
    return mfaStatus.isEnabled ? colors.success : colors.danger;
  };

  const getStatusIcon = () => {
    if (!mfaStatus) return 'shield-off';
    return mfaStatus.isEnabled ? 'shield-check' : 'shield-off';
  };

  const getStatusText = () => {
    if (!mfaStatus) return 'Chargement...';
    return mfaStatus.isEnabled ? 'Activé' : 'Désactivé';
  };

  const renderEnabledStatus = () => (
    <View style={styles.statusCard}>
      <View style={styles.statusHeader}>
        <View style={[styles.statusIcon, { backgroundColor: colors.success }]}>
          <MaterialCommunityIcons name="shield-check" size={24} color="#ffffff" />
        </View>
        <View style={styles.statusInfo}>
          <Text style={[styles.statusTitle, { color: colors.text }]}>
            MFA Activé
          </Text>
          <Text style={[styles.statusSubtitle, { color: colors.textSecondary }]}>
            Votre compte est protégé par l'authentification multi-facteurs
          </Text>
        </View>
      </View>

      <View style={styles.statusDetails}>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="backup-restore" size={20} color={colors.textSecondary} />
          <Text style={[styles.detailText, { color: colors.text }]}>
            Codes de sauvegarde: {mfaStatus?.backupCodesRemaining || 0} restants
          </Text>
        </View>
        
        {mfaStatus?.lastUsed && (
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="clock" size={20} color={colors.textSecondary} />
            <Text style={[styles.detailText, { color: colors.text }]}>
              Dernière utilisation: {new Date(mfaStatus.lastUsed).toLocaleString('fr-FR')}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: colors.info }, shadows.sm]}
          onPress={() => router.push('/auth/mfa-setup')}
        >
          <MaterialCommunityIcons name="refresh" size={20} color="#ffffff" />
          <Text style={styles.actionButtonText}>Reconfigurer</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: colors.warning }, shadows.sm]}
          onPress={handleRegenerateCodes}
          disabled={actionLoading === 'regenerate'}
        >
          <MaterialCommunityIcons 
            name="backup-restore" 
            size={20} 
            color="#ffffff" 
          />
          <Text style={styles.actionButtonText}>
            {actionLoading === 'regenerate' ? 'Génération...' : 'Nouveaux codes'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: colors.danger }, shadows.sm]}
          onPress={handleDisableMFA}
          disabled={actionLoading === 'disable'}
        >
          <MaterialCommunityIcons name="shield-off" size={20} color="#ffffff" />
          <Text style={styles.actionButtonText}>
            {actionLoading === 'disable' ? 'Désactivation...' : 'Désactiver'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderDisabledStatus = () => (
    <View style={styles.statusCard}>
      <View style={styles.statusHeader}>
        <View style={[styles.statusIcon, { backgroundColor: colors.danger }]}>
          <MaterialCommunityIcons name="shield-off" size={24} color="#ffffff" />
        </View>
        <View style={styles.statusInfo}>
          <Text style={[styles.statusTitle, { color: colors.text }]}>
            MFA Non Configuré
          </Text>
          <Text style={[styles.statusSubtitle, { color: colors.textSecondary }]}>
            Activez l'authentification multi-facteurs pour sécuriser votre compte
          </Text>
        </View>
      </View>

      <View style={styles.securityWarning}>
        <MaterialCommunityIcons name="alert" size={24} color={colors.warning} />
        <Text style={[styles.warningText, { color: colors.warning }]}>
          Votre compte n'est protégé que par votre mot de passe. L'activation du MFA est fortement recommandée.
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.setupButton, { backgroundColor: colors.primary }, shadows.md]}
        onPress={() => router.push('/auth/mfa-setup')}
      >
        <MaterialCommunityIcons name="shield-plus" size={24} color="#ffffff" />
        <Text style={styles.setupButtonText}>Configurer le MFA</Text>
      </TouchableOpacity>
    </View>
  );

  const renderBenefits = () => (
    <View style={styles.benefitsCard}>
      <Text style={[styles.benefitsTitle, { color: colors.text }]}>
        Avantages du MFA
      </Text>
      
      <View style={styles.benefitItem}>
        <MaterialCommunityIcons name="shield-check" size={20} color={colors.success} />
        <Text style={[styles.benefitText, { color: colors.text }]}>
          Protection supplémentaire contre les accès non autorisés
        </Text>
      </View>

      <View style={styles.benefitItem}>
        <MaterialCommunityIcons name="cellphone" size={20} color={colors.primary} />
        <Text style={[styles.benefitText, { color: colors.text }]}>
          Compatible avec Google Authenticator, Authy et autres apps
        </Text>
      </View>

      <View style={styles.benefitItem}>
        <MaterialCommunityIcons name="backup-restore" size={20} color={colors.warning} />
        <Text style={[styles.benefitText, { color: colors.text }]}>
          Codes de sauvegarde en cas de perte d'appareil
        </Text>
      </View>

      <View style={styles.benefitItem}>
        <MaterialCommunityIcons name="fingerprint" size={20} color={colors.info} />
        <Text style={[styles.benefitText, { color: colors.text }]}>
          Support biométrique (Touch ID, Face ID, empreinte)
        </Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <MaterialCommunityIcons name="shield-outline" size={64} color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Chargement du statut MFA...
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <Text style={[styles.title, { color: colors.text }]}>
          Authentification Multi-Facteurs
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Gérez la sécurité de votre compte
        </Text>
      </View>

      <View style={styles.content}>
        {/* Status Card */}
        {mfaStatus?.isEnabled ? renderEnabledStatus() : renderDisabledStatus()}

        {/* Benefits Card */}
        {renderBenefits()}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.lg,
  },
  loadingText: {
    ...typography.body,
    fontSize: 16,
  },
  header: {
    padding: spacing.xl,
    paddingBottom: spacing.lg,
  },
  title: {
    ...typography.title,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.body,
  },
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
  statusCard: {
    backgroundColor: '#ffffff',
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    gap: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  statusIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusInfo: {
    flex: 1,
  },
  statusTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  statusSubtitle: {
    ...typography.caption,
    lineHeight: 18,
  },
  statusDetails: {
    gap: spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  detailText: {
    ...typography.caption,
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  actionButton: {
    flex: 1,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  actionButtonText: {
    ...typography.caption,
    fontWeight: '600',
    color: '#ffffff',
  },
  securityWarning: {
    flexDirection: 'row',
    backgroundColor: `${'#f59e0b'}20`,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  warningText: {
    ...typography.caption,
    flex: 1,
    lineHeight: 18,
  },
  setupButton: {
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  setupButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: '#ffffff',
  },
  benefitsCard: {
    backgroundColor: '#ffffff',
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    gap: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  benefitsTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  benefitText: {
    ...typography.caption,
    flex: 1,
    lineHeight: 20,
  },
});
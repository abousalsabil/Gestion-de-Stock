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
import { AdvancedSecurityService, SecurityKeyInfo } from '../../services/security/AdvancedSecurityService';
import { spacing, borderRadius, typography, shadows } from '../../constants/theme';

export default function MFASecurityKeysScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const [securityKeys, setSecurityKeys] = useState<SecurityKeyInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    loadSecurityKeys();
  }, [user]);

  const loadSecurityKeys = async () => {
    if (!user) return;

    try {
      setLoading(true);
      const keys = await AdvancedSecurityService.getUserSecurityKeys(user.id);
      setSecurityKeys(keys);
    } catch (error) {
      console.error('Erreur chargement clés:', error);
      Alert.alert('Erreur', 'Impossible de charger les clés de sécurité.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadSecurityKeys();
  };

  const handleRegisterKey = async () => {
    if (!user) return;

    Alert.prompt(
      'Nouvelle clé de sécurité',
      'Donnez un nom à votre clé de sécurité:',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Enregistrer',
          onPress: async (keyName) => {
            if (!keyName || keyName.trim().length === 0) {
              Alert.alert('Erreur', 'Veuillez entrer un nom pour la clé.');
              return;
            }

            try {
              setRegistering(true);
              const result = await AdvancedSecurityService.registerSecurityKey(
                user.id, 
                keyName.trim()
              );

              if (result.success) {
                Alert.alert(
                  'Clé enregistrée',
                  'Votre clé de sécurité a été enregistrée avec succès.',
                  [{ text: 'OK', onPress: () => loadSecurityKeys() }]
                );
              } else {
                Alert.alert('Erreur', result.error || 'Impossible d\'enregistrer la clé.');
              }
            } catch (error) {
              console.error('Erreur enregistrement clé:', error);
              Alert.alert('Erreur', 'Erreur lors de l\'enregistrement de la clé.');
            } finally {
              setRegistering(false);
            }
          }
        }
      ],
      'plain-text',
      'Ma clé de sécurité'
    );
  };

  const handleRemoveKey = (key: SecurityKeyInfo) => {
    Alert.alert(
      'Supprimer la clé',
      `Êtes-vous sûr de vouloir supprimer la clé "${key.name}" ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => confirmRemoveKey(key)
        }
      ]
    );
  };

  const confirmRemoveKey = async (key: SecurityKeyInfo) => {
    if (!user) return;

    try {
      const result = await AdvancedSecurityService.removeSecurityKey(user.id, key.id);

      if (result.success) {
        Alert.alert(
          'Clé supprimée',
          'La clé de sécurité a été supprimée avec succès.',
          [{ text: 'OK', onPress: () => loadSecurityKeys() }]
        );
      } else {
        Alert.alert('Erreur', result.error || 'Impossible de supprimer la clé.');
      }
    } catch (error) {
      console.error('Erreur suppression clé:', error);
      Alert.alert('Erreur', 'Erreur lors de la suppression de la clé.');
    }
  };

  const renderKeyCard = (key: SecurityKeyInfo) => (
    <View key={key.id} style={[styles.keyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.keyHeader}>
        <View style={[styles.keyIcon, { backgroundColor: colors.primary }]}>
          <MaterialCommunityIcons name="usb" size={24} color="#ffffff" />
        </View>
        <View style={styles.keyInfo}>
          <Text style={[styles.keyName, { color: colors.text }]}>{key.name}</Text>
          <Text style={[styles.keyType, { color: colors.textSecondary }]}>
            {key.type === 'fido2' ? 'FIDO2' : 'WebAuthn'}
          </Text>
        </View>
        <View style={styles.keyActions}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.danger }]}
            onPress={() => handleRemoveKey(key)}
          >
            <MaterialCommunityIcons name="delete" size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.keyDetails}>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="calendar" size={16} color={colors.textSecondary} />
          <Text style={[styles.detailText, { color: colors.text }]}>
            Créée: {new Date(key.createdAt).toLocaleDateString('fr-FR')}
          </Text>
        </View>
        
        {key.lastUsed && (
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="clock" size={16} color={colors.textSecondary} />
            <Text style={[styles.detailText, { color: colors.text }]}>
              Dernière utilisation: {new Date(key.lastUsed).toLocaleDateString('fr-FR')}
            </Text>
          </View>
        )}

        <View style={styles.detailRow}>
          <MaterialCommunityIcons name={key.isActive ? 'check-circle' : 'close-circle'} size={16} color={key.isActive ? colors.success : colors.danger} />
          <Text style={[styles.detailText, { color: key.isActive ? colors.success : colors.danger }]}>
            {key.isActive ? 'Active' : 'Inactive'}
          </Text>
        </View>
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <MaterialCommunityIcons name="usb" size={64} color={colors.textSecondary} />
      <Text style={[styles.emptyTitle, { color: colors.text }]}>
        Aucune clé de sécurité
      </Text>
      <Text style={[styles.emptyDescription, { color: colors.textSecondary }]}>
        Ajoutez une clé de sécurité matérielle pour une protection renforcée
      </Text>
    </View>
  );

  const renderBenefits = () => (
    <View style={[styles.benefitsCard, { backgroundColor: colors.card }]}>
      <Text style={[styles.benefitsTitle, { color: colors.text }]}>
        Avantages des clés de sécurité
      </Text>
      
      <View style={styles.benefitItem}>
        <MaterialCommunityIcons name="shield-check" size={20} color={colors.success} />
        <Text style={[styles.benefitText, { color: colors.text }]}>
          Protection contre le phishing et les attaques man-in-the-middle
        </Text>
      </View>

      <View style={styles.benefitItem}>
        <MaterialCommunityIcons name="usb" size={20} color={colors.primary} />
        <Text style={[styles.benefitText, { color: colors.text }]}>
          Authentification physique - la clé doit être présente
        </Text>
      </View>

      <View style={styles.benefitItem}>
        <MaterialCommunityIcons name="key-variant" size={20} color={colors.warning} />
        <Text style={[styles.benefitText, { color: colors.text }]}>
          Cryptographie de niveau militaire avec FIDO2/WebAuthn
        </Text>
      </View>

      <View style={styles.benefitItem}>
        <MaterialCommunityIcons name="devices" size={20} color={colors.info} />
        <Text style={[styles.benefitText, { color: colors.text }]}>
          Compatible avec YubiKey, Google Titan et autres clés certifiées
        </Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <MaterialCommunityIcons name="usb" size={64} color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Chargement des clés de sécurité...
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
          Clés de Sécurité
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Gestion des clés matérielles FIDO2/WebAuthn
        </Text>
      </View>

      <View style={styles.content}>
        {/* Add Button */}
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: colors.primary }, shadows.md]}
          onPress={handleRegisterKey}
          disabled={registering}
        >
          <MaterialCommunityIcons name="plus" size={24} color="#ffffff" />
          <Text style={styles.addButtonText}>
            {registering ? 'Enregistrement...' : 'Ajouter une clé'}
          </Text>
        </TouchableOpacity>

        {/* Keys List */}
        {securityKeys.length > 0 ? (
          <View style={styles.keysList}>
            {securityKeys.map(renderKeyCard)}
          </View>
        ) : (
          renderEmptyState()
        )}

        {/* Benefits */}
        {renderBenefits()}

        {/* Info Card */}
        <View style={[styles.infoCard, { backgroundColor: `${colors.info}10`, borderColor: colors.info }]}>
          <MaterialCommunityIcons name="information" size={24} color={colors.info} />
          <Text style={[styles.infoText, { color: colors.info }]}>
            Les clés de sécurité sont des dispositifs physiques qui utilisent la cryptographie 
            pour vérifier votre identité. Elles offrent la plus haute protection contre les 
            attaques de phishing et les vols d'identité.
          </Text>
        </View>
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
  addButton: {
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  addButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: '#ffffff',
  },
  keysList: {
    gap: spacing.md,
  },
  keyCard: {
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.md,
  },
  keyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  keyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyInfo: {
    flex: 1,
  },
  keyName: {
    ...typography.subtitle,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  keyType: {
    ...typography.caption,
    textTransform: 'uppercase',
    fontWeight: '500',
  },
  keyActions: {
    gap: spacing.sm,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyDetails: {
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
  emptyState: {
    alignItems: 'center',
    padding: spacing.xl * 2,
    gap: spacing.lg,
  },
  emptyTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyDescription: {
    ...typography.body,
    textAlign: 'center',
    lineHeight: 22,
  },
  benefitsCard: {
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    gap: spacing.md,
  },
  benefitsTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  benefitText: {
    ...typography.caption,
    flex: 1,
    lineHeight: 20,
  },
  infoCard: {
    flexDirection: 'row',
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  infoText: {
    ...typography.caption,
    flex: 1,
    lineHeight: 20,
  },
});
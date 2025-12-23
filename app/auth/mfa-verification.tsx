import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';

import { useTheme } from '../../hooks/useTheme';
import { useAuth } from '../../hooks/useAuth';
import { MFAService } from '../../services/security/MFAService';
import { spacing, borderRadius, typography, shadows } from '../../constants/theme';

export default function MFAVerificationScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  // const { searchParams } = useLocalSearchParams();
  const { user } = useAuth();

  const [verificationCode, setVerificationCode] = useState('');
  const [backupCode, setBackupCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [method, setMethod] = useState<'totp' | 'backup' | 'biometric'>('totp');
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [lastUsed, setLastUsed] = useState<Date | null>(null);

  useEffect(() => {
    checkBiometricAvailability();
  }, []);

  useEffect(() => {
    // Initialiser les données si nécessaire
    // La dernière utilisation sera récupérée via le service MFA
  }, []);

  const checkBiometricAvailability = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      setBiometricAvailable(hasHardware && isEnrolled);
    } catch (error) {
      console.error('Erreur vérification biométrie:', error);
      setBiometricAvailable(false);
    }
  };

  const handleBiometricAuth = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authentification requise',
        cancelLabel: 'Annuler',
        fallbackLabel: 'Utiliser un code',
      });

      if (result.success) {
        handleMFASuccess('biometric');
      } else {
        setMethod('totp');
      }
    } catch (error) {
      console.error('Erreur authentification biométrique:', error);
      setMethod('totp');
    }
  };

  const handleMFASuccess = async (authMethod: string) => {
    if (!user) return;

    try {
      // Log de l'audit
      // Log sera géré par le service lors de la vérification normale
      
      router.replace('/(tabs)');
    } catch (error) {
      console.error('Erreur log audit:', error);
      router.replace('/(tabs)'); // Continue même en cas d'erreur de log
    }
  };

  const handleVerifyCode = async () => {
    if (!user || (!verificationCode && !backupCode)) return;

    setLoading(true);
    setAttempts(prev => prev + 1);

    try {
      const isValid = await MFAService.verifyMFA(user.id, verificationCode, backupCode);
      
      if (isValid) {
        handleMFASuccess(method);
      } else {
        if (attempts >= 2) {
          Alert.alert(
            'Trop de tentatives',
            'Veuillez utiliser un code de sauvegarde ou contacter l\'administrateur.',
            [
              {
                text: 'Utiliser un code de sauvegarde',
                onPress: () => setMethod('backup')
              },
              {
                text: 'Réessayer',
                onPress: () => {
                  setVerificationCode('');
                  setBackupCode('');
                }
              }
            ]
          );
        } else {
          Alert.alert('Erreur', 'Code invalide. Veuillez réessayer.');
          setVerificationCode('');
          setBackupCode('');
        }
      }
    } catch (error) {
      console.error('Erreur vérification MFA:', error);
      Alert.alert('Erreur', 'Erreur lors de la vérification. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  const renderTOTPStep = () => (
    <View style={styles.formSection}>
      <View style={styles.methodHeader}>
        <MaterialCommunityIcons name="cellphone" size={32} color={colors.primary} />
        <Text style={[styles.methodTitle, { color: colors.text }]}>
          Code d'authentification
        </Text>
        <Text style={[styles.methodDescription, { color: colors.textSecondary }]}>
          Entrez le code à 6 chiffres de votre application d'authentification
        </Text>
      </View>

      <TextInput
        style={[styles.codeInput, { 
          backgroundColor: colors.card, 
          borderColor: colors.border,
          color: colors.text 
        }]}
        value={verificationCode}
        onChangeText={setVerificationCode}
        placeholder="000000"
        placeholderTextColor={colors.textSecondary}
        keyboardType="number-pad"
        maxLength={6}
        autoFocus
      />

      <TouchableOpacity
        style={[
          styles.verifyButton, 
          { backgroundColor: colors.primary }, 
          shadows.md,
          (!verificationCode || loading) && { opacity: 0.6 }
        ]}
        onPress={handleVerifyCode}
        disabled={!verificationCode || loading}
      >
        <Text style={styles.verifyButtonText}>
          {loading ? 'Vérification...' : 'Vérifier'}
        </Text>
      </TouchableOpacity>

      {lastUsed && (
        <Text style={[styles.lastUsedText, { color: colors.textSecondary }]}>
          Dernière utilisation: {lastUsed.toLocaleString('fr-FR')}
        </Text>
      )}
    </View>
  );

  const renderBackupStep = () => (
    <View style={styles.formSection}>
      <View style={styles.methodHeader}>
        <MaterialCommunityIcons name="backup-restore" size={32} color={colors.warning} />
        <Text style={[styles.methodTitle, { color: colors.text }]}>
          Code de sauvegarde
        </Text>
        <Text style={[styles.methodDescription, { color: colors.textSecondary }]}>
          Utilisez un de vos codes de sauvegarde si vous n'avez pas accès à votre appareil
        </Text>
      </View>

      <TextInput
        style={[styles.codeInput, { 
          backgroundColor: colors.card, 
          borderColor: colors.border,
          color: colors.text 
        }]}
        value={backupCode}
        onChangeText={setBackupCode}
        placeholder="XXXX-XXXX"
        placeholderTextColor={colors.textSecondary}
        autoCapitalize="characters"
        maxLength={9}
        autoFocus
      />

      <TouchableOpacity
        style={[
          styles.verifyButton, 
          { backgroundColor: colors.warning }, 
          shadows.md,
          (!backupCode || loading) && { opacity: 0.6 }
        ]}
        onPress={handleVerifyCode}
        disabled={!backupCode || loading}
      >
        <Text style={styles.verifyButtonText}>
          {loading ? 'Vérification...' : 'Utiliser ce code'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderMethodSelector = () => (
    <View style={styles.methodSelector}>
      <TouchableOpacity
        style={[
          styles.methodButton,
          method === 'totp' && { backgroundColor: colors.primary },
          { borderColor: colors.border }
        ]}
        onPress={() => setMethod('totp')}
      >
        <MaterialCommunityIcons
          name="cellphone"
          size={24}
          color={method === 'totp' ? '#ffffff' : colors.textSecondary}
        />
        <Text style={[
          styles.methodButtonText,
          { color: method === 'totp' ? '#ffffff' : colors.text }
        ]}>
          Application
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.methodButton,
          method === 'backup' && { backgroundColor: colors.warning },
          { borderColor: colors.border }
        ]}
        onPress={() => setMethod('backup')}
      >
        <MaterialCommunityIcons
          name="backup-restore"
          size={24}
          color={method === 'backup' ? '#ffffff' : colors.textSecondary}
        />
        <Text style={[
          styles.methodButtonText,
          { color: method === 'backup' ? '#ffffff' : colors.text }
        ]}>
          Sauvegarde
        </Text>
      </TouchableOpacity>

      {biometricAvailable && (
        <TouchableOpacity
          style={[
            styles.methodButton,
            method === 'biometric' && { backgroundColor: colors.success },
            { borderColor: colors.border }
          ]}
          onPress={() => setMethod('biometric')}
        >
          <MaterialCommunityIcons
            name="fingerprint"
            size={24}
            color={method === 'biometric' ? '#ffffff' : colors.textSecondary}
          />
          <Text style={[
            styles.methodButtonText,
            { color: method === 'biometric' ? '#ffffff' : colors.text }
          ]}>
            Biométrie
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={[styles.iconContainer, { backgroundColor: colors.danger }]}>
            <MaterialCommunityIcons name="shield-lock" size={48} color="#ffffff" />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            Authentification requise
          </Text>
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            Pour des raisons de sécurité, veuillez confirmer votre identité
          </Text>
        </View>

        {/* Sélecteur de méthode */}
        {renderMethodSelector()}

        {/* Formulaire selon la méthode */}
        {method === 'biometric' ? (
          <View style={styles.biometricSection}>
            <TouchableOpacity
              style={[styles.biometricButton, { backgroundColor: colors.success }, shadows.md]}
              onPress={handleBiometricAuth}
            >
              <MaterialCommunityIcons name="fingerprint" size={48} color="#ffffff" />
              <Text style={styles.biometricButtonText}>
                Appuyez pour vous authentifier
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMethod('totp')}>
              <Text style={[styles.fallbackText, { color: colors.textSecondary }]}>
                Utiliser un code à la place
              </Text>
            </TouchableOpacity>
          </View>
        ) : method === 'totp' ? (
          renderTOTPStep()
        ) : (
          renderBackupStep()
        )}

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => router.back()}
          >
            <Text style={[styles.cancelButtonText, { color: colors.textSecondary }]}>
              Annuler
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.recoveryButton}
            onPress={() => router.replace('/auth/mfa-recovery')}
          >
            <Text style={[styles.recoveryButtonText, { color: colors.info }]}>
              Problème d'accès ?
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: spacing.xl,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  iconContainer: {
    width: 96,
    height: 96,
    borderRadius: borderRadius.xl,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.title,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  description: {
    ...typography.body,
    textAlign: 'center',
    lineHeight: 22,
  },
  methodSelector: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: spacing.xl,
    gap: spacing.sm,
  },
  methodButton: {
    flex: 1,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: spacing.sm,
  },
  methodButtonText: {
    ...typography.caption,
    fontWeight: '600',
  },
  formSection: {
    gap: spacing.lg,
    marginBottom: spacing.xl,
  },
  methodHeader: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  methodTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  methodDescription: {
    ...typography.caption,
    textAlign: 'center',
    lineHeight: 18,
  },
  codeInput: {
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: 8,
  },
  verifyButton: {
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  verifyButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: '#ffffff',
  },
  biometricSection: {
    alignItems: 'center',
    gap: spacing.lg,
  },
  biometricButton: {
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.xxl,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  biometricButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: '#ffffff',
  },
  fallbackText: {
    ...typography.caption,
    textDecorationLine: 'underline',
  },
  lastUsedText: {
    ...typography.caption,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  cancelButton: {
    padding: spacing.md,
  },
  cancelButtonText: {
    ...typography.body,
  },
  recoveryButton: {
    padding: spacing.md,
  },
  recoveryButtonText: {
    ...typography.body,
    fontWeight: '600',
  },
});
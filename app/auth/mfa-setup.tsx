import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';

import { useTheme } from '../../hooks/useTheme';
import { useAuth } from '../../hooks/useAuth';
import { MFAService, MFASetupResponse } from '../../services/security/MFAService';
import { spacing, borderRadius, typography, shadows } from '../../constants/theme';

export default function MFASetupScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const [setupData, setSetupData] = useState<MFASetupResponse | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [step, setStep] = useState<'setup' | 'verify'>('setup');
  const [copiedSecret, setCopiedSecret] = useState(false);

  useEffect(() => {
    initializeMFA();
  }, []);

  const initializeMFA = async () => {
    if (!user) return;

    try {
      setLoading(true);
      const data = await MFAService.setupMFA(user.id);
      setSetupData(data);
    } catch (error) {
      console.error('Erreur setup MFA:', error);
      Alert.alert('Erreur', 'Impossible de configurer le MFA. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  const copySecretToClipboard = async () => {
    if (setupData?.secret) {
      await Clipboard.setStringAsync(setupData.secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    }
  };

  const handleVerifyCode = async () => {
    if (!verificationCode || !user || !setupData) return;

    try {
      setVerifying(true);
      const isValid = await MFAService.verifyAndEnableMFA(user.id, verificationCode);
      
      if (isValid) {
        Alert.alert(
          'Succès',
          'L\'authentification multi-facteurs a été activée avec succès !',
          [
            {
              text: 'Continuer',
              onPress: () => router.replace('/(tabs)')
            }
          ]
        );
      } else {
        Alert.alert('Erreur', 'Code de vérification invalide. Veuillez réessayer.');
      }
    } catch (error) {
      console.error('Erreur vérification:', error);
      Alert.alert('Erreur', 'Erreur lors de la vérification. Veuillez réessayer.');
    } finally {
      setVerifying(false);
    }
  };

  const renderSetupStep = () => (
    <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
      {/* Header avec instructions */}
      <View style={styles.header}>
        <View style={[styles.iconContainer, { backgroundColor: colors.primary }]}>
          <MaterialCommunityIcons name="shield-check" size={48} color="#ffffff" />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>
          Configurez votre authentification MFA
        </Text>
        <Text style={[styles.description, { color: colors.textSecondary }]}>
          L'authentification multi-facteurs ajoute une couche de sécurité supplémentaire à votre compte
        </Text>
      </View>

      {/* QR Code */}
      {setupData && (
        <View style={[styles.qrContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            1. Scannez ce QR code avec votre application d'authentification
          </Text>
          <View style={styles.qrCodeWrapper}>
            <QRCode
              value={setupData.qrCodeUrl}
              size={200}
              color={colors.text}
              backgroundColor="white"
            />
          </View>
          <Text style={[styles.qrInfo, { color: colors.textSecondary }]}>
            Utilisez Google Authenticator, Authy ou toute autre application TOTP compatible
          </Text>
        </View>
      )}

      {/* Code secret manuel */}
      {setupData && (
        <View style={[styles.secretContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            2. Ou entrez ce code manuellement
          </Text>
          <View style={[styles.secretBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.secretText, { color: colors.text }]}>
              {setupData.secret}
            </Text>
            <TouchableOpacity
              style={[styles.copyButton, { backgroundColor: colors.primary }]}
              onPress={copySecretToClipboard}
            >
              <MaterialCommunityIcons
                name={copiedSecret ? 'check' : 'content-copy'}
                size={20}
                color="#ffffff"
              />
            </TouchableOpacity>
          </View>
          <Text style={[styles.secretHint, { color: colors.textSecondary }]}>
            {copiedSecret ? 'Copié !' : 'Appuyez pour copier'}
          </Text>
        </View>
      )}

      {/* Codes de sauvegarde */}
      {setupData && (
        <View style={[styles.backupCodesContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            3. Codes de sauvegarde
          </Text>
          <Text style={[styles.backupDescription, { color: colors.textSecondary }]}>
            Conservez ces codes en lieu sûr. Vous pouvez les utiliser si vous perdez l'accès à votre appareil.
          </Text>
          <View style={styles.codesGrid}>
            {setupData.backupCodes.map((code, index) => (
              <View key={index} style={[styles.codeItem, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.codeText, { color: colors.text }]}>{code}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Bouton Continuer */}
      <TouchableOpacity
        style={[styles.continueButton, { backgroundColor: colors.primary }, shadows.md]}
        onPress={() => setStep('verify')}
        disabled={!setupData}
      >
        <Text style={styles.continueButtonText}>Continuer</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  const renderVerifyStep = () => (
    <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={[styles.iconContainer, { backgroundColor: colors.success }]}>
          <MaterialCommunityIcons name="shield-check" size={48} color="#ffffff" />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>
          Vérifiez votre code
        </Text>
        <Text style={[styles.description, { color: colors.textSecondary }]}>
          Entrez le code à 6 chiffres généré par votre application d'authentification
        </Text>
      </View>

      <View style={styles.verificationForm}>
        <Text style={[styles.inputLabel, { color: colors.text }]}>
          Code de vérification
        </Text>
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
            (!verificationCode || verifying) && { opacity: 0.6 }
          ]}
          onPress={handleVerifyCode}
          disabled={!verificationCode || verifying}
        >
          <Text style={styles.verifyButtonText}>
            {verifying ? 'Vérification...' : 'Activer le MFA'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => setStep('setup')}
        >
          <Text style={[styles.backButtonText, { color: colors.textSecondary }]}>
            Retour
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <MaterialCommunityIcons name="shield-check" size={64} color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Configuration du MFA...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {step === 'setup' ? renderSetupStep() : renderVerifyStep()}
    </View>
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
  scrollContent: {
    flex: 1,
    padding: spacing.xl,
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
  qrContainer: {
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.subtitle,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  qrCodeWrapper: {
    backgroundColor: 'white',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  qrInfo: {
    ...typography.caption,
    textAlign: 'center',
  },
  secretContainer: {
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    marginBottom: spacing.lg,
  },
  secretBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  secretText: {
    ...typography.body,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    flex: 1,
    letterSpacing: 2,
  },
  copyButton: {
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  secretHint: {
    ...typography.caption,
    textAlign: 'center',
  },
  backupCodesContainer: {
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    marginBottom: spacing.xl,
  },
  backupDescription: {
    ...typography.caption,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  codesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  codeItem: {
    width: '48%',
    padding: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
  codeText: {
    ...typography.caption,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontWeight: '600',
  },
  continueButton: {
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  continueButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: '#ffffff',
  },
  verificationForm: {
    gap: spacing.lg,
  },
  inputLabel: {
    ...typography.body,
    fontWeight: '600',
    textAlign: 'center',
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
  backButton: {
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  backButtonText: {
    ...typography.body,
  },
});
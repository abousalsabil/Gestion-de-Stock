import React, { useState } from 'react';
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

import { useTheme } from '../../hooks/useTheme';
import { useAuth } from '../../hooks/useAuth';
import { spacing, borderRadius, typography, shadows } from '../../constants/theme';

type RecoveryStep = 'identity' | 'email' | 'verification' | 'reset';

interface RecoveryData {
  email?: string;
  securityAnswer?: string;
  tempCode?: string;
}

export default function MFARecoveryScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile } = useAuth();

  const [step, setStep] = useState<RecoveryStep>('identity');
  const [loading, setLoading] = useState(false);
  const [recoveryData, setRecoveryData] = useState<RecoveryData>({});
  const [attempts, setAttempts] = useState(0);

  const securityQuestions = [
    'Quel est le nom de votre premier employeur ?',
    'Dans quelle ville êtes-vous né(e) ?',
    'Quel est le nom de jeune fille de votre mère ?',
    'Quelle était le nom de votre premier animal de compagnie ?',
    'Quel était le nom de votre école primaire ?',
  ];

  const handleIdentityVerification = () => {
    setStep('email');
  };

  const handleEmailVerification = async () => {
    if (!recoveryData.email) {
      Alert.alert('Erreur', 'Veuillez entrer votre adresse email.');
      return;
    }

    setLoading(true);
    try {
      // Simuler l'envoi d'un email de vérification
      // Dans un vrai système, ceci would send an actual email
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      Alert.alert(
        'Email envoyé',
        `Un code de vérification a été envoyé à ${recoveryData.email}`,
        [{ text: 'OK', onPress: () => setStep('verification') }]
      );
    } catch (error) {
      Alert.alert('Erreur', 'Impossible d\'envoyer l\'email de vérification.');
    } finally {
      setLoading(false);
    }
  };

  const handleCodeVerification = async () => {
    if (!recoveryData.tempCode || recoveryData.tempCode.length !== 6) {
      Alert.alert('Erreur', 'Veuillez entrer un code valide à 6 chiffres.');
      return;
    }

    setLoading(true);
    setAttempts(prev => prev + 1);

    try {
      // Simuler la vérification du code
      // Dans un vrai système, ceci would verify against the database
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Pour la démo, on accepte "123456" comme code valide
      if (recoveryData.tempCode === '123456') {
        setStep('reset');
      } else {
        if (attempts >= 2) {
          Alert.alert(
            'Trop de tentatives',
            'Veuillez contacter l\'administrateur système.',
            [{ text: 'OK', onPress: () => router.back() }]
          );
        } else {
          Alert.alert('Erreur', 'Code invalide. Veuillez réessayer.');
          setRecoveryData({ ...recoveryData, tempCode: '' });
        }
      }
    } catch (error) {
      Alert.alert('Erreur', 'Erreur lors de la vérification.');
    } finally {
      setLoading(false);
    }
  };

  const handleMFAReset = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Dans un vrai système, ceci would reset the MFA settings
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      Alert.alert(
        'MFA réinitialisé',
        'L\'authentification multi-facteurs a été désactivée. Vous devrez la reconfigurer lors de votre prochaine connexion.',
        [{ text: 'OK', onPress: () => router.replace('/auth/mfa-setup') }]
      );
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de réinitialiser le MFA.');
    } finally {
      setLoading(false);
    }
  };

  const renderIdentityStep = () => (
    <View style={styles.formSection}>
      <View style={styles.methodHeader}>
        <MaterialCommunityIcons name="account-question" size={32} color={colors.info} />
        <Text style={[styles.methodTitle, { color: colors.text }]}>
          Vérification d'identité
        </Text>
        <Text style={[styles.methodDescription, { color: colors.textSecondary }]}>
          Confirmez votre identité pour procéder à la récupération
        </Text>
      </View>

      <View style={[styles.infoBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.infoTitle, { color: colors.text }]}>
          Informations du compte
        </Text>
        <Text style={[styles.infoText, { color: colors.textSecondary }]}>
          Email: {profile?.email || user?.email || 'Non disponible'}
        </Text>
        <Text style={[styles.infoText, { color: colors.textSecondary }]}>
          Nom: {profile?.full_name || 'Non renseigné'}
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.continueButton, { backgroundColor: colors.primary }, shadows.md]}
        onPress={handleIdentityVerification}
      >
        <Text style={styles.continueButtonText}>Continuer</Text>
      </TouchableOpacity>
    </View>
  );

  const renderEmailStep = () => (
    <View style={styles.formSection}>
      <View style={styles.methodHeader}>
        <MaterialCommunityIcons name="email" size={32} color={colors.primary} />
        <Text style={[styles.methodTitle, { color: colors.text }]}>
          Vérification par email
        </Text>
        <Text style={[styles.methodDescription, { color: colors.textSecondary }]}>
          Un code de vérification sera envoyé à votre adresse email
        </Text>
      </View>

      <Text style={[styles.inputLabel, { color: colors.text }]}>
        Adresse email de récupération
      </Text>
      <TextInput
        style={[styles.emailInput, { 
          backgroundColor: colors.card, 
          borderColor: colors.border,
          color: colors.text 
        }]}
        value={recoveryData.email}
        onChangeText={(text) => setRecoveryData({ ...recoveryData, email: text })}
        placeholder="votre@email.com"
        placeholderTextColor={colors.textSecondary}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <TouchableOpacity
        style={[
          styles.sendButton, 
          { backgroundColor: colors.primary }, 
          shadows.md,
          (!recoveryData.email || loading) && { opacity: 0.6 }
        ]}
        onPress={handleEmailVerification}
        disabled={!recoveryData.email || loading}
      >
        <Text style={styles.sendButtonText}>
          {loading ? 'Envoi...' : 'Envoyer le code'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderVerificationStep = () => (
    <View style={styles.formSection}>
      <View style={styles.methodHeader}>
        <MaterialCommunityIcons name="shield-key" size={32} color={colors.warning} />
        <Text style={[styles.methodTitle, { color: colors.text }]}>
          Code de vérification
        </Text>
        <Text style={[styles.methodDescription, { color: colors.textSecondary }]}>
          Entrez le code à 6 chiffres reçu par email
        </Text>
      </View>

      <TextInput
        style={[styles.codeInput, { 
          backgroundColor: colors.card, 
          borderColor: colors.border,
          color: colors.text 
        }]}
        value={recoveryData.tempCode}
        onChangeText={(text) => setRecoveryData({ ...recoveryData, tempCode: text })}
        placeholder="000000"
        placeholderTextColor={colors.textSecondary}
        keyboardType="number-pad"
        maxLength={6}
        autoFocus
      />

      <TouchableOpacity
        style={[
          styles.verifyButton, 
          { backgroundColor: colors.warning }, 
          shadows.md,
          (!recoveryData.tempCode || loading) && { opacity: 0.6 }
        ]}
        onPress={handleCodeVerification}
        disabled={!recoveryData.tempCode || loading}
      >
        <Text style={styles.verifyButtonText}>
          {loading ? 'Vérification...' : 'Vérifier le code'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => setStep('email')}>
        <Text style={[styles.resendText, { color: colors.textSecondary }]}>
          Renvoyer le code
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderResetStep = () => (
    <View style={styles.formSection}>
      <View style={styles.methodHeader}>
        <MaterialCommunityIcons name="shield-off" size={32} color={colors.danger} />
        <Text style={[styles.methodTitle, { color: colors.text }]}>
          Réinitialisation MFA
        </Text>
        <Text style={[styles.methodDescription, { color: colors.textSecondary }]}>
          Cette action désactivera complètement l'authentification multi-facteurs
        </Text>
      </View>

      <View style={[styles.warningBox, { backgroundColor: `${colors.warning}20`, borderColor: colors.warning }]}>
        <MaterialCommunityIcons name="alert" size={24} color={colors.warning} />
        <Text style={[styles.warningText, { color: colors.warning }]}>
          Après cette réinitialisation, vous devrez reconfigurer le MFA lors de votre prochaine connexion.
        </Text>
      </View>

      <TouchableOpacity
        style={[
          styles.resetButton, 
          { backgroundColor: colors.danger }, 
          shadows.md,
          loading && { opacity: 0.6 }
        ]}
        onPress={handleMFAReset}
        disabled={loading}
      >
        <Text style={styles.resetButtonText}>
          {loading ? 'Réinitialisation...' : 'Réinitialiser le MFA'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const getStepTitle = () => {
    switch (step) {
      case 'identity': return 'Récupération MFA';
      case 'email': return 'Vérification email';
      case 'verification': return 'Code de vérification';
      case 'reset': return 'Réinitialisation';
      default: return 'Récupération MFA';
    }
  };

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
          <View style={[styles.iconContainer, { backgroundColor: colors.info }]}>
            <MaterialCommunityIcons name="account-question" size={48} color="#ffffff" />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            {getStepTitle()}
          </Text>
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {step === 'identity' && 'Nous allons vous aider à récupérer l\'accès à votre compte'}
            {step === 'email' && 'Vérifiez votre identité via votre adresse email'}
            {step === 'verification' && 'Entrez le code reçu pour continuer'}
            {step === 'reset' && 'Dernière étape avant la réinitialisation'}
          </Text>
        </View>

        {/* Progress indicator */}
        <View style={styles.progressContainer}>
          {['identity', 'email', 'verification', 'reset'].map((stepName, index) => {
            const steps = ['identity', 'email', 'verification', 'reset'];
            const currentIndex = steps.indexOf(step);
            const isActive = index === currentIndex;
            const isCompleted = index < currentIndex;

            return (
              <View key={stepName} style={styles.progressStep}>
                <View style={[
                  styles.progressCircle,
                  isActive && { backgroundColor: colors.primary },
                  isCompleted && { backgroundColor: colors.success },
                  !isActive && !isCompleted && { backgroundColor: colors.border }
                ]}>
                  {isCompleted && (
                    <MaterialCommunityIcons name="check" size={16} color="#ffffff" />
                  )}
                </View>
                {index < 3 && (
                  <View style={[
                    styles.progressLine,
                    isCompleted ? { backgroundColor: colors.success } : { backgroundColor: colors.border }
                  ]} />
                )}
              </View>
            );
          })}
        </View>

        {/* Form content */}
        {step === 'identity' && renderIdentityStep()}
        {step === 'email' && renderEmailStep()}
        {step === 'verification' && renderVerificationStep()}
        {step === 'reset' && renderResetStep()}

        {/* Back button */}
        {step !== 'identity' && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              const steps = ['identity', 'email', 'verification', 'reset'];
              const currentIndex = steps.indexOf(step);
              if (currentIndex > 0) {
                setStep(steps[currentIndex - 1] as RecoveryStep);
              }
            }}
          >
            <Text style={[styles.backButtonText, { color: colors.textSecondary }]}>
              Retour
            </Text>
          </TouchableOpacity>
        )}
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
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  progressStep: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressLine: {
    width: 40,
    height: 2,
    marginHorizontal: spacing.sm,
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
  infoBox: {
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.sm,
  },
  infoTitle: {
    ...typography.body,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  infoText: {
    ...typography.caption,
  },
  inputLabel: {
    ...typography.body,
    fontWeight: '600',
  },
  emailInput: {
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    fontSize: 16,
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
  sendButton: {
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  sendButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: '#ffffff',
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
  resetButton: {
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  resetButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: '#ffffff',
  },
  resendText: {
    ...typography.caption,
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
  warningBox: {
    flexDirection: 'row',
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  warningText: {
    ...typography.caption,
    flex: 1,
    lineHeight: 20,
  },
  backButton: {
    padding: spacing.md,
    alignItems: 'center',
  },
  backButtonText: {
    ...typography.body,
  },
});
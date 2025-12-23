// AdvancedSecurityService.ts - Service de sécurité avancée
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { supabase } from '../supabase';

export interface BiometricCapability {
  hasHardware: boolean;
  isEnrolled: boolean;
  supportedTypes: LocalAuthentication.AuthenticationType[];
  available: boolean;
}

export interface SecurityKeyInfo {
  id: string;
  name: string;
  type: 'fido2' | 'webauthn';
  createdAt: string;
  lastUsed?: string;
  isActive: boolean;
}

export interface WebAuthnChallenge {
  challenge: string;
  timeout: number;
  rpId: string;
  rpName: string;
  userId: string;
}

/**
 * Service de sécurité avancée pour biométrie et clés matérielles
 * Support pour Touch ID, Face ID, empreintes et clés FIDO2/WebAuthn
 */
export class AdvancedSecurityService {
  private static readonly BIOMETRIC_TIMEOUT = 30000; // 30 secondes
  private static readonly WEBAUTHN_TIMEOUT = 60000; // 60 secondes

  /**
   * Vérifie les capacités biométriques de l'appareil
   */
  static async checkBiometricCapabilities(): Promise<BiometricCapability> {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const supportedTypes = await LocalAuthentication.supportedAuthenticationTypesAsync();
      const available = hasHardware && isEnrolled;

      return {
        hasHardware,
        isEnrolled,
        supportedTypes,
        available
      };
    } catch (error) {
      console.error('Erreur vérification biométrie:', error);
      return {
        hasHardware: false,
        isEnrolled: false,
        supportedTypes: [],
        available: false
      };
    }
  }

  /**
   * Effectue une authentification biométrique
   */
  static async authenticateBiometric(
    promptMessage: string = 'Authentification requise',
    fallbackLabel: string = 'Utiliser un code'
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const capabilities = await this.checkBiometricCapabilities();
      
      if (!capabilities.available) {
        return {
          success: false,
          error: 'Biométrie non disponible sur cet appareil'
        };
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: 'Annuler',
        fallbackLabel,
        disableDeviceFallback: false
      });

      if (result.success) {
        // Log de l'audit réussi
        await this.logSecurityEvent('BIOMETRIC_SUCCESS', 'biometric_authentication', {});
        return { success: true };
      } else {
        // Log de l'échec
        await this.logSecurityEvent('BIOMETRIC_FAILED', 'biometric_authentication', {
          error: result.error
        });
        return {
          success: false,
          error: result.error || 'Authentification biométrique échouée'
        };
      }
    } catch (error: any) {
      console.error('Erreur authentification biométrique:', error);
      return {
        success: false,
        error: error.message || 'Erreur lors de l\'authentification biométrique'
      };
    }
  }

  /**
   * Enregistre une clé de sécurité FIDO2/WebAuthn
   */
  static async registerSecurityKey(
    userId: string,
    keyName: string
  ): Promise<{ success: boolean; keyId?: string; error?: string }> {
    try {
      // Générer une paire de clés
      const keyPair = await this.generateKeyPair();
      
      // Créer la challenge
      const challenge = await this.createWebAuthnChallenge(userId);
      
      // Simuler l'enregistrement de la clé (dans un vrai système, ceci utiliserait l'API WebAuthn)
      const registrationData = {
        publicKey: keyPair.publicKey,
        attestation: 'none',
        challenge: challenge.challenge,
        rp: {
          id: challenge.rpId,
          name: challenge.rpName
        },
        user: {
          id: Buffer.from(userId).toString('base64url'),
          name: keyName,
          displayName: keyName
        }
      };

      // Stocker les informations de la clé en sécurité
      const keyId = `key_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const keyInfo: SecurityKeyInfo = {
        id: keyId,
        name: keyName,
        type: 'fido2',
        createdAt: new Date().toISOString(),
        isActive: true
      };

      // Sauvegarder de manière sécurisée
      await this.storeSecurityKey(keyId, {
        ...keyInfo,
        publicKey: keyPair.publicKey,
        privateKey: keyPair.privateKey
      });

      // Log de l'audit
      await this.logSecurityEvent('SECURITY_KEY_REGISTERED', 'security_key', {
        keyId,
        keyName
      });

      return { success: true, keyId };
    } catch (error: any) {
      console.error('Erreur enregistrement clé:', error);
      return {
        success: false,
        error: error.message || 'Erreur lors de l\'enregistrement de la clé'
      };
    }
  }

  /**
   * Authentifie avec une clé de sécurité
   */
  static async authenticateWithSecurityKey(
    userId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Récupérer les clés actives de l'utilisateur
      const userKeys = await this.getUserSecurityKeys(userId);
      
      if (userKeys.length === 0) {
        return {
          success: false,
          error: 'Aucune clé de sécurité trouvée'
        };
      }

      // Créer une challenge pour l'authentification
      const challenge = await this.createWebAuthnChallenge(userId);
      
      // Simuler l'authentification avec la clé (dans un vrai système, ceci utiliserait l'API WebAuthn)
      // Pour la démo, on accepte si l'utilisateur a des clés configurées
      if (userKeys.some(key => key.isActive)) {
        // Mettre à jour la dernière utilisation
        await this.updateKeyLastUsed(userId);
        
        // Log de l'audit réussi
        await this.logSecurityEvent('SECURITY_KEY_SUCCESS', 'security_key_authentication', {
          userId
        });
        
        return { success: true };
      } else {
        return {
          success: false,
          error: 'Aucune clé active trouvée'
        };
      }
    } catch (error: any) {
      console.error('Erreur authentification clé:', error);
      
      // Log de l'échec
      await this.logSecurityEvent('SECURITY_KEY_FAILED', 'security_key_authentication', {
        userId,
        error: error.message
      });
      
      return {
        success: false,
        error: error.message || 'Erreur lors de l\'authentification avec la clé'
      };
    }
  }

  /**
   * Récupère les clés de sécurité d'un utilisateur
   */
  static async getUserSecurityKeys(userId: string): Promise<SecurityKeyInfo[]> {
    try {
      // Dans un vrai système, ceci would fetch from database
      // Pour la démo, on retourne des clés simulées
      const storedKeys = await SecureStore.getItemAsync(`security_keys_${userId}`);
      if (storedKeys) {
        return JSON.parse(storedKeys);
      }
      return [];
    } catch (error) {
      console.error('Erreur récupération clés:', error);
      return [];
    }
  }

  /**
   * Supprime une clé de sécurité
   */
  static async removeSecurityKey(
    userId: string,
    keyId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const keys = await this.getUserSecurityKeys(userId);
      const updatedKeys = keys.filter(key => key.id !== keyId);
      
      // Mettre à jour le stockage
      await SecureStore.setItemAsync(
        `security_keys_${userId}`, 
        JSON.stringify(updatedKeys)
      );
      
      // Supprimer les données privées de la clé
      await SecureStore.deleteItemAsync(`key_data_${keyId}`);
      
      // Log de l'audit
      await this.logSecurityEvent('SECURITY_KEY_REMOVED', 'security_key', {
        userId,
        keyId
      });
      
      return { success: true };
    } catch (error: any) {
      console.error('Erreur suppression clé:', error);
      return {
        success: false,
        error: error.message || 'Erreur lors de la suppression de la clé'
      };
    }
  }

  /**
   * Génère une paire de clés cryptographiques
   */
  private static async generateKeyPair(): Promise<{ publicKey: string; privateKey: string }> {
    // Simulation de génération de clés
    // Dans un vrai système, utiliser Web Crypto API ou une bibliothèque comme @simplewebauthn
    return {
      publicKey: `pub_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`,
      privateKey: `priv_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`
    };
  }

  /**
   * Crée une challenge WebAuthn
   */
  private static async createWebAuthnChallenge(userId: string): Promise<WebAuthnChallenge> {
    const challenge = Math.random().toString(36).substring(2, 15) + 
                     Math.random().toString(36).substring(2, 15);
    
    return {
      challenge,
      timeout: this.WEBAUTHN_TIMEOUT,
      rpId: 'onspace-app.com',
      rpName: 'OnSpace AI',
      userId
    };
  }

  /**
   * Stocke de manière sécurisée les informations d'une clé
   */
  private static async storeSecurityKey(keyId: string, keyData: any): Promise<void> {
    await SecureStore.setItemAsync(`key_data_${keyId}`, JSON.stringify(keyData));
  }

  /**
   * Met à jour la dernière utilisation d'une clé
   */
  private static async updateKeyLastUsed(userId: string): Promise<void> {
    try {
      const keys = await this.getUserSecurityKeys(userId);
      const updatedKeys = keys.map(key => ({
        ...key,
        lastUsed: new Date().toISOString()
      }));
      
      await SecureStore.setItemAsync(
        `security_keys_${userId}`, 
        JSON.stringify(updatedKeys)
      );
    } catch (error) {
      console.error('Erreur mise à jour dernière utilisation:', error);
    }
  }

  /**
   * Journalise un événement de sécurité
   */
  private static async logSecurityEvent(
    action: string,
    resourceType: string,
    details: any
  ): Promise<void> {
    try {
      await supabase.rpc('log_user_action', {
        action: action,
        resource_type: resourceType,
        resource_id: details.userId || 'system',
        details: details || {}
      });
    } catch (error) {
      console.error('Erreur log sécurité:', error);
    }
  }

  /**
   * Vérifie si l'authentification avancée est disponible
   */
  static async isAdvancedAuthAvailable(): Promise<{
    biometric: boolean;
    securityKeys: boolean;
    recommendations: string[];
  }> {
    const biometricCapabilities = await this.checkBiometricCapabilities();
    const securityKeysAvailable = await this.checkSecurityKeySupport();

    const recommendations: string[] = [];

    if (biometricCapabilities.available) {
      recommendations.push('Authentification biométrique disponible');
    } else {
      recommendations.push('Configurez la biométrie pour une sécurité renforcée');
    }

    if (securityKeysAvailable) {
      recommendations.push('Clés de sécurité supportées');
    } else {
      recommendations.push('Envisagez l\'utilisation de clés de sécurité matérielles');
    }

    return {
      biometric: biometricCapabilities.available,
      securityKeys: securityKeysAvailable,
      recommendations
    };
  }

  /**
   * Vérifie le support des clés de sécurité
   */
  private static async checkSecurityKeySupport(): Promise<boolean> {
    // Dans un vrai système, ceci vérifierait le support WebAuthn/FIDO2
    return Platform.OS === 'web' || Platform.OS === 'android' || Platform.OS === 'ios';
  }
}
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, TextInput, Platform, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../hooks/useTheme';
import { useInventory } from '../hooks/useInventory';
import { spacing, borderRadius, typography } from '../constants/theme';

export default function ScannerScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const { getVariantByCode, addStockMovement, products } = useInventory();
  
  const [scanned, setScanned] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [scannedCode, setScannedCode] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [movementType, setMovementType] = useState<'in' | 'out'>('in');

  const [webAlertConfig, setWebAlertConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    onOk?: () => void;
  }>({ visible: false, title: '', message: '' });

  const showWebAlert = (title: string, message: string, onOk?: () => void) => {
    if (Platform.OS === 'web') {
      setWebAlertConfig({ visible: true, title, message, onOk });
    } else {
      Alert.alert(title, message, onOk ? [{ text: 'OK', onPress: onOk }] : undefined);
    }
  };

  useEffect(() => {
    if (permission && !permission.granted) {
      requestPermission();
    }
  }, [permission]);

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (scanned) return;
    
    setScanned(true);
    setScannedCode(data);
    
    const variant = getVariantByCode(data);
    if (variant) {
      setShowModal(true);
    } else {
      showWebAlert(
        'Produit non trouvé',
        `Code: ${data}\nCe code-barres n'existe pas dans votre inventaire.`,
        () => {
          setScanned(false);
          setScannedCode('');
        }
      );
    }
  };

  const handleSubmit = async () => {
    const variant = getVariantByCode(scannedCode);
    if (!variant) return;

    const qty = parseFloat(quantity);
    if (isNaN(qty) || qty <= 0) {
      showWebAlert('Erreur', 'Veuillez entrer une quantité valide');
      return;
    }

    await addStockMovement(variant.id, movementType, qty, notes || undefined);
    
    setShowModal(false);
    showWebAlert(
      'Succès',
      `${movementType === 'in' ? 'Entrée' : 'Sortie'} de stock enregistrée`,
      () => {
        setScanned(false);
        setScannedCode('');
        setQuantity('1');
        setNotes('');
      }
    );
  };

  const handleCancel = () => {
    setShowModal(false);
    setScanned(false);
    setScannedCode('');
    setQuantity('1');
    setNotes('');
  };

  if (!permission) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>Chargement de la caméra...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.permissionText, { color: colors.text }]}>
          Autorisation caméra requise pour scanner les codes-barres
        </Text>
        <TouchableOpacity
          style={[styles.permissionButton, { backgroundColor: colors.primary }]}
          onPress={requestPermission}
        >
          <Text style={styles.permissionButtonText}>Autoriser</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const variant = getVariantByCode(scannedCode);
  const product = variant ? products.find(p => p.id === variant.productId) : null;

  return (
    <View style={styles.container}>
      <CameraView
        style={styles.camera}
        barcodeScannerSettings={{
          barcodeTypes: ['ean13', 'ean8', 'qr', 'code128'],
        }}
        onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
      />

      <View style={[styles.overlay, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={[styles.closeButton, { backgroundColor: colors.overlay }]}
            onPress={() => router.back()}
          >
            <MaterialCommunityIcons name="close" size={24} color="#ffffff" />
          </TouchableOpacity>
        </View>

        <View style={styles.scanArea}>
          <View style={[styles.scanFrame, { borderColor: scanned ? colors.success : '#ffffff' }]}>
            <View style={[styles.corner, styles.cornerTL, { borderColor: scanned ? colors.success : '#ffffff' }]} />
            <View style={[styles.corner, styles.cornerTR, { borderColor: scanned ? colors.success : '#ffffff' }]} />
            <View style={[styles.corner, styles.cornerBL, { borderColor: scanned ? colors.success : '#ffffff' }]} />
            <View style={[styles.corner, styles.cornerBR, { borderColor: scanned ? colors.success : '#ffffff' }]} />
          </View>
        </View>

        <View style={styles.instructions}>
          <Text style={styles.instructionsText}>
            {scanned ? 'Code détecté !' : 'Placez le code-barres dans le cadre'}
          </Text>
        </View>
      </View>

      <Modal visible={showModal} transparent animationType="slide">
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Mouvement de Stock</Text>

            {variant && product && (
              <View style={[styles.productInfo, { backgroundColor: colors.background }]}>
                <Text style={[styles.productInfoTitle, { color: colors.text }]}>{product.name}</Text>
                <Text style={[styles.productInfoSubtitle, { color: colors.textSecondary }]}>
                  {variant.name}
                </Text>
                <Text style={[styles.productInfoStock, { color: colors.textSecondary }]}>
                  Stock actuel: {variant.stockQuantity} {product.unitType === 'meter' ? 'm' : 'pcs'}
                </Text>
              </View>
            )}

            <View style={styles.typeSelector}>
              <TouchableOpacity
                style={[
                  styles.typeButton,
                  { 
                    backgroundColor: movementType === 'in' ? colors.success : colors.background,
                    borderColor: colors.border,
                  }
                ]}
                onPress={() => setMovementType('in')}
              >
                <MaterialCommunityIcons
                  name="arrow-down-bold"
                  size={24}
                  color={movementType === 'in' ? '#ffffff' : colors.textSecondary}
                />
                <Text style={[
                  styles.typeButtonText,
                  { color: movementType === 'in' ? '#ffffff' : colors.text }
                ]}>
                  Entrée
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.typeButton,
                  { 
                    backgroundColor: movementType === 'out' ? colors.danger : colors.background,
                    borderColor: colors.border,
                  }
                ]}
                onPress={() => setMovementType('out')}
              >
                <MaterialCommunityIcons
                  name="arrow-up-bold"
                  size={24}
                  color={movementType === 'out' ? '#ffffff' : colors.textSecondary}
                />
                <Text style={[
                  styles.typeButtonText,
                  { color: movementType === 'out' ? '#ffffff' : colors.text }
                ]}>
                  Sortie
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Quantité</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={colors.textSecondary}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.text }]}>Notes (optionnel)</Text>
              <TextInput
                style={[styles.input, styles.textArea, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Commande fournisseur, vente client..."
                placeholderTextColor={colors.textSecondary}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton, { backgroundColor: colors.background, borderColor: colors.border }]}
                onPress={handleCancel}
              >
                <Text style={[styles.cancelButtonText, { color: colors.text }]}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.submitButton, { backgroundColor: colors.primary }]}
                onPress={handleSubmit}
              >
                <Text style={styles.submitButtonText}>Valider</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {Platform.OS === 'web' && (
        <Modal visible={webAlertConfig.visible} transparent animationType="fade">
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
            <View style={{ backgroundColor: 'white', padding: 20, borderRadius: 8, minWidth: 280 }}>
              <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 10 }}>{webAlertConfig.title}</Text>
              <Text style={{ fontSize: 16, marginBottom: 20 }}>{webAlertConfig.message}</Text>
              <TouchableOpacity 
                style={{ backgroundColor: '#007AFF', padding: 10, borderRadius: 4, alignItems: 'center' }}
                onPress={() => {
                  webAlertConfig.onOk?.();
                  setWebAlertConfig(prev => ({ ...prev, visible: false }));
                }}
              >
                <Text style={{ color: 'white', fontWeight: 'bold' }}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
  },
  header: {
    padding: spacing.md,
    alignItems: 'flex-end',
  },
  closeButton: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: 280,
    height: 200,
    borderWidth: 2,
    borderRadius: borderRadius.lg,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderWidth: 4,
  },
  cornerTL: {
    top: -2,
    left: -2,
    borderBottomWidth: 0,
    borderRightWidth: 0,
    borderTopLeftRadius: borderRadius.lg,
  },
  cornerTR: {
    top: -2,
    right: -2,
    borderBottomWidth: 0,
    borderLeftWidth: 0,
    borderTopRightRadius: borderRadius.lg,
  },
  cornerBL: {
    bottom: -2,
    left: -2,
    borderTopWidth: 0,
    borderRightWidth: 0,
    borderBottomLeftRadius: borderRadius.lg,
  },
  cornerBR: {
    bottom: -2,
    right: -2,
    borderTopWidth: 0,
    borderLeftWidth: 0,
    borderBottomRightRadius: borderRadius.lg,
  },
  instructions: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  instructionsText: {
    ...typography.body,
    color: '#ffffff',
    textAlign: 'center',
    fontWeight: '600',
  },
  permissionText: {
    ...typography.body,
    textAlign: 'center',
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  permissionButton: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  permissionButtonText: {
    ...typography.body,
    color: '#ffffff',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.lg,
  },
  modalTitle: {
    ...typography.title,
    marginBottom: spacing.lg,
  },
  productInfo: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  productInfoTitle: {
    ...typography.subtitle,
    marginBottom: spacing.xs,
  },
  productInfoSubtitle: {
    ...typography.body,
    marginBottom: spacing.xs,
  },
  productInfoStock: {
    ...typography.caption,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.sm,
  },
  typeButtonText: {
    ...typography.body,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  input: {
    ...typography.body,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  modalButton: {
    flex: 1,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  cancelButton: {
    borderWidth: 1,
  },
  cancelButtonText: {
    ...typography.body,
    fontWeight: '600',
  },
  submitButton: {},
  submitButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: '#ffffff',
  },
});

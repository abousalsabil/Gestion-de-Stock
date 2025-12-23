import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Alert,
  Modal,
  ScrollView,
} from 'react-native';
import { CameraView, Camera } from 'expo-camera';
import { Ionicons, MaterialIcons, Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
} from 'react-native-reanimated';

import ScannerService, { ScanResult, ProductRecognition } from '../../services/scanner/ScannerService';
import { useStore } from '../../hooks/useStore';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface ScannerInterfaceProps {
  onScanResult: (result: ScanResult) => void;
  onError: (error: string) => void;
  autoFocus?: boolean;
  flashMode?: 'auto' | 'on' | 'off';
  showHistory?: boolean;
  enableAI?: boolean;
}

export const ScannerInterface: React.FC<ScannerInterfaceProps> = ({
  onScanResult,
  onError,
  autoFocus = true,
  flashMode = 'auto',
  showHistory = true,
  enableAI = true,
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<ProductRecognition | null>(null);
  const [lastScan, setLastScan] = useState<ScanResult | null>(null);
  const [scanMode, setScanMode] = useState<'auto' | 'manual' | 'ai'>('auto');
  
  const cameraRef = useRef<CameraView>(null);
  const animation = useSharedValue(0);
  const { currentStore } = useStore();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: animation.value },
    ],
  }));

  useEffect(() => {
    checkCameraPermission();
  }, []);

  useEffect(() => {
    if (isScanning) {
      // Animation de balayage
      animation.value = withRepeat(
        withTiming(200, { duration: 2000 }),
        -1,
        true
      );
    }
  }, [isScanning]);

  const checkCameraPermission = async () => {
    try {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasPermission(status === 'granted');
    } catch (error) {
      console.error('Erreur permission caméra:', error);
      onError('Impossible d\'accéder à la caméra');
    }
  };

  const handleScan = async () => {
    if (!cameraRef.current || isScanning) return;

    try {
      setIsScanning(true);
      
      const scanResult = await ScannerService.captureAndAnalyze(cameraRef.current);
      
      setLastScan(scanResult);
      
      if (scanResult.type === 'visual_ai' && enableAI) {
        // Afficher les suggestions IA
        setAiSuggestions(scanResult.product_id ? null : { 
          product_id: '',
          confidence: scanResult.confidence || 0,
          bounding_box: { x: 0, y: 0, width: 0, height: 0 },
          recognized_features: [],
          suggested_products: []
        });
      }
      
      onScanResult(scanResult);
      
    } catch (error) {
      console.error('Erreur lors du scan:', error);
      onError('Échec du scan. Veuillez réessayer.');
    } finally {
      setIsScanning(false);
    }
  };

  const toggleFlash = async () => {
    if (cameraRef.current) {
      try {
        const newFlashMode = !flashEnabled;
        setFlashEnabled(newFlashMode);
        
        // Configuration du flash selon le mode
        if (newFlashMode) {
          await cameraRef.current.takePictureAsync({ flash: 'on' });
        }
      } catch (error) {
        console.error('Erreur flash:', error);
      }
    }
  };

  const switchScanMode = (mode: 'auto' | 'manual' | 'ai') => {
    setScanMode(mode);
    
    // Animation de transition
    animation.value = withTiming(0, { duration: 300 });
  };

  const renderScannerOverlay = () => (
    <View style={styles.overlay}>
      {/* Zone de scan centrale */}
      <View style={styles.scanArea}>
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.1)', 'transparent']}
          style={styles.scanFrame}
        >
          <View style={styles.scanCorners}>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />
          </View>
        </LinearGradient>
        
        {/* Animation de balayage */}
        <Animated.View style={[styles.scanLine, animatedStyle]} />
      </View>

      {/* Instructions */}
      <View style={styles.instructionContainer}>
        <Text style={styles.instructionText}>
          {scanMode === 'ai' 
            ? 'Placez le produit dans le cadre pour la reconnaissance IA'
            : scanMode === 'manual'
            ? 'Saisissez manuellement le code ou utilisez le clavier'
            : 'Centrez le code-barres ou QR dans le cadre'
          }
        </Text>
      </View>
    </View>
  );

  const renderControls = () => (
    <View style={styles.controlsContainer}>
      {/* Boutons principaux */}
      <View style={styles.mainControls}>
        <TouchableOpacity
          style={[styles.controlButton, styles.secondaryButton]}
          onPress={toggleFlash}
        >
          <Ionicons
            name={flashEnabled ? 'flash' : 'flash-off'}
            size={24}
            color="#fff"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.scanButton, isScanning && styles.scanButtonActive]}
          onPress={handleScan}
          disabled={isScanning}
        >
          <Ionicons
            name={isScanning ? 'hourglass' : 'scan'}
            size={32}
            color="#fff"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.controlButton, styles.secondaryButton]}
          onPress={() => setAiSuggestions(null)}
        >
          <MaterialIcons name="history" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Sélecteur de mode */}
      <View style={styles.modeSelector}>
        <TouchableOpacity
          style={[styles.modeButton, scanMode === 'auto' && styles.modeButtonActive]}
          onPress={() => switchScanMode('auto')}
        >
          <Text style={[styles.modeText, scanMode === 'auto' && styles.modeTextActive]}>
            Auto
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.modeButton, scanMode === 'manual' && styles.modeButtonActive]}
          onPress={() => switchScanMode('manual')}
        >
          <Text style={[styles.modeText, scanMode === 'manual' && styles.modeTextActive]}>
            Manuel
          </Text>
        </TouchableOpacity>
        
        {enableAI && (
          <TouchableOpacity
            style={[styles.modeButton, scanMode === 'ai' && styles.modeButtonActive]}
            onPress={() => switchScanMode('ai')}
          >
            <Text style={[styles.modeText, scanMode === 'ai' && styles.modeTextActive]}>
              IA
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderAISuggestions = () => {
    if (!aiSuggestions || !lastScan) return null;

    return (
      <Modal
        visible={true}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setAiSuggestions(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.aiModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Suggestions IA</Text>
              <TouchableOpacity onPress={() => setAiSuggestions(null)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              <Text style={styles.confidenceText}>
                Confiance: {Math.round((aiSuggestions.confidence || 0) * 100)}%
              </Text>

              {aiSuggestions.suggested_products.map((product, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.productSuggestion}
                  onPress={() => {
                    onScanResult({
                      ...lastScan,
                      product_id: product.id,
                      confidence: product.confidence,
                    });
                    setAiSuggestions(null);
                  }}
                >
                  <View style={styles.productInfo}>
                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={styles.productConfidence}>
                      {Math.round(product.confidence * 100)}% de confiance
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  if (hasPermission === null) {
    return (
      <View style={styles.container}>
        <Text>Demande d'accès à la caméra...</Text>
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={styles.container}>
        <Ionicons name="camera-outline" size={64} color="#ccc" />
        <Text style={styles.errorText}>
          Accès à la caméra refusé
        </Text>
        <TouchableOpacity
          style={styles.permissionButton}
          onPress={checkCameraPermission}
        >
          <Text style={styles.permissionButtonText}>
            Autoriser l'accès
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing="back"
        autofocus={autoFocus ? 'on' : 'off'}
        zoom={1}
      >
        {renderScannerOverlay()}
        {renderControls()}
      </CameraView>

      {renderAISuggestions()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanArea: {
    width: screenWidth * 0.7,
    height: screenHeight * 0.3,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  scanFrame: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanCorners: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  corner: {
    position: 'absolute',
    width: 25,
    height: 25,
    borderColor: '#fff',
    borderWidth: 3,
  },
  topLeft: {
    top: -1,
    left: -1,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  topRight: {
    top: -1,
    right: -1,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
  },
  bottomLeft: {
    bottom: -1,
    left: -1,
    borderRightWidth: 0,
    borderTopWidth: 0,
  },
  bottomRight: {
    bottom: -1,
    right: -1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
  },
  scanLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#007AFF',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 5,
  },
  instructionContainer: {
    marginTop: 30,
    paddingHorizontal: 20,
  },
  instructionText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    fontWeight: '500',
  },
  controlsContainer: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  mainControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  controlButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryButton: {
    backdropFilter: 'blur(10px)',
  },
  scanButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 30,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  scanButtonActive: {
    backgroundColor: '#0056CC',
  },
  modeSelector: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 25,
    padding: 4,
    backdropFilter: 'blur(10px)',
  },
  modeButton: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  modeButtonActive: {
    backgroundColor: '#007AFF',
  },
  modeText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  modeTextActive: {
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiModal: {
    backgroundColor: '#fff',
    borderRadius: 12,
    width: '90%',
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  modalContent: {
    padding: 20,
  },
  confidenceText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
  },
  productSuggestion: {
    padding: 15,
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    marginBottom: 10,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  productConfidence: {
    fontSize: 14,
    color: '#666',
  },
  errorText: {
    color: '#f00',
    textAlign: 'center',
    marginTop: 20,
    fontSize: 16,
  },
  permissionButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 20,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ScannerInterface;
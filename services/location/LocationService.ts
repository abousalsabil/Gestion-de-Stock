import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { Geolocation } from '../../types/extended';

export interface LocationResult {
  success: boolean;
  location?: Geolocation;
  error?: string;
  timestamp: number;
}

export interface StoreLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address?: string;
  distance?: number; // Distance en mètres
}

export interface LocationConfig {
  accuracy: Location.Accuracy;
  timeout: number;
  maximumAge: number;
  enableBackgroundUpdates: boolean;
  batteryOptimization: boolean;
}

export class LocationService {
  private static instance: LocationService;
  private locationEnabled = false;
  private backgroundSubscription: Location.LocationSubscription | null = null;
  private config: LocationConfig = {
    accuracy: Location.Accuracy.Balanced,
    timeout: 15000,
    maximumAge: 60000,
    enableBackgroundUpdates: true,
    batteryOptimization: true,
  };

  private constructor() {}

  public static getInstance(): LocationService {
    if (!LocationService.instance) {
      LocationService.instance = new LocationService();
    }
    return LocationService.instance;
  }

  /**
   * Demande les permissions de localisation
   */
  public async requestPermissions(): Promise<boolean> {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return false;
      }

      // Permission pour la localisation en arrière-plan
      if (Platform.OS === 'ios') {
        const backgroundStatus = await Location.requestBackgroundPermissionsAsync();
        return backgroundStatus.status === 'granted';
      }

      return true;
    } catch (error) {
      console.error('Erreur demande permissions localisation:', error);
      return false;
    }
  }

  /**
   * Vérifie si la localisation est activée
   */
  public async isLocationEnabled(): Promise<boolean> {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      this.locationEnabled = status === 'granted';
      return this.isLocationEnabled;
    } catch (error) {
      console.error('Erreur vérification localisation:', error);
      return false;
    }
  }

  /**
   * Obtient la position actuelle avec optimisation batterie
   */
  public async getCurrentLocation(): Promise<LocationResult> {
    try {
      if (!await this.isLocationEnabled()) {
        return {
          success: false,
          error: 'Localisation non autorisée',
          timestamp: Date.now(),
        };
      }

      // Optimisation batterie : utiliser GPS uniquement si nécessaire
      const accuracy = this.config.batteryOptimization 
        ? Location.Accuracy.Balanced 
        : Location.Accuracy.High;

      const location = await Location.getCurrentPositionAsync({
        accuracy,

      });

      return {
        success: true,
        location: {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          accuracy: location.coords.accuracy,
        },
        timestamp: Date.now(),
      };
    } catch (error: any) {
      console.error('Erreur récupération position:', error);
      return {
        success: false,
        error: error.message || 'Erreur récupération position',
        timestamp: Date.now(),
      };
    }
  }

  /**
   * Calcule la distance entre deux points géographiques (formule de Haversine)
   */
  public calculateDistance(
    lat1: number, 
    lon1: number, 
    lat2: number, 
    lon2: number
  ): number {
    const R = 6371000; // Rayon de la Terre en mètres
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance en mètres
  }

  /**
   * Trouve le magasin le plus proche
   */
  public async findNearestStore(
    stores: StoreLocation[],
    currentLocation?: Geolocation
  ): Promise<{ store: StoreLocation | null; distance: number }> {
    if (!currentLocation) {
      const locationResult = await this.getCurrentLocation();
      if (!locationResult.success || !locationResult.location) {
        return { store: null, distance: Infinity };
      }
      currentLocation = locationResult.location;
    }

    let nearestStore: StoreLocation | null = null;
    let minDistance = Infinity;

    for (const store of stores) {
      const distance = this.calculateDistance(
        currentLocation.latitude,
        currentLocation.longitude,
        store.latitude,
        store.longitude
      );

      if (distance < minDistance) {
        minDistance = distance;
        nearestStore = { ...store, distance };
      }
    }

    return { store: nearestStore, distance: minDistance };
  }

  /**
   * Démarre la localisation en arrière-plan pour détection automatique
   */
  public startBackgroundLocation(
    onLocationChange: (location: Geolocation) => void,
    onStoreChange?: (store: StoreLocation) => void
  ): Promise<boolean> {
    if (!this.config.enableBackgroundUpdates) {
      return Promise.resolve(false);
    }

    return new Promise(async (resolve) => {
      try {
        // Optimisation batterie : utiliser une précision plus faible
        const accuracy = this.config.batteryOptimization 
          ? Location.Accuracy.Low 
          : Location.Accuracy.Balanced;

        this.backgroundSubscription = await Location.watchPositionAsync(
          {
            accuracy,
            timeInterval: 30000, // 30 secondes
            distanceInterval: 100, // 100 mètres
          },
          (location) => {
            const currentLocation: Geolocation = {
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
              accuracy: location.coords.accuracy || undefined,
            };

            onLocationChange(currentLocation);

            // Si on a des magasins et un callback pour changement de magasin
            if (onStoreChange) {
              // Note: Cette logique sera appelée depuis le contexte Store
              onStoreChange({
                id: '',
                name: '',
                latitude: currentLocation.latitude,
                longitude: currentLocation.longitude,
              });
            }
          }
        );

        resolve(true);
      } catch (error) {
        console.error('Erreur démarrage localisation arrière-plan:', error);
        resolve(false);
      }
    });
  }

  /**
   * Arrête la localisation en arrière-plan
   */
  public stopBackgroundLocation(): void {
    if (this.backgroundSubscription) {
      this.backgroundSubscription.remove();
      this.backgroundSubscription = null;
    }
  }

  /**
   * Configure les paramètres de localisation
   */
  public updateConfig(config: Partial<LocationConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Obtient l'état actuel de la configuration
   */
  public getConfig(): LocationConfig {
    return { ...this.config };
  }

  /**
   * Calcule l'accuracy moyenne d'une série de positions
   */
  public calculateAccuracy(positions: Geolocation[]): number {
    if (positions.length === 0) return 0;
    
    const totalAccuracy = positions.reduce((sum, pos) => sum + (pos.accuracy || 0), 0);
    return totalAccuracy / positions.length;
  }

  /**
   * Évalue la qualité du signal GPS
   */
  public evaluateSignalQuality(location: Geolocation): 'excellent' | 'good' | 'fair' | 'poor' {
    const accuracy = location.accuracy || 999;
    
    if (accuracy <= 10) return 'excellent';
    if (accuracy <= 50) return 'good';
    if (accuracy <= 100) return 'fair';
    return 'poor';
  }

  /**
   * Vérifie si la position est dans les limites d'un magasin
   */
  public isWithinStoreBounds(
    userLocation: Geolocation,
    storeLocation: StoreLocation,
    radiusMeters: number = 50
  ): boolean {
    const distance = this.calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      storeLocation.latitude,
      storeLocation.longitude
    );
    
    return distance <= radiusMeters;
  }

  /**
   * Nettoie les ressources
   */
  public dispose(): void {
    this.stopBackgroundLocation();
  }
}

// Export singleton instance
export const locationService = LocationService.getInstance();
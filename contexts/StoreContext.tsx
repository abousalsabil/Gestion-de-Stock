import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { Store, UserRole, RolePermissions } from '../types/extended';
import { supabase } from '../services/supabase';
import { offlineStorageService } from '../services/storage/OfflineStorageService';
import { backgroundSyncService } from '../services/sync/BackgroundSyncService';
import { locationService, StoreLocation } from '../services/location/LocationService';

export interface StoreContextType {
  // État actuel
  currentStore: Store | null;
  availableStores: Store[];
  userRoles: UserRole[];
  currentPermissions: RolePermissions | null;
  
  // État de l'interface
  isLoading: boolean;
  isLocationEnabled: boolean;
  isLocationLoading: boolean;
  nearestStore: StoreLocation | null;
  storeHistory: Store[];
  favoriteStores: Store[];
  
  // Méthodes principales
  selectStore: (storeId: string, autoDetect?: boolean) => Promise<boolean>;
  refreshStores: () => Promise<void>;
  refreshUserRoles: () => Promise<void>;
  enableLocation: () => Promise<boolean>;
  detectNearestStore: () => Promise<Store | null>;
  
  // Gestion des favoris et historique
  toggleFavoriteStore: (storeId: string) => Promise<void>;
  getStoreHistory: () => Store[];
  clearStoreHistory: () => Promise<void>;
  
  // Permissions
  hasPermission: (permission: string) => boolean;
  getPermissionsForStore: (storeId: string) => RolePermissions | null;
  canAccessStore: (storeId: string) => boolean;
  
  // Géolocalisation
  updateLocationPermission: (granted: boolean) => void;
  getCurrentLocation: () => Promise<{ latitude: number; longitude: number } | null>;
  
  // Synchronisation
  syncStoreData: () => Promise<boolean>;
  isStoreDataSynced: (storeId: string) => boolean;
  getLastSyncTime: (storeId: string) => number;
}

export const StoreContext = createContext<StoreContextType | undefined>(undefined);

interface StoreContextProviderProps {
  children: ReactNode;
}

interface StoreState {
  currentStore: Store | null;
  availableStores: Store[];
  userRoles: UserRole[];
  currentPermissions: RolePermissions | null;
  storeHistory: Store[];
  favoriteStores: Store[];
  isLocationEnabled: boolean;
  isLocationLoading: boolean;
  nearestStore: StoreLocation | null;
  isLoading: boolean;
}

export function StoreContextProvider({ children }: StoreContextProviderProps) {
  const [state, setState] = useState<StoreState>({
    currentStore: null,
    availableStores: [],
    userRoles: [],
    currentPermissions: null,
    storeHistory: [],
    favoriteStores: [],
    isLocationEnabled: false,
    isLocationLoading: false,
    nearestStore: null,
    isLoading: true,
  });

  // Fonctions d'aide privées
  const loadCachedStores = async (): Promise<void> => {
    try {
      const cachedStores = await offlineStorageService.searchInCache('stores', '', ['name']);
      
      if (cachedStores.length > 0) {
        setState(prev => ({ ...prev, availableStores: cachedStores }));
      }
      
      await refreshStores();
    } catch (error) {
      console.error('Erreur chargement magasins:', error);
    }
  };

  const loadUserPreferences = async (): Promise<void> => {
    try {
      const cachedHistory = await offlineStorageService.getCachedData('user_preferences', 'store_history');
      const cachedFavorites = await offlineStorageService.getCachedData('user_preferences', 'favorite_stores');
      
      if (cachedHistory) {
        setState(prev => ({ ...prev, storeHistory: cachedHistory }));
      }
      
      if (cachedFavorites) {
        setState(prev => ({ ...prev, favoriteStores: cachedFavorites }));
      }
    } catch (error) {
      console.error('Erreur chargement préférences:', error);
    }
  };

  const checkLocationPermission = async (): Promise<void> => {
    try {
      const hasPermission = await locationService.isLocationEnabled();
      setState(prev => ({ ...prev, isLocationEnabled: hasPermission }));
    } catch (error) {
      console.error('Erreur vérification localisation:', error);
      setState(prev => ({ ...prev, isLocationEnabled: false }));
    }
  };

  const addToStoreHistory = async (store: Store): Promise<void> => {
    try {
      const newHistory = [store, ...state.storeHistory.filter(s => s.id !== store.id)].slice(0, 10);
      
      setState(prev => ({ ...prev, storeHistory: newHistory }));
      
      await offlineStorageService.cacheData('user_preferences', 'store_history', newHistory);
    } catch (error) {
      console.error('Erreur ajout historique:', error);
    }
  };

  const loadStoreData = async (storeId: string): Promise<void> => {
    try {
      await refreshUserRoles();
      
      const storeData = await offlineStorageService.getCachedData('stores', storeId);
      if (!storeData) {
        await syncStoreData();
      }
    } catch (error) {
      console.error('Erreur chargement données magasin:', error);
    }
  };

  const handleLocationChange = async (location: any) => {
    if (state.currentStore) {
      const storeLocation: StoreLocation = {
        id: state.currentStore.id,
        name: state.currentStore.name,
        latitude: 0,
        longitude: 0,
        address: state.currentStore.address,
      };

      const isInBounds = locationService.isWithinStoreBounds(location, storeLocation);
      
      if (!isInBounds) {
        await detectNearestStore();
      }
    }
  };

  const handleStoreChange = (store: StoreLocation) => {
    console.log('Changement de magasin détecté:', store.name);
  };

  // Initialisation du contexte
  useEffect(() => {
    initializeStoreContext();
  }, []);

  const initializeStoreContext = async (): Promise<void> => {
    try {
      setState(prev => ({ ...prev, isLoading: true }));

      await loadCachedStores();
      await loadUserPreferences();
      await checkLocationPermission();
      await backgroundSyncService.initialize();
      
      setState(prev => ({ ...prev, isLoading: false }));
    } catch (error) {
      console.error('Erreur initialisation contexte magasin:', error);
      setState(prev => ({ ...prev, isLoading: false }));
    }
  };

  // Fonctions publiques
  const selectStore = async (storeId: string, autoDetect: boolean = false): Promise<boolean> => {
    try {
      const store = state.availableStores.find(s => s.id === storeId);
      if (!store) {
        console.error('Magasin non trouvé:', storeId);
        return false;
      }

      if (!canAccessStore(storeId)) {
        console.error('Accès refusé au magasin:', storeId);
        return false;
      }

      setState(prev => ({ 
        ...prev, 
        currentStore: store,
        currentPermissions: getPermissionsForStore(storeId)
      }));

      await addToStoreHistory(store);
      await loadStoreData(storeId);

      if (autoDetect) {
        console.log(`Changement automatique vers le magasin: ${store.name}`);
      }

      return true;
    } catch (error) {
      console.error('Erreur sélection magasin:', error);
      return false;
    }
  };

  const refreshStores = async (): Promise<void> => {
    try {
      const { data: stores, error } = await supabase
        .from('stores')
        .select('*')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;

      setState(prev => ({ ...prev, availableStores: stores || [] }));

      for (const store of stores || []) {
        await offlineStorageService.cacheData('stores', store.id, store);
      }
    } catch (error) {
      console.error('Erreur rafraîchissement magasins:', error);
    }
  };

  const refreshUserRoles = async (): Promise<void> => {
    try {
      const { data: roles, error } = await supabase
        .from('user_roles')
        .select(`
          *,
          roles (
            id,
            name,
            label,
            permissions
          ),
          stores (
            id,
            name
          )
        `)
        .eq('expires_at', null);

      if (error) throw error;

      setState(prev => ({ ...prev, userRoles: roles || [] }));
      
      for (const role of roles || []) {
        await offlineStorageService.cacheData('user_roles', role.id, role);
      }
    } catch (error) {
      console.error('Erreur rafraîchissement rôles:', error);
    }
  };

  const enableLocation = async (): Promise<boolean> => {
    try {
      setState(prev => ({ ...prev, isLocationLoading: true }));
      
      const granted = await locationService.requestPermissions();
      
      setState(prev => ({ 
        ...prev, 
        isLocationEnabled: granted,
        isLocationLoading: false 
      }));
      
      if (granted) {
        await locationService.startBackgroundLocation(
          handleLocationChange,
          handleStoreChange
        );
      }
      
      return granted;
    } catch (error) {
      console.error('Erreur activation localisation:', error);
      setState(prev => ({ ...prev, isLocationLoading: false }));
      return false;
    }
  };

  const detectNearestStore = async (): Promise<Store | null> => {
    try {
      if (!state.isLocationEnabled) return null;

      setState(prev => ({ ...prev, isLocationLoading: true }));

      const locationResult = await locationService.getCurrentLocation();
      if (!locationResult.success || !locationResult.location) {
        setState(prev => ({ ...prev, isLocationLoading: false }));
        return null;
      }

      const storeLocations: StoreLocation[] = state.availableStores.map(store => ({
        id: store.id,
        name: store.name,
        latitude: 0,
        longitude: 0,
        address: store.address,
      }));

      const { store: nearestStore, distance } = await locationService.findNearestStore(
        storeLocations,
        locationResult.location
      );

      if (nearestStore && distance < 100) {
        setState(prev => ({ 
          ...prev, 
          nearestStore,
          isLocationLoading: false 
        }));

        if (canAccessStore(nearestStore.id)) {
          await selectStore(nearestStore.id, true);
        }

        return state.availableStores.find(s => s.id === nearestStore.id) || null;
      }

      setState(prev => ({ ...prev, isLocationLoading: false }));
      return null;
    } catch (error) {
      console.error('Erreur détection magasin proche:', error);
      setState(prev => ({ ...prev, isLocationLoading: false }));
      return null;
    }
  };

  const toggleFavoriteStore = async (storeId: string): Promise<void> => {
    try {
      const store = state.availableStores.find(s => s.id === storeId);
      if (!store) return;

      const isFavorite = state.favoriteStores.some(s => s.id === storeId);
      let newFavorites: Store[];

      if (isFavorite) {
        newFavorites = state.favoriteStores.filter(s => s.id !== storeId);
      } else {
        newFavorites = [...state.favoriteStores, store];
      }

      setState(prev => ({ ...prev, favoriteStores: newFavorites }));
      
      await offlineStorageService.cacheData('user_preferences', 'favorite_stores', newFavorites);
    } catch (error) {
      console.error('Erreur toggle favoris:', error);
    }
  };

  const getStoreHistory = (): Store[] => {
    return state.storeHistory;
  };

  const clearStoreHistory = async (): Promise<void> => {
    try {
      setState(prev => ({ ...prev, storeHistory: [] }));
      await offlineStorageService.removeFromCache('user_preferences', 'store_history');
    } catch (error) {
      console.error('Erreur nettoyage historique:', error);
    }
  };

  const hasPermission = (permission: string): boolean => {
    if (!state.currentPermissions) return false;
    return (state.currentPermissions as any)[permission] === true;
  };

  const getPermissionsForStore = (storeId: string): RolePermissions | null => {
    const userRole = state.userRoles.find(ur => ur.store_id === storeId);
    if (!userRole) return null;

    // TODO: Récupérer les permissions depuis userRole
    return null;
  };

  const canAccessStore = (storeId: string): boolean => {
    const userRole = state.userRoles.find(ur => ur.store_id === storeId);
    return !!userRole;
  };

  const updateLocationPermission = (granted: boolean): void => {
    setState(prev => ({ ...prev, isLocationEnabled: granted }));
  };

  const getCurrentLocation = async (): Promise<{ latitude: number; longitude: number } | null> => {
    try {
      const locationResult = await locationService.getCurrentLocation();
      if (locationResult.success && locationResult.location) {
        return {
          latitude: locationResult.location.latitude,
          longitude: locationResult.location.longitude,
        };
      }
      return null;
    } catch (error) {
      console.error('Erreur récupération position:', error);
      return null;
    }
  };

  const syncStoreData = async (): Promise<boolean> => {
    try {
      const result = await backgroundSyncService.forceSync();
      return result.success;
    } catch (error) {
      console.error('Erreur synchronisation données:', error);
      return false;
    }
  };

  const isStoreDataSynced = (storeId: string): boolean => {
    const lastSync = getLastSyncTime(storeId);
    return Date.now() - lastSync < 5 * 60 * 1000;
  };

  const getLastSyncTime = (storeId: string): number => {
    const cached = await offlineStorageService.getCachedData('sync_metadata', storeId);
    return (cached as any)?.lastSyncTime || 0;
  };

  return (
    <StoreContext.Provider
      value={{
        // État actuel
        currentStore: state.currentStore,
        availableStores: state.availableStores,
        userRoles: state.userRoles,
        currentPermissions: state.currentPermissions,
        
        // État interface
        isLoading: state.isLoading,
        isLocationEnabled: state.isLocationEnabled,
        isLocationLoading: state.isLocationLoading,
        nearestStore: state.nearestStore,
        storeHistory: state.storeHistory,
        favoriteStores: state.favoriteStores,
        
        // Méthodes principales
        selectStore,
        refreshStores,
        refreshUserRoles,
        enableLocation,
        detectNearestStore,
        
        // Favoris et historique
        toggleFavoriteStore,
        getStoreHistory,
        clearStoreHistory,
        
        // Permissions
        hasPermission,
        getPermissionsForStore,
        canAccessStore,
        
        // Géolocalisation
        updateLocationPermission,
        getCurrentLocation,
        
        // Synchronisation
        syncStoreData,
        isStoreDataSynced,
        getLastSyncTime,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}
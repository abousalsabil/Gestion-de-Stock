import { Tabs } from 'expo-router';
import { LayoutDashboard, Package, ArrowUpDown } from 'lucide-react-native';
import { useTheme } from '../../hooks/useTheme';
import { Platform, View } from 'react-native';
import { StoreIndicator } from '../../components/stores/StoreIndicator';
import { SyncStatusIndicator } from '../../components/sync/SyncStatusIndicator';

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1 }}>
      {/* Indicateur de magasin en haut */}
      <StoreIndicator compact={true} showLocationInfo={true} />
      
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            height: Platform.select({ ios: 88, android: 68, default: 70 }),
            paddingBottom: Platform.select({ ios: 24, android: 12, default: 12 }),
            paddingTop: 8,
            paddingHorizontal: 32,
            justifyContent: 'space-around',
          },
        }}
      >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tableau de bord',
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: 'Inventaire',
          tabBarIcon: ({ color, size }) => (
            <Package size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="movements"
        options={{
          title: 'Mouvements',
          tabBarIcon: ({ color, size }) => (
            <ArrowUpDown size={size} color={color} />
          ),
        }}
      />
      </Tabs>
      
      {/* Indicateur de synchronisation */}
      <SyncStatusIndicator position="top-right" size="small" />
    </View>
  );
}

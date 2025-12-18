import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { useAuth } from '../../hooks/useAuth';
import { useUserRoles } from '../../hooks/useUserRoles';
import { supabase } from '../../services/supabase';
import { Profile, Role, UserRole } from '../../types';
import { spacing, borderRadius, typography, shadows } from '../../constants/theme';

export default function RolesManagementScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { isAdmin } = useUserRoles();

  const [users, setUsers] = useState<Profile[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [userRoles, setUserRoles] = useState<UserRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [showRoleModal, setShowRoleModal] = useState(false);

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
    if (!isAdmin()) {
      showWebAlert(
        'Accès refusé',
        'Vous devez être administrateur pour accéder à cette page.',
        () => router.back()
      );
      return;
    }
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      const [usersRes, rolesRes, userRolesRes] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('roles').select('*').order('name'),
        supabase.from('user_roles').select('*'),
      ]);

      if (usersRes.error) throw usersRes.error;
      if (rolesRes.error) throw rolesRes.error;
      if (userRolesRes.error) throw userRolesRes.error;

      setUsers(usersRes.data || []);
      setRoles(rolesRes.data || []);
      setUserRoles(userRolesRes.data || []);
    } catch (error: any) {
      console.error('Error loading data:', error);
      showWebAlert('Erreur', error.message || 'Erreur lors du chargement des données');
    } finally {
      setLoading(false);
    }
  };

  const getUserRoles = (userId: string): Role[] => {
    const userRoleIds = userRoles.filter(ur => ur.user_id === userId).map(ur => ur.role_id);
    return roles.filter(r => userRoleIds.includes(r.id));
  };

  const hasUserRole = (userId: string, roleId: string): boolean => {
    return userRoles.some(ur => ur.user_id === userId && ur.role_id === roleId);
  };

  const toggleUserRole = async (targetUserId: string, roleId: string) => {
    try {
      const hasRole = hasUserRole(targetUserId, roleId);

      if (hasRole) {
        const userRole = userRoles.find(ur => ur.user_id === targetUserId && ur.role_id === roleId);
        if (userRole) {
          const { error } = await supabase
            .from('user_roles')
            .delete()
            .eq('id', userRole.id);

          if (error) throw error;
        }
      } else {
        const { error } = await supabase
          .from('user_roles')
          .insert({
            user_id: targetUserId,
            role_id: roleId,
            assigned_by: user?.id,
          });

        if (error) throw error;
      }

      await loadData();
      showWebAlert('Succès', `Rôle ${hasRole ? 'retiré' : 'attribué'} avec succès`);
    } catch (error: any) {
      console.error('Error toggling role:', error);
      showWebAlert('Erreur', error.message || 'Erreur lors de la modification du rôle');
    }
  };

  const getRoleIcon = (roleName: string) => {
    switch (roleName) {
      case 'admin': return 'shield-crown';
      case 'buyer': return 'cart';
      case 'stock_manager': return 'package-variant';
      case 'seller': return 'cash-register';
      default: return 'account';
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: colors.card }]}
          onPress={() => router.back()}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Gestion des Rôles</Text>
        <View style={{ width: 48 }} />
      </View>

      <FlatList
        data={users}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const userRolesList = getUserRoles(item.id);
          return (
            <TouchableOpacity
              style={[styles.userCard, { backgroundColor: colors.card, borderColor: colors.border }, shadows.sm]}
              onPress={() => {
                setSelectedUser(item);
                setShowRoleModal(true);
              }}
              activeOpacity={0.7}
            >
              <View style={styles.userHeader}>
                <View style={[styles.userAvatar, { backgroundColor: colors.primary }]}>
                  <Text style={styles.userAvatarText}>
                    {(item.full_name || item.email).charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.userInfo}>
                  <Text style={[styles.userName, { color: colors.text }]}>
                    {item.full_name || 'Sans nom'}
                  </Text>
                  <Text style={[styles.userEmail, { color: colors.textSecondary }]}>
                    {item.email}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textSecondary} />
              </View>

              <View style={styles.rolesContainer}>
                {userRolesList.length === 0 ? (
                  <Text style={[styles.noRolesText, { color: colors.textSecondary }]}>
                    Aucun rôle attribué
                  </Text>
                ) : (
                  userRolesList.map(role => (
                    <View
                      key={role.id}
                      style={[styles.roleChip, { backgroundColor: `${colors.primary}20` }]}
                    >
                      <MaterialCommunityIcons
                        name={getRoleIcon(role.name) as any}
                        size={14}
                        color={colors.primary}
                      />
                      <Text style={[styles.roleChipText, { color: colors.primary }]}>
                        {role.label}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <Modal visible={showRoleModal} transparent animationType="slide">
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Gérer les rôles
              </Text>
              <TouchableOpacity onPress={() => setShowRoleModal(false)}>
                <MaterialCommunityIcons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            {selectedUser && (
              <View style={[styles.selectedUserInfo, { backgroundColor: colors.background }]}>
                <Text style={[styles.selectedUserName, { color: colors.text }]}>
                  {selectedUser.full_name || 'Sans nom'}
                </Text>
                <Text style={[styles.selectedUserEmail, { color: colors.textSecondary }]}>
                  {selectedUser.email}
                </Text>
              </View>
            )}

            <View style={styles.rolesList}>
              {roles.map(role => {
                const isAssigned = selectedUser ? hasUserRole(selectedUser.id, role.id) : false;
                return (
                  <TouchableOpacity
                    key={role.id}
                    style={[
                      styles.roleItem,
                      {
                        backgroundColor: isAssigned ? `${colors.primary}20` : colors.background,
                        borderColor: isAssigned ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => selectedUser && toggleUserRole(selectedUser.id, role.id)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.roleItemHeader}>
                      <MaterialCommunityIcons
                        name={getRoleIcon(role.name) as any}
                        size={24}
                        color={isAssigned ? colors.primary : colors.textSecondary}
                      />
                      <View style={styles.roleItemInfo}>
                        <Text style={[styles.roleItemLabel, { color: colors.text }]}>
                          {role.label}
                        </Text>
                        <Text style={[styles.roleItemDescription, { color: colors.textSecondary }]}>
                          {role.description}
                        </Text>
                      </View>
                      <MaterialCommunityIcons
                        name={isAssigned ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                        size={24}
                        color={isAssigned ? colors.success : colors.border}
                      />
                    </View>
                  </TouchableOpacity>
                );
              })}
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
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...typography.title,
  },
  list: {
    padding: spacing.md,
  },
  userCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarText: {
    ...typography.title,
    color: '#ffffff',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    ...typography.body,
    fontWeight: '600',
    marginBottom: 2,
  },
  userEmail: {
    ...typography.caption,
  },
  rolesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  noRolesText: {
    ...typography.caption,
    fontStyle: 'italic',
  },
  roleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    gap: spacing.xs,
  },
  roleChipText: {
    ...typography.small,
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
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  modalTitle: {
    ...typography.title,
  },
  selectedUserInfo: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  selectedUserName: {
    ...typography.subtitle,
    marginBottom: spacing.xs,
  },
  selectedUserEmail: {
    ...typography.caption,
  },
  rolesList: {
    gap: spacing.md,
  },
  roleItem: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  roleItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  roleItemInfo: {
    flex: 1,
  },
  roleItemLabel: {
    ...typography.body,
    fontWeight: '600',
    marginBottom: 2,
  },
  roleItemDescription: {
    ...typography.caption,
  },
});

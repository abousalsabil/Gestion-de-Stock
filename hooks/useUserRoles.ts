import { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';
import { Role, UserRole } from '../types';
import { useAuth } from './useAuth';

export function useUserRoles() {
  const { user } = useAuth();
  const [roles, setRoles] = useState<Role[]>([]);
  const [userRoles, setUserRoles] = useState<UserRole[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadUserRoles();
    } else {
      setRoles([]);
      setUserRoles([]);
      setLoading(false);
    }
  }, [user]);

  const loadUserRoles = async () => {
    if (!user) return;

    try {
      setLoading(true);

      const { data: userRolesData, error: userRolesError } = await supabase
        .from('user_roles')
        .select('*')
        .eq('user_id', user.id);

      if (userRolesError) throw userRolesError;

      const { data: rolesData, error: rolesError } = await supabase
        .from('roles')
        .select('*');

      if (rolesError) throw rolesError;

      setUserRoles(userRolesData || []);

      const userRoleIds = (userRolesData || []).map(ur => ur.role_id);
      const userRolesFiltered = (rolesData || []).filter(r => userRoleIds.includes(r.id));
      setRoles(userRolesFiltered);
    } catch (error) {
      console.error('Error loading user roles:', error);
    } finally {
      setLoading(false);
    }
  };

  const hasRole = (roleName: string): boolean => {
    return roles.some(r => r.name === roleName);
  };

  const isAdmin = (): boolean => {
    return hasRole('admin');
  };

  const canManageStock = (): boolean => {
    return hasRole('admin') || hasRole('stock_manager');
  };

  const canSell = (): boolean => {
    return hasRole('admin') || hasRole('seller');
  };

  const canBuy = (): boolean => {
    return hasRole('admin') || hasRole('buyer');
  };

  return {
    roles,
    userRoles,
    loading,
    hasRole,
    isAdmin,
    canManageStock,
    canSell,
    canBuy,
    refresh: loadUserRoles,
  };
}

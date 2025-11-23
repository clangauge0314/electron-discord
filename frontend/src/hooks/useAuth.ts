import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  useAuthStore,
  type UserPresence,
  type UserProfile,
  type UserStatus,
} from '../store/authStore';

export type { UserStatus, UserProfile, UserPresence };

export const useAuth = () => {
  const initialize = useAuthStore((state) => state.initialize);
  const authState = useAuthStore(
    useShallow((state) => ({
      user: state.user,
      profile: state.profile,
      presence: state.presence,
      isAuthenticated: state.isAuthenticated,
      isLoading: state.isLoading,
      refreshProfile: state.refreshProfile,
      refreshPresence: state.refreshPresence,
      signIn: state.signIn,
      signUp: state.signUp,
      signOut: state.signOut,
      resetPassword: state.resetPassword,
      updatePassword: state.updatePassword,
      updateProfile: state.updateProfile,
      updateStatus: state.updateStatus,
    }))
  );

  useEffect(() => {
    initialize();
  }, [initialize]);

  return authState;
};

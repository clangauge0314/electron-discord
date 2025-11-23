import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../utils/supabase';

export type UserStatus = 'online' | 'idle' | 'dnd' | 'invisible' | 'offline';

export interface UserProfile {
  id: string;
  username: string;
  discriminator: string;
  display_name: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  accent_color: string | null;
  bio: string | null;
  status: UserStatus;
  created_at: string;
  updated_at: string;
}

export interface UserPresence {
  user_id: string;
  status: UserStatus;
  last_seen: string;
  updated_at: string;
}

type AuthSubscription = ReturnType<
  typeof supabase.auth.onAuthStateChange
>['data']['subscription'];

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  presence: UserPresence | null;
  isAuthenticated: boolean | null;
  isLoading: boolean;
  isInitialized: boolean;
  subscription: AuthSubscription | null;
}

interface AuthActions {
  initialize: () => void;
  clearAuthState: () => void;
  fetchUserProfile: (userId: string) => Promise<{ data: UserProfile | null; error: unknown }>;
  fetchUserPresence: (userId: string) => Promise<{ data: UserPresence | null; error: unknown }>;
  createPresenceRecord: (userId: string) => Promise<{ data: UserPresence | null; error: unknown }>;
  signIn: (
    email: string,
    password: string
  ) => Promise<{ data: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>['data'] | null; error: unknown }>;
  signUp: (
    email: string,
    password: string,
    username?: string
  ) => Promise<{ data: Awaited<ReturnType<typeof supabase.auth.signUp>>['data'] | null; error: unknown }>;
  signOut: () => Promise<{ error: unknown }>;
  resetPassword: (email: string) => Promise<{ error: unknown }>;
  updatePassword: (newPassword: string) => Promise<{ error: unknown }>;
  updateProfile: (
    updates: Partial<Omit<UserProfile, 'id' | 'created_at' | 'updated_at'>>
  ) => Promise<{ data: UserProfile | null; error: unknown }>;
  updateStatus: (status: UserStatus) => Promise<{ data: UserPresence | null; error: unknown }>;
  refreshProfile: () => Promise<{ data: UserProfile | null; error: unknown }>;
  refreshPresence: () => Promise<{ data: UserPresence | null; error: unknown }>;
}

export const useAuthStore = create<AuthState & AuthActions>((set, get) => ({
  user: null,
  profile: null,
  presence: null,
  isAuthenticated: null,
  isLoading: true,
  isInitialized: false,
  subscription: null,

  clearAuthState: () => {
    set({
      user: null,
      profile: null,
      presence: null,
      isAuthenticated: false,
    });
  },

  createPresenceRecord: async (userId: string) => {
    // Socket.io로 관리하므로 빈 함수
    return { data: null, error: null };
  },

  fetchUserPresence: async (userId: string) => {
    // Socket.io로 관리하므로 빈 함수
    return { data: null, error: null };
  },

  fetchUserProfile: async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        set({ profile: null });
        return { data: null, error };
      }

      set({ profile: data as UserProfile });
      return { data: data as UserProfile, error: null };
    } catch (error) {
      set({ profile: null });
      return { data: null, error };
    }
  },

  initialize: () => {
    if (get().isInitialized) {
      return;
    }

    set({ isInitialized: true, isLoading: true });

    const handleSession = async (sessionUser: User | null) => {
      try {
        if (sessionUser) {
          set({ user: sessionUser, isAuthenticated: true });
          
          // 프로필만 가져오기 (presence는 Socket.io로 관리)
          const profilePromise = Promise.race([
            get().fetchUserProfile(sessionUser.id),
            new Promise<{ data: null; error: Error }>((resolve) => 
              setTimeout(() => resolve({ data: null, error: new Error('Profile fetch timeout') }), 3000)
            )
          ]);
          
          await Promise.allSettled([profilePromise]);
        } else {
          get().clearAuthState();
        }
      } catch (error) {
        // Silent error handling
      } finally {
        set({ isLoading: false });
      }
    };

    const checkSession = async () => {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (error) throw error;

        await handleSession(session?.user ?? null);
      } catch (error) {
        get().clearAuthState();
        set({ isLoading: false });
      }
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      await handleSession(session?.user ?? null);
    });

    set({ subscription });
  },

  signIn: async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },

  signUp: async (email: string, password: string, username?: string) => {
    try {
      const sanitizedUsername = (username || email.split('@')[0]).trim();

      if (sanitizedUsername.length < 2 || sanitizedUsername.length > 32) {
        throw new Error('사용자 이름은 2자 이상 32자 이하로 입력해주세요.');
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username: sanitizedUsername,
            display_name: sanitizedUsername,
          },
        },
      });

      if (error) throw error;

      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },

  signOut: async () => {
    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      get().clearAuthState();

      return { error: null };
    } catch (error) {
      return { error };
    }
  },

  resetPassword: async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) throw error;

      return { error: null };
    } catch (error) {
      return { error };
    }
  },

  updatePassword: async (newPassword: string) => {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      return { error: null };
    } catch (error) {
      return { error };
    }
  },

  updateProfile: async (
    updates: Partial<Omit<UserProfile, 'id' | 'created_at' | 'updated_at'>>
  ) => {
    const currentUser = get().user;

    if (!currentUser) {
      return { data: null, error: new Error('로그인이 필요합니다.') };
    }

    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .update({
          ...updates,
        })
        .eq('id', currentUser.id)
        .select('*')
        .single();

      if (error) throw error;

      set({ profile: data as UserProfile });

      if (updates.username) {
        await supabase.auth.updateUser({
          data: { username: updates.username },
        });

        set({
          user: {
            ...currentUser,
            user_metadata: {
              ...currentUser.user_metadata,
              username: updates.username,
            },
          } as User,
        });
      }

      return { data: data as UserProfile, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },

  updateStatus: async (status: UserStatus) => {
    // Socket.io로 관리하므로 빈 함수
    // presenceStore.updateStatus()를 대신 사용
    return { data: null, error: null };
  },

  refreshProfile: async () => {
    const currentUser = get().user;
    if (!currentUser) {
      return { data: null, error: new Error('로그인이 필요합니다.') };
    }

    return get().fetchUserProfile(currentUser.id);
  },

  refreshPresence: async () => {
    // Socket.io로 관리하므로 빈 함수
    return { data: null, error: null };
  },
}));


import { create } from 'zustand';
import { supabase } from '../utils/supabase';

export type FriendStatus = 'pending' | 'accepted' | 'blocked';

export interface Friend {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendStatus;
  created_at: string;
  updated_at: string;
  user?: {
    id: string;
    username?: string;
    display_name?: string;
    avatar_url?: string | null;
    status?: string;
  };
}

export interface FriendRequest {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendStatus;
  created_at: string;
  requester?: {
    id: string;
    username?: string;
    display_name?: string;
    avatar_url?: string | null;
    status?: string;
  };
  addressee?: {
    id: string;
    username?: string;
    display_name?: string;
    avatar_url?: string | null;
    status?: string;
  };
}

interface FriendState {
  friends: Friend[];
  friendRequests: FriendRequest[];
  sentFriendRequests: FriendRequest[];
  isLoading: boolean;
  error: Error | null;
}

interface FriendActions {
  fetchFriends: () => Promise<void>;
  fetchFriendRequests: () => Promise<void>;
  fetchSentFriendRequests: () => Promise<void>;
  searchUsers: (query: string) => Promise<{ data: any[] | null; error: unknown }>;
  sendFriendRequest: (userId: string) => Promise<{ data: Friend | null; error: unknown }>;
  acceptFriendRequest: (friendId: string) => Promise<{ data: boolean | null; error: unknown }>;
  rejectFriendRequest: (friendId: string) => Promise<{ data: boolean | null; error: unknown }>;
  cancelFriendRequest: (friendId: string) => Promise<{ data: boolean | null; error: unknown }>;
  removeFriend: (friendId: string) => Promise<{ data: boolean | null; error: unknown }>;
  reset: () => void;
}

export const useFriendStore = create<FriendState & FriendActions>((set, get) => ({
  friends: [],
  friendRequests: [],
  sentFriendRequests: [],
  isLoading: false,
  error: null,

  fetchFriends: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        set({ friends: [], isLoading: false });
        return;
      }

      // 수락된 친구 관계만 가져오기
      const { data: friendsData, error: friendsError } = await supabase
        .from('friends')
        .select(`
          *,
          requester:user_profiles!friends_requester_id_fkey(
            id,
            username,
            display_name,
            avatar_url
          ),
          addressee:user_profiles!friends_addressee_id_fkey(
            id,
            username,
            display_name,
            avatar_url
          )
        `)
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
        .eq('status', 'accepted');

      if (friendsError) {
        console.warn('Failed to fetch friends:', friendsError);
        set({ friends: [], isLoading: false });
        return;
      }

      if (friendsError) {
        console.warn('Failed to fetch friends:', friendsError);
        set({ friends: [], isLoading: false });
        return;
      }

      // 현재 사용자가 아닌 상대방 정보를 user 필드에 매핑
      // 상태는 presenceStore에서 실시간으로 가져옴
      const mappedFriends: Friend[] = (friendsData || []).map((friend: any) => {
        const otherUser = friend.requester_id === user.id 
          ? friend.addressee 
          : friend.requester;
        
        return {
          id: friend.id,
          requester_id: friend.requester_id,
          addressee_id: friend.addressee_id,
          status: friend.status,
          created_at: friend.created_at,
          updated_at: friend.updated_at,
          user: otherUser ? {
            ...otherUser,
            status: 'offline', // presenceStore에서 실시간으로 업데이트됨
          } : null,
        };
      });

      set({ friends: mappedFriends, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch friends:', error);
      set({ error: error as Error, isLoading: false });
    }
  },

  fetchFriendRequests: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        set({ friendRequests: [], isLoading: false });
        return;
      }

      // 대기 중인 친구 요청 가져오기 (받은 요청만)
      const { data: requestsData, error: requestsError } = await supabase
        .from('friends')
        .select(`
          *,
          requester:user_profiles!friends_requester_id_fkey(
            id,
            username,
            display_name,
            avatar_url
          )
        `)
        .eq('addressee_id', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (requestsError) {
        console.warn('Failed to fetch friend requests:', requestsError);
        set({ friendRequests: [], isLoading: false });
        return;
      }

      const mappedRequests: FriendRequest[] = (requestsData || []).map((req: any) => ({
        id: req.id,
        requester_id: req.requester_id,
        addressee_id: req.addressee_id,
        status: req.status,
        created_at: req.created_at,
        requester: req.requester || null,
      }));

      set({ friendRequests: mappedRequests, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch friend requests:', error);
      set({ error: error as Error, isLoading: false });
    }
  },

  fetchSentFriendRequests: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        set({ sentFriendRequests: [], isLoading: false });
        return;
      }

      // 보낸 친구 요청 가져오기
      const { data: requestsData, error: requestsError } = await supabase
        .from('friends')
        .select(`
          *,
          addressee:user_profiles!friends_addressee_id_fkey(
            id,
            username,
            display_name,
            avatar_url,
            discriminator
          )
        `)
        .eq('requester_id', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (requestsError) {
        console.warn('Failed to fetch sent friend requests:', requestsError);
        set({ sentFriendRequests: [], isLoading: false });
        return;
      }

      const mappedRequests: FriendRequest[] = (requestsData || []).map((req: any) => ({
        id: req.id,
        requester_id: req.requester_id,
        addressee_id: req.addressee_id,
        status: req.status,
        created_at: req.created_at,
        addressee: req.addressee || null,
      }));

      set({ sentFriendRequests: mappedRequests, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch sent friend requests:', error);
      set({ error: error as Error, isLoading: false });
    }
  },

  searchUsers: async (query: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      const trimmedQuery = query.trim();
      if (trimmedQuery.length < 2) {
        return { data: [], error: null };
      }

      let usersData;
      let usersError;

      // username#discriminator 형식인지 확인
      if (trimmedQuery.includes('#')) {
        const parts = trimmedQuery.split('#');
        if (parts.length === 2) {
          const searchUsername = parts[0].trim();
          const searchDiscriminator = parts[1].trim();

          // username과 discriminator가 모두 일치하는 사용자 검색
          const { data, error } = await supabase
            .from('user_profiles')
            .select('id, username, display_name, avatar_url, discriminator')
            .neq('id', user.id)
            .eq('username', searchUsername)
            .eq('discriminator', searchDiscriminator)
            .limit(20);

          usersData = data;
          usersError = error;
        } else {
          // #가 여러 개 있거나 형식이 잘못된 경우 일반 검색
          const { data, error } = await supabase
            .from('user_profiles')
            .select('id, username, display_name, avatar_url, discriminator')
            .neq('id', user.id)
            .or(`username.ilike.%${trimmedQuery}%,display_name.ilike.%${trimmedQuery}%`)
            .limit(20);

          usersData = data;
          usersError = error;
        }
      } else {
        // 일반 검색 (username 또는 display_name으로)
        const { data, error } = await supabase
          .from('user_profiles')
          .select('id, username, display_name, avatar_url, discriminator')
          .neq('id', user.id)
          .or(`username.ilike.%${trimmedQuery}%,display_name.ilike.%${trimmedQuery}%`)
          .limit(20);

        usersData = data;
        usersError = error;
      }

      if (usersError) {
        return { data: null, error: usersError };
      }

      return { data: usersData || [], error: null };
    } catch (error) {
      console.error('Failed to search users:', error);
      return { data: null, error };
    }
  },

  sendFriendRequest: async (userId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      if (userId === user.id) {
        return { data: null, error: new Error('자기 자신에게 친구 요청을 보낼 수 없습니다.') };
      }

      // 이미 친구 관계가 있는지 확인
      const { data: existingFriend } = await supabase
        .from('friends')
        .select('id, status')
        .or(`and(requester_id.eq.${user.id},addressee_id.eq.${userId}),and(requester_id.eq.${userId},addressee_id.eq.${user.id})`)
        .maybeSingle();

      if (existingFriend) {
        if (existingFriend.status === 'accepted') {
          return { data: null, error: new Error('이미 친구입니다.') };
        }
        if (existingFriend.status === 'pending') {
          return { data: null, error: new Error('이미 친구 요청이 전송되었습니다.') };
        }
        if (existingFriend.status === 'blocked') {
          return { data: null, error: new Error('차단된 사용자입니다.') };
        }
      }

      // 친구 요청 생성
      const { data: friendData, error: friendError } = await supabase
        .from('friends')
        .insert({
          requester_id: user.id,
          addressee_id: userId,
          status: 'pending',
        })
        .select('*')
        .single();

      if (friendError) {
        return { data: null, error: friendError };
      }

      // 보낸 친구 요청 목록 새로고침
      await get().fetchSentFriendRequests();

      return { data: friendData as Friend, error: null };
    } catch (error) {
      console.error('Failed to send friend request:', error);
      return { data: null, error };
    }
  },

  acceptFriendRequest: async (friendId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      // 친구 요청 수락
      const { error: updateError } = await supabase
        .from('friends')
        .update({ status: 'accepted' })
        .eq('id', friendId)
        .eq('addressee_id', user.id)
        .eq('status', 'pending');

      if (updateError) {
        return { data: null, error: updateError };
      }

      // 친구 목록 새로고침
      await get().fetchFriends();
      await get().fetchFriendRequests();
      await get().fetchSentFriendRequests();

      return { data: true, error: null };
    } catch (error) {
      console.error('Failed to accept friend request:', error);
      return { data: null, error };
    }
  },

  rejectFriendRequest: async (friendId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      // 친구 요청 거절 (삭제)
      const { error: deleteError } = await supabase
        .from('friends')
        .delete()
        .eq('id', friendId)
        .eq('addressee_id', user.id)
        .eq('status', 'pending');

      if (deleteError) {
        return { data: null, error: deleteError };
      }

      // 친구 요청 목록 새로고침
      await get().fetchFriendRequests();

      return { data: true, error: null };
    } catch (error) {
      console.error('Failed to reject friend request:', error);
      return { data: null, error };
    }
  },

  cancelFriendRequest: async (friendId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      // 보낸 친구 요청 취소 (삭제)
      const { error: deleteError } = await supabase
        .from('friends')
        .delete()
        .eq('id', friendId)
        .eq('requester_id', user.id)
        .eq('status', 'pending');

      if (deleteError) {
        return { data: null, error: deleteError };
      }

      // 보낸 친구 요청 목록 새로고침
      await get().fetchSentFriendRequests();

      return { data: true, error: null };
    } catch (error) {
      console.error('Failed to cancel friend request:', error);
      return { data: null, error };
    }
  },

  removeFriend: async (friendId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      // 친구 관계 삭제
      const { error: deleteError } = await supabase
        .from('friends')
        .delete()
        .eq('id', friendId)
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

      if (deleteError) {
        return { data: null, error: deleteError };
      }

      // 친구 목록 새로고침
      await get().fetchFriends();

      return { data: true, error: null };
    } catch (error) {
      console.error('Failed to remove friend:', error);
      return { data: null, error };
    }
  },

  reset: () => {
    set({
      friends: [],
      friendRequests: [],
      sentFriendRequests: [],
      isLoading: false,
      error: null,
    });
  },
}));


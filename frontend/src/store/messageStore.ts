import { create } from 'zustand';
import { supabase } from '../utils/supabase';

export interface Message {
  id: string;
  channel_id: string;
  user_id: string | null;
  content: string;
  parent_id: string | null;
  created_at: string;
  updated_at: string | null;
  user?: {
    id: string;
    username?: string;
    display_name?: string;
    avatar_url?: string | null;
  };
}

interface MessageState {
  messages: Message[];
  typingUsers: { userId: string; username: string }[];
  selectedChannelId: string | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMoreMessages: boolean;
  error: Error | null;
  messageSubscription: ReturnType<typeof supabase.channel> | null;
}

interface MessageActions {
  setSelectedChannel: (channelId: string | null) => Promise<void>;
  fetchMessages: (channelId: string) => Promise<void>;
  fetchMoreMessages: (channelId: string) => Promise<void>;
  createMessage: (
    channelId: string,
    content: string,
    parentId?: string | null
  ) => Promise<{ data: Message | null; error: unknown }>;
  updateMessage: (
    messageId: string,
    content: string
  ) => Promise<{ data: Message | null; error: unknown }>;
  deleteMessage: (messageId: string) => Promise<{ error: unknown }>;
  subscribeToMessages: (channelId: string) => Promise<void>;
  unsubscribeFromMessages: () => Promise<void>;
  sendTypingEvent: (isTyping: boolean) => Promise<void>;
  reset: () => Promise<void>;
}

export const useMessageStore = create<MessageState & MessageActions>((set, get) => ({
  messages: [],
  typingUsers: [],
  selectedChannelId: null,
  isLoading: false,
  isLoadingMore: false,
  hasMoreMessages: true,
  error: null,
  messageSubscription: null,

  setSelectedChannel: async (channelId: string | null) => {
    await get().unsubscribeFromMessages();

    set({ 
      selectedChannelId: channelId,
      messages: [],
      typingUsers: [],
      hasMoreMessages: true,
    });

    if (channelId) {
      await get().fetchMessages(channelId);
      get().subscribeToMessages(channelId);
    }
  },

  fetchMessages: async (channelId: string) => {
    set({ isLoading: true, error: null, hasMoreMessages: true });
    try {
      // 최신 메시지 50개만 가져오기 (무한 스크롤을 위해)
      const { data: messagesData, error: messagesError } = await supabase
        .from('messages')
        .select('*')
        .eq('channel_id', channelId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (messagesError) throw messagesError;

      if (!messagesData || messagesData.length === 0) {
        set({ messages: [], isLoading: false, hasMoreMessages: false });
        return;
      }

      // 역순으로 정렬 (오래된 것부터)
      const sortedMessages = messagesData.reverse();

      // 더 가져올 메시지가 있는지 확인 (50개 미만이면 더 이상 없음)
      const hasMore = messagesData.length === 50;

      const userIds = [...new Set(sortedMessages.map(msg => msg.user_id).filter(Boolean))];

      let profilesMap = new Map();
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('user_profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', userIds);

        profilesMap = new Map(
          (profilesData || []).map(profile => [profile.id, profile])
        );
      }

      const messages: Message[] = sortedMessages.map((msg: any) => ({
        ...msg,
        user: msg.user_id && profilesMap.has(msg.user_id) ? {
          id: profilesMap.get(msg.user_id).id,
          username: profilesMap.get(msg.user_id).username,
          display_name: profilesMap.get(msg.user_id).display_name,
          avatar_url: profilesMap.get(msg.user_id).avatar_url,
        } : null,
      }));

      const uniqueMessages = Array.from(
        new Map(messages.map(msg => [msg.id, msg])).values()
      );

      set({ messages: uniqueMessages, isLoading: false, hasMoreMessages: hasMore });
    } catch (error) {
      set({ error: error as Error, isLoading: false, messages: [], hasMoreMessages: false });
    }
  },

  fetchMoreMessages: async (channelId: string) => {
    const currentMessages = get().messages;
    if (currentMessages.length === 0 || !get().hasMoreMessages || get().isLoadingMore) {
      return;
    }

    set({ isLoadingMore: true });
    try {
      // 현재 가장 오래된 메시지의 created_at을 기준으로 이전 메시지 가져오기
      const oldestMessage = currentMessages[0];
      const oldestDate = oldestMessage.created_at;

      const { data: messagesData, error: messagesError } = await supabase
        .from('messages')
        .select('*')
        .eq('channel_id', channelId)
        .lt('created_at', oldestDate)
        .order('created_at', { ascending: false })
        .limit(50);

      if (messagesError) throw messagesError;

      if (!messagesData || messagesData.length === 0) {
        set({ hasMoreMessages: false, isLoadingMore: false });
        return;
      }

      // 역순으로 정렬
      const sortedMessages = messagesData.reverse();

      // 더 가져올 메시지가 있는지 확인
      const hasMore = messagesData.length === 50;

      const userIds = [...new Set(sortedMessages.map(msg => msg.user_id).filter(Boolean))];

      let profilesMap = new Map();
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('user_profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', userIds);

        profilesMap = new Map(
          (profilesData || []).map(profile => [profile.id, profile])
        );
      }

      const newMessages: Message[] = sortedMessages.map((msg: any) => ({
        ...msg,
        user: msg.user_id && profilesMap.has(msg.user_id) ? {
          id: profilesMap.get(msg.user_id).id,
          username: profilesMap.get(msg.user_id).username,
          display_name: profilesMap.get(msg.user_id).display_name,
          avatar_url: profilesMap.get(msg.user_id).avatar_url,
        } : null,
      }));

      // 기존 메시지 앞에 추가
      const allMessages = [...newMessages, ...currentMessages];
      const uniqueMessages = Array.from(
        new Map(allMessages.map(msg => [msg.id, msg])).values()
      );

      set({ 
        messages: uniqueMessages, 
        isLoadingMore: false, 
        hasMoreMessages: hasMore 
      });
    } catch (error) {
      set({ error: error as Error, isLoadingMore: false });
    }
  },

  createMessage: async (
    channelId: string,
    content: string,
    parentId?: string | null
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('로그인이 필요합니다.');

      const trimmedContent = content.trim();
      if (trimmedContent.length === 0) throw new Error('메시지 내용을 입력해주세요.');

      const { data: messageData, error: messageError } = await supabase
        .from('messages')
        .insert({
          channel_id: channelId,
          user_id: user.id,
          content: trimmedContent,
          parent_id: parentId || null,
        })
        .select('*')
        .single();

      if (messageError) return { data: null, error: messageError };

      let userProfile = null;
      if (messageData.user_id) {
        const { data: profileData } = await supabase
          .from('user_profiles')
          .select('id, username, display_name, avatar_url')
          .eq('id', messageData.user_id)
          .single();
        
        if (profileData) userProfile = profileData;
      }

      const message: Message = {
        ...messageData,
        user: userProfile,
      };

      // 로컬 상태에 즉시 추가 (낙관적 업데이트)
      const currentChannelId = get().selectedChannelId;
      if (currentChannelId === channelId) {
        set(state => {
          // 이미 존재하는 메시지인지 확인 (중복 방지)
          if (state.messages.some(msg => msg.id === message.id)) {
            return state;
          }
          return {
            messages: [...state.messages, message],
          };
        });
      }

      return { data: message, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },

  updateMessage: async (messageId: string, content: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('로그인이 필요합니다.');

      const trimmedContent = content.trim();
      if (trimmedContent.length === 0) throw new Error('메시지 내용을 입력해주세요.');

      const message = get().messages.find(m => m.id === messageId);
      if (!message || message.user_id !== user.id) {
        throw new Error('메시지를 수정할 권한이 없습니다.');
      }

      const { data: messageData, error: messageError } = await supabase
        .from('messages')
        .update({
          content: trimmedContent,
          updated_at: new Date().toISOString(),
        })
        .eq('id', messageId)
        .eq('user_id', user.id)
        .select('*')
        .single();

      if (messageError) return { data: null, error: messageError };

      const updatedMessage: Message = {
        ...messageData,
        user: message.user,
      };

      set(state => ({
        messages: state.messages.map(msg =>
          msg.id === messageId ? updatedMessage : msg
        ),
      }));

      return { data: updatedMessage, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },

  deleteMessage: async (messageId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('로그인이 필요합니다.');

      const message = get().messages.find(m => m.id === messageId);
      if (!message || message.user_id !== user.id) {
        throw new Error('메시지를 삭제할 권한이 없습니다.');
      }

      const { error } = await supabase
        .from('messages')
        .delete()
        .eq('id', messageId)
        .eq('user_id', user.id);

      if (error) return { error };

      set(state => ({
        messages: state.messages.filter(msg => msg.id !== messageId),
      }));

      return { error: null };
    } catch (error) {
      return { error };
    }
  },

  sendTypingEvent: async (isTyping: boolean) => {
    const subscription = get().messageSubscription;
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!subscription || !user) return;

    if (isTyping) {
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('username, display_name')
        .eq('id', user.id)
        .single();

      await subscription.track({
        user_id: user.id,
        username: profile?.display_name || profile?.username || 'Unknown',
        typing: true,
        online_at: new Date().toISOString(),
      });
    } else {
      await subscription.untrack();
    }
  },

  subscribeToMessages: async (channelId: string) => {
    await get().unsubscribeFromMessages();

    if (get().selectedChannelId !== channelId) return;

    const subscription = supabase
      .channel(`messages:${channelId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
        },
        async (payload) => {
          if (get().selectedChannelId !== channelId) return;

          const { eventType, new: newRecord, old: oldRecord } = payload;

          if (eventType === 'INSERT') {
            const newMessage = newRecord as any;
            
            if (newMessage.channel_id !== channelId) return;

            if (get().messages.some(msg => msg.id === newMessage.id)) return;

            let userProfile = null;
            if (newMessage.user_id) {
              const { data: profileData } = await supabase
                .from('user_profiles')
                .select('id, username, display_name, avatar_url')
                .eq('id', newMessage.user_id)
                .single();
              
              if (profileData) userProfile = profileData;
            }

            const message: Message = {
              ...newMessage,
              user: userProfile,
            };

            set(state => {
              if (state.messages.some(msg => msg.id === message.id)) return state;
              return {
                messages: [...state.messages, message],
              };
            });

          } else if (eventType === 'UPDATE') {
            const updatedRecord = newRecord as any;
            
            set(state => {
              const messageExists = state.messages.some(msg => msg.id === updatedRecord.id);
              if (!messageExists) return state;
              
              return {
                messages: state.messages.map(msg => {
                  if (msg.id === updatedRecord.id) {
                    return {
                      ...msg,
                      ...updatedRecord,
                      user: msg.user,
                    };
                  }
                  return msg;
                }),
              };
            });

          } else if (eventType === 'DELETE') {
            const deletedId = oldRecord.id;
            set(state => {
              const messageExists = state.messages.some(msg => msg.id === deletedId);
              if (!messageExists) return state;
              
              return {
                messages: state.messages.filter(msg => msg.id !== deletedId),
              };
            });
          }
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const newState = subscription.presenceState();
        
        supabase.auth.getUser().then(({ data }) => {
            const myId = data.user?.id;
            if (!myId) return;

            const typingUsers = Object.values(newState)
                .flat()
                .filter((user: any) => user.user_id !== myId && user.typing)
                .map((user: any) => ({
                    userId: user.user_id,
                    username: user.username,
                }));
            
            set({ typingUsers });
        });
      })
      .subscribe();

    set({ messageSubscription: subscription });
  },

  unsubscribeFromMessages: async () => {
    const subscription = get().messageSubscription;
    if (subscription) {
      await supabase.removeChannel(subscription);
      set({ messageSubscription: null, typingUsers: [] });
    }
  },

  reset: async () => {
    await get().unsubscribeFromMessages();
    set({
      messages: [],
      typingUsers: [],
      selectedChannelId: null,
      isLoading: false,
      isLoadingMore: false,
      hasMoreMessages: true,
      error: null,
    });
  },
}));

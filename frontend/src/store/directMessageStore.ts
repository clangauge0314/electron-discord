import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '../utils/supabase';

export interface DirectMessage {
  id: string;
  user_id: string;
  recipient_id: string;
  content: string;
  created_at: string;
  updated_at: string | null;
  user?: {
    id: string;
    username?: string;
    display_name?: string;
    avatar_url?: string | null;
  };
}

export interface DirectMessageConversation {
  id: string;
  user_id: string;
  recipient_id: string;
  last_message_at: string;
  last_message_content?: string;
  recipient?: {
    id: string;
    username?: string;
    display_name?: string;
    avatar_url?: string | null;
    status?: string;
  };
  unread_count?: number;
}

interface DirectMessageState {
  conversations: DirectMessageConversation[];
  messages: DirectMessage[];
  selectedConversationId: string | null;
  selectedRecipientId: string | null; // 대화가 없을 때 선택된 수신자
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMoreMessages: boolean;
  error: Error | null;
  messageSubscription: any;
  typingUsers: { userId: string; username: string }[];
}

interface DirectMessageActions {
  setSelectedConversation: (conversationId: string | null) => Promise<void>;
  setSelectedRecipient: (recipientId: string | null) => void;
  fetchConversations: () => Promise<void>;
  fetchMessages: (conversationId: string) => Promise<void>;
  fetchMoreMessages: (conversationId: string) => Promise<void>;
  sendMessage: (recipientId: string, content: string) => Promise<{ data: DirectMessage | null; error: unknown }>;
  updateMessage: (messageId: string, content: string) => Promise<{ data: DirectMessage | null; error: unknown }>;
  deleteMessage: (messageId: string) => Promise<{ error: unknown }>;
  sendTypingEvent: (isTyping: boolean) => Promise<void>;
  subscribeToMessages: (conversationId: string) => Promise<void>;
  unsubscribeFromMessages: () => Promise<void>;
  reset: () => Promise<void>;
}

export const useDirectMessageStore = create<DirectMessageState & DirectMessageActions>()(
  persist(
    (set, get) => ({
      conversations: [],
      messages: [],
      selectedConversationId: null,
      selectedRecipientId: null,
      isLoading: false,
      isLoadingMore: false,
      hasMoreMessages: true,
      error: null,
      messageSubscription: null,
      typingUsers: [],

      setSelectedConversation: async (conversationId: string | null) => {
        await get().unsubscribeFromMessages();

        set({
          selectedConversationId: conversationId,
          selectedRecipientId: null, // 대화 선택 시 수신자 선택 해제
          messages: [],
          hasMoreMessages: true,
        });

        if (conversationId) {
          await get().fetchMessages(conversationId);
          get().subscribeToMessages(conversationId);
        }
      },

      setSelectedRecipient: (recipientId: string | null) => {
        set({ selectedRecipientId: recipientId, selectedConversationId: null });
      },

      fetchConversations: async () => {
        set({ isLoading: true, error: null });
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            set({ conversations: [], isLoading: false });
            return;
          }

          // 현재 사용자가 참여한 모든 DM 대화 가져오기
          // direct_message_conversations 테이블이 있다고 가정
          // 또는 messages 테이블에서 직접 조회
          const { data: conversationsData, error: conversationsError } = await supabase
            .from('direct_message_conversations')
            .select(`
              *,
              recipient:user_profiles!direct_message_conversations_recipient_id_fkey(
                id,
                username,
                display_name,
                avatar_url
              )
            `)
            .or(`user_id.eq.${user.id},recipient_id.eq.${user.id}`)
            .order('last_message_at', { ascending: false });

          if (conversationsError) {
            // 테이블이 없을 수 있으므로 에러 무시하고 빈 배열 반환
            console.warn('Failed to fetch conversations:', conversationsError);
            set({ conversations: [], isLoading: false });
            return;
          }

          // 각 대화의 마지막 메시지 가져오기
          const mappedConversations: DirectMessageConversation[] = await Promise.all(
            (conversationsData || []).map(async (conv: any) => {
              // 상대방 ID 결정
              const otherUserId = conv.user_id === user.id ? conv.recipient_id : conv.user_id;
              
              // 마지막 메시지 가져오기
              const { data: lastMessage } = await supabase
                .from('direct_messages')
                .select('content, created_at')
                .or(`and(user_id.eq.${user.id},recipient_id.eq.${otherUserId}),and(user_id.eq.${otherUserId},recipient_id.eq.${user.id})`)
                .order('created_at', { ascending: false })
                .limit(1)
                .single();

              return {
                id: conv.id,
                user_id: conv.user_id,
                recipient_id: conv.recipient_id,
                last_message_at: conv.last_message_at,
                last_message_content: lastMessage?.content || null,
                recipient: conv.recipient || null,
              };
            })
          );

          set({ conversations: mappedConversations, isLoading: false });
        } catch (error) {
          console.error('Failed to fetch conversations:', error);
          set({ error: error as Error, isLoading: false });
        }
      },

      fetchMessages: async (conversationId: string) => {
        set({ isLoading: true, error: null, hasMoreMessages: true });
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            set({ messages: [], isLoading: false });
            return;
          }

          // 대화 정보 가져오기
          const { data: conversationData } = await supabase
            .from('direct_message_conversations')
            .select('user_id, recipient_id')
            .eq('id', conversationId)
            .single();

          if (!conversationData) {
            set({ messages: [], isLoading: false, hasMoreMessages: false });
            return;
          }

          // 상대방 ID 결정
          const otherUserId = conversationData.user_id === user.id 
            ? conversationData.recipient_id 
            : conversationData.user_id;

          // 메시지 가져오기
          const { data: messagesData, error: messagesError } = await supabase
            .from('direct_messages')
            .select('*')
            .or(`and(user_id.eq.${user.id},recipient_id.eq.${otherUserId}),and(user_id.eq.${otherUserId},recipient_id.eq.${user.id})`)
            .order('created_at', { ascending: false })
            .limit(50);

          if (messagesError) {
            console.warn('Failed to fetch messages:', messagesError);
            set({ messages: [], isLoading: false, hasMoreMessages: false });
            return;
          }

          if (!messagesData || messagesData.length === 0) {
            set({ messages: [], isLoading: false, hasMoreMessages: false });
            return;
          }

          const sortedMessages = messagesData.reverse();
          const hasMore = messagesData.length === 50;

          // 사용자 프로필 가져오기
          const userIds = [...new Set(sortedMessages.map(msg => msg.user_id).filter(Boolean))];
          let profilesMap = new Map();
          if (userIds.length > 0) {
            const { data: profilesData } = await supabase
              .from('user_profiles')
              .select('id, username, display_name, avatar_url')
              .in('id', userIds);

            if (profilesData) {
              profilesData.forEach(profile => {
                profilesMap.set(profile.id, profile);
              });
            }
          }

          const messagesWithProfiles: DirectMessage[] = sortedMessages.map(msg => ({
            ...msg,
            user: profilesMap.get(msg.user_id) || null,
          }));

          set({ 
            messages: messagesWithProfiles, 
            isLoading: false, 
            hasMoreMessages: hasMore,
          });
        } catch (error) {
          console.error('Failed to fetch messages:', error);
          set({ error: error as Error, isLoading: false });
        }
      },

      fetchMoreMessages: async (conversationId: string) => {
        if (get().isLoadingMore || !get().hasMoreMessages) return;

        set({ isLoadingMore: true });
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            set({ isLoadingMore: false });
            return;
          }

          const currentMessages = get().messages;
          if (currentMessages.length === 0) {
            set({ isLoadingMore: false });
            return;
          }

          const oldestMessage = currentMessages[0];

          // 대화 정보 가져오기
          const { data: conversationData } = await supabase
            .from('direct_message_conversations')
            .select('user_id, recipient_id')
            .eq('id', conversationId)
            .single();

          if (!conversationData) {
            set({ isLoadingMore: false, hasMoreMessages: false });
            return;
          }

          const otherUserId = conversationData.user_id === user.id 
            ? conversationData.recipient_id 
            : conversationData.user_id;

          // 이전 메시지 가져오기
          const { data: messagesData, error: messagesError } = await supabase
            .from('direct_messages')
            .select('*')
            .or(`and(user_id.eq.${user.id},recipient_id.eq.${otherUserId}),and(user_id.eq.${otherUserId},recipient_id.eq.${user.id})`)
            .lt('created_at', oldestMessage.created_at)
            .order('created_at', { ascending: false })
            .limit(50);

          if (messagesError) {
            console.warn('Failed to fetch more messages:', messagesError);
            set({ isLoadingMore: false, hasMoreMessages: false });
            return;
          }

          if (!messagesData || messagesData.length === 0) {
            set({ isLoadingMore: false, hasMoreMessages: false });
            return;
          }

          const sortedMessages = messagesData.reverse();
          const hasMore = messagesData.length === 50;

          // 사용자 프로필 가져오기
          const userIds = [...new Set(sortedMessages.map(msg => msg.user_id).filter(Boolean))];
          let profilesMap = new Map();
          if (userIds.length > 0) {
            const { data: profilesData } = await supabase
              .from('user_profiles')
              .select('id, username, display_name, avatar_url')
              .in('id', userIds);

            if (profilesData) {
              profilesData.forEach(profile => {
                profilesMap.set(profile.id, profile);
              });
            }
          }

          const messagesWithProfiles: DirectMessage[] = sortedMessages.map(msg => ({
            ...msg,
            user: profilesMap.get(msg.user_id) || null,
          }));

          set(state => ({
            messages: [...messagesWithProfiles, ...state.messages],
            isLoadingMore: false,
            hasMoreMessages: hasMore,
          }));
        } catch (error) {
          console.error('Failed to fetch more messages:', error);
          set({ isLoadingMore: false });
        }
      },

      sendMessage: async (recipientId: string, content: string) => {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            return { data: null, error: new Error('로그인이 필요합니다.') };
          }

          const trimmedContent = content.trim();
          if (!trimmedContent) {
            return { data: null, error: new Error('메시지 내용을 입력해주세요.') };
          }

          // 대화 찾기 또는 생성
          let conversationId: string;
          const { data: existingConversation } = await supabase
            .from('direct_message_conversations')
            .select('id')
            .or(`and(user_id.eq.${user.id},recipient_id.eq.${recipientId}),and(user_id.eq.${recipientId},recipient_id.eq.${user.id})`)
            .maybeSingle();

          if (existingConversation) {
            conversationId = existingConversation.id;
            // last_message_at 업데이트
            await supabase
              .from('direct_message_conversations')
              .update({ last_message_at: new Date().toISOString() })
              .eq('id', conversationId);
          } else {
            // 새 대화 생성
            const { data: newConversation, error: createError } = await supabase
              .from('direct_message_conversations')
              .insert({
                user_id: user.id,
                recipient_id: recipientId,
                last_message_at: new Date().toISOString(),
              })
              .select('id')
              .single();

            if (createError) {
              return { data: null, error: createError };
            }

            conversationId = newConversation.id;
          }

          // 메시지 생성
          const { data: messageData, error: messageError } = await supabase
            .from('direct_messages')
            .insert({
              user_id: user.id,
              recipient_id: recipientId,
              content: trimmedContent,
            })
            .select('*')
            .single();

          if (messageError) {
            return { data: null, error: messageError };
          }

          // 대화 목록 새로고침
          await get().fetchConversations();

          // 새 대화를 생성한 경우 자동으로 선택
          if (!existingConversation) {
            await get().setSelectedConversation(conversationId);
            set({ selectedRecipientId: null });
          }

          // 메시지 전송 성공 후 로컬 상태에 즉시 추가 (낙관적 업데이트)
          const message: DirectMessage = {
            ...messageData,
            user: {
              id: user.id,
              // 필요한 경우 추가 프로필 정보 채우기 (현재는 id만 있어도 리스트에서 내 메시지로 인식)
            }
          };

          // 현재 보고 있는 대화방이 이 대화방이라면 메시지 추가
          if (get().selectedConversationId === conversationId) {
            set(state => {
              if (state.messages.some(msg => msg.id === message.id)) return state;
              return {
                messages: [...state.messages, message]
              };
            });
          }

          return { data: messageData as DirectMessage, error: null };
        } catch (error) {
          console.error('Failed to send message:', error);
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
            .from('direct_messages')
            .update({
              content: trimmedContent,
              updated_at: new Date().toISOString(),
            })
            .eq('id', messageId)
            .eq('user_id', user.id)
            .select('*')
            .single();

          if (messageError) return { data: null, error: messageError };

          const updatedMessage: DirectMessage = {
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
            .from('direct_messages')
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

      subscribeToMessages: async (conversationId: string) => {
        await get().unsubscribeFromMessages();

        if (get().selectedConversationId !== conversationId) return;

        const subscription = supabase
          .channel(`direct_messages:${conversationId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'direct_messages',
            },
            async (payload) => {
              if (get().selectedConversationId !== conversationId) return;

              const { eventType, new: newRecord, old: oldRecord } = payload;

              if (eventType === 'INSERT') {
                const newMessage = newRecord as any;
                
                // 현재 대화의 메시지인지 확인
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) return;

                if (newMessage.user_id !== user.id && newMessage.recipient_id !== user.id) return;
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

                const message: DirectMessage = {
                  ...newMessage,
                  user: userProfile,
                };

                set(state => {
                  if (state.messages.some(msg => msg.id === message.id)) return state;
                  
                  // 대화 목록의 마지막 메시지도 업데이트
                  const updatedConversations = state.conversations.map(conv => {
                    if (conv.id === conversationId) {
                      return {
                        ...conv,
                        last_message_content: message.content,
                        last_message_at: message.created_at,
                      };
                    }
                    return conv;
                  });

                  return {
                    messages: [...state.messages, message],
                    conversations: updatedConversations,
                  };
                });

              } else if (eventType === 'UPDATE') {
                const updatedRecord = newRecord as any;
                set(state => {
                  const updatedMessages = state.messages.map(msg =>
                    msg.id === updatedRecord.id
                      ? { 
                          ...msg, 
                          content: updatedRecord.content,
                          updated_at: updatedRecord.updated_at,
                        }
                      : msg
                  );

                  // 업데이트된 메시지가 현재 대화의 마지막 메시지인 경우 대화 목록도 업데이트
                  const updatedMessage = updatedMessages.find(msg => msg.id === updatedRecord.id);
                  if (updatedMessage) {
                    const isLastMessage = updatedMessages
                      .filter(msg => msg.user_id === updatedMessage.user_id || msg.recipient_id === updatedMessage.recipient_id)
                      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0]?.id === updatedRecord.id;

                    if (isLastMessage) {
                      const updatedConversations = state.conversations.map(conv => {
                        if (conv.id === conversationId) {
                          return {
                            ...conv,
                            last_message_content: updatedRecord.content,
                          };
                        }
                        return conv;
                      });
                      return {
                        messages: updatedMessages,
                        conversations: updatedConversations,
                      };
                    }
                  }

                  return {
                    messages: updatedMessages,
                  };
                });
              } else if (eventType === 'DELETE') {
                const deletedId = oldRecord?.id;
                if (deletedId) {
                  set(state => ({
                    messages: state.messages.filter(msg => msg.id !== deletedId),
                  }));
                }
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
          conversations: [],
          messages: [],
          selectedConversationId: null,
          selectedRecipientId: null,
          isLoading: false,
          isLoadingMore: false,
          hasMoreMessages: true,
          error: null,
          typingUsers: [],
        });
      },
    }),
    {
      name: 'direct-message-storage',
      partialize: (state) => ({
        selectedConversationId: state.selectedConversationId,
      }),
    }
  )
);


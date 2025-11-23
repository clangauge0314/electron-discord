import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '../utils/supabase';

export interface Channel {
  id: string;
  server_id: string;
  name: string;
  type: 'text' | 'voice';
  position: number;
  created_at: string;
  updated_at: string;
}

export interface ChannelConnection {
  id: string;
  channel_id: string;
  user_id: string;
  connected_at: string;
  last_activity: string;
  user?: {
    id: string;
    username?: string;
    display_name?: string;
    avatar_url?: string;
    status?: string;
  };
}

interface ChannelState {
  selectedServerId: string | null;
  channels: Channel[];
  selectedTextChannelId: string | null;
  selectedVoiceChannelId: string | null;
  voiceChannelConnections: ChannelConnection[];
  isLoading: boolean;
  error: Error | null;
  voiceConnectionSubscription: ReturnType<typeof supabase.channel> | null;
  presenceSubscription: ReturnType<typeof supabase.channel> | null;
}

interface ChannelActions {
  setSelectedServer: (serverId: string | null) => void;
  fetchChannels: (serverId: string) => Promise<void>;
  setSelectedTextChannel: (channelId: string | null) => Promise<void>;
  setSelectedVoiceChannel: (channelId: string | null) => Promise<void>;
  connectToVoiceChannel: (channelId: string) => Promise<void>;
  disconnectFromVoiceChannel: (channelId: string) => Promise<void>;
  fetchVoiceChannelConnections: (channelId: string) => Promise<void>;
  subscribeToVoiceChannel: (channelId: string) => void;
  unsubscribeFromVoiceChannel: () => void;
  subscribeToUserPresence: () => void;
  unsubscribeFromUserPresence: () => void;
  createChannel: (
    serverId: string,
    name: string,
    type: 'text' | 'voice'
  ) => Promise<{ data: Channel | null; error: unknown }>;
  reset: () => void;
}

export const useChannelStore = create<ChannelState & ChannelActions>()(
  persist(
    (set, get) => ({
      selectedServerId: null,
      channels: [],
      selectedTextChannelId: null,
      selectedVoiceChannelId: null,
      voiceChannelConnections: [],
      isLoading: false,
      error: null,
      voiceConnectionSubscription: null,
      presenceSubscription: null,

      setSelectedServer: async (serverId: string | null) => {
        try {
          // 이전 음성 채널 구독 및 접속 해제
          get().unsubscribeFromVoiceChannel();
          const previousVoiceChannelId = get().selectedVoiceChannelId;
          if (previousVoiceChannelId) {
            await get().disconnectFromVoiceChannel(previousVoiceChannelId);
          }

          set({ 
            selectedServerId: serverId, 
            selectedTextChannelId: null,
            selectedVoiceChannelId: null,
            voiceChannelConnections: [],
            channels: [],
            isLoading: true,
          });
          
          if (serverId) {
            await get().fetchChannels(serverId);
          } else {
            set({ channels: [], isLoading: false });
          }
        } catch (error) {
          console.error('Failed to set selected server:', error);
          set({ isLoading: false, error: error as Error });
        }
      },

      fetchChannels: async (serverId: string) => {
        set({ isLoading: true, error: null });
        try {
          const { data, error } = await supabase
            .from('channels')
            .select('*')
            .eq('server_id', serverId)
            .order('position', { ascending: true });

          if (error) {
            console.error('Error fetching channels:', error);
            throw error;
          }

          const channels = (data || []) as Channel[];
          set({ channels, isLoading: false });
        } catch (error) {
          console.error('Failed to fetch channels:', error);
          set({ error: error as Error, isLoading: false, channels: [] });
        }
      },

      setSelectedTextChannel: async (channelId: string | null) => {
        set({ selectedTextChannelId: channelId });
      },

      setSelectedVoiceChannel: async (channelId: string | null) => {
        // 이전 음성 채널 정리
        get().unsubscribeFromVoiceChannel();
        const previousChannelId = get().selectedVoiceChannelId;
        if (previousChannelId && previousChannelId !== channelId) {
          await get().disconnectFromVoiceChannel(previousChannelId);
        }

        set({ 
          selectedVoiceChannelId: channelId, 
          voiceChannelConnections: [],
          selectedTextChannelId: null,
        });

        // 새 음성 채널 접속
        if (channelId) {
          await get().connectToVoiceChannel(channelId);
          await get().fetchVoiceChannelConnections(channelId);
          get().subscribeToVoiceChannel(channelId);
        }
      },

      connectToVoiceChannel: async (channelId: string) => {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) throw new Error('로그인이 필요합니다.');

          const { error } = await supabase
            .from('channel_connections')
            .upsert(
              {
                channel_id: channelId,
                user_id: user.id,
                last_activity: new Date().toISOString(),
              },
              {
                onConflict: 'channel_id,user_id',
                ignoreDuplicates: false,
              }
            );

          if (error) throw error;
        } catch (error) {
          console.error('Failed to connect to voice channel:', error);
        }
      },

      disconnectFromVoiceChannel: async (channelId: string) => {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) return;

          const { error } = await supabase
            .from('channel_connections')
            .delete()
            .eq('channel_id', channelId)
            .eq('user_id', user.id);

          if (error) throw error;
        } catch (error) {
          console.error('Failed to disconnect from voice channel:', error);
        }
      },

      fetchVoiceChannelConnections: async (channelId: string) => {
        try {
          const { data: connectionsData, error: connectionsError } = await supabase
            .from('channel_connections')
            .select('*')
            .eq('channel_id', channelId)
            .order('connected_at', { ascending: true });

          if (connectionsError) throw connectionsError;
          if (!connectionsData || connectionsData.length === 0) {
            set({ voiceChannelConnections: [] });
            return;
          }

          // 사용자 프로필 정보 가져오기
          const userIds = [...new Set(connectionsData.map(conn => conn.user_id))];
          const { data: profilesData } = await supabase
            .from('user_profiles')
            .select('id, username, display_name, avatar_url, status')
            .in('id', userIds);

          const profilesMap = new Map(
            (profilesData || []).map(profile => [profile.id, profile])
          );

          const connections = connectionsData.map(conn => ({
            ...conn,
            user: profilesMap.get(conn.user_id) || undefined,
          }));

          set({ voiceChannelConnections: connections });
        } catch (error) {
          console.error('Failed to fetch voice channel connections:', error);
          set({ voiceChannelConnections: [] });
        }
      },

      subscribeToVoiceChannel: (channelId: string) => {
        get().unsubscribeFromVoiceChannel();

        const subscription = supabase
          .channel(`voice_channel:${channelId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'channel_connections',
              filter: `channel_id=eq.${channelId}`,
            },
            async (payload) => {
              // 채널이 변경되었으면 무시
              if (get().selectedVoiceChannelId !== channelId) return;

              if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
                const newConnection = payload.new as any;
                
                // 중복 체크
                const existingIndex = get().voiceChannelConnections.findIndex(
                  conn => conn.id === newConnection.id
                );

                // 사용자 프로필 가져오기
                const { data: profileData } = await supabase
                  .from('user_profiles')
                  .select('id, username, display_name, avatar_url, status')
                  .eq('id', newConnection.user_id)
                  .single();

                const connection: ChannelConnection = {
                  ...newConnection,
                  user: profileData || undefined,
                };

                if (existingIndex >= 0) {
                  // 기존 연결 업데이트
                  set(state => ({
                    voiceChannelConnections: state.voiceChannelConnections.map((conn, idx) =>
                      idx === existingIndex ? connection : conn
                    ),
                  }));
                } else {
                  // 새 연결 추가
                  set(state => ({
                    voiceChannelConnections: [...state.voiceChannelConnections, connection],
                  }));
                }
              } else if (payload.eventType === 'DELETE') {
                const deletedId = payload.old?.id;
                
                if (!deletedId) {
                  setTimeout(() => {
                    if (get().selectedVoiceChannelId === channelId) {
                      get().fetchVoiceChannelConnections(channelId);
                    }
                  }, 500);
                  return;
                }

                set(state => ({
                  voiceChannelConnections: state.voiceChannelConnections.filter(
                    conn => conn.id !== deletedId
                  ),
                }));
              }
            }
          )
          .subscribe();

        set({ voiceConnectionSubscription: subscription });
        get().subscribeToUserPresence();
      },

      subscribeToUserPresence: () => {
        // Socket.io presenceStore로 관리하므로 빈 함수
        // presenceStore의 userStatuses를 직접 참조
      },

      unsubscribeFromUserPresence: () => {
        const subscription = get().presenceSubscription;
        if (subscription) {
          supabase.removeChannel(subscription);
          set({ presenceSubscription: null });
        }
      },

      unsubscribeFromVoiceChannel: () => {
        const subscription = get().voiceConnectionSubscription;
        if (subscription) {
          supabase.removeChannel(subscription);
          set({ voiceConnectionSubscription: null });
        }
        get().unsubscribeFromUserPresence();
      },

      createChannel: async (
        serverId: string,
        name: string,
        type: 'text' | 'voice'
      ) => {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            return { data: null, error: new Error('로그인이 필요합니다.') };
          }

          const trimmedName = name.trim();
          if (trimmedName.length < 1 || trimmedName.length > 100) {
            return { data: null, error: new Error('채널 이름은 1자 이상 100자 이하로 입력해주세요.') };
          }

          // 현재 채널들의 최대 position 값 가져오기
          const { data: existingChannels } = await supabase
            .from('channels')
            .select('position')
            .eq('server_id', serverId)
            .order('position', { ascending: false })
            .limit(1);

          const position = existingChannels && existingChannels.length > 0
            ? existingChannels[0].position + 1
            : 0;

          const { data: channelData, error: channelError } = await supabase
            .from('channels')
            .insert({
              server_id: serverId,
              name: trimmedName,
              type,
              position,
            })
            .select('*')
            .single();

          if (channelError) {
            console.error('Channel creation error:', channelError);
            return { data: null, error: channelError };
          }

          await get().fetchChannels(serverId);
          return { data: channelData as Channel, error: null };
        } catch (error) {
          console.error('Failed to create channel:', error);
          return { data: null, error };
        }
      },

      reset: () => {
        get().unsubscribeFromVoiceChannel();
        set({
          selectedServerId: null,
          selectedTextChannelId: null,
          selectedVoiceChannelId: null,
          channels: [],
          voiceChannelConnections: [],
          isLoading: false,
          error: null,
          voiceConnectionSubscription: null,
          presenceSubscription: null,
        });
      },
    }),
    {
      name: 'channel-storage',
      partialize: (state) => ({
        selectedServerId: state.selectedServerId,
        selectedTextChannelId: state.selectedTextChannelId,
      }),
    }
  )
);


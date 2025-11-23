import { create } from 'zustand';
import { supabase } from '../utils/supabase';
import { RealtimeChannel } from '@supabase/supabase-js';
import { toast } from 'sonner';

interface ScreenShareState {
  localScreenStream: MediaStream | null;
  remoteScreenStream: MediaStream | null;
  screenPeerConnection: RTCPeerConnection | null;
  screenSignalingChannel: RealtimeChannel | null;
  isScreenSharing: boolean;
  isRemoteScreenSharing: boolean;
  currentChannelId: string | null;
  status: 'disconnected' | 'connecting' | 'connected' | 'failed';
  screenSources: any[];
}

interface ScreenShareActions {
  startScreenShare: (channelId: string, userId: string, sourceId?: string) => Promise<void>;
  stopScreenShare: () => void;
  fetchScreenSources: () => Promise<void>;
  joinScreenChannel: (channelId: string, userId: string) => Promise<void>;
  leaveScreenChannel: () => void;
}

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' }
  ],
};

let screenVisibilityHandler: (() => void) | null = null;

export const useScreenShareStore = create<ScreenShareState & ScreenShareActions>((set, get) => ({
  localScreenStream: null,
  remoteScreenStream: null,
  screenPeerConnection: null,
  screenSignalingChannel: null,
  isScreenSharing: false,
  isRemoteScreenSharing: false,
  currentChannelId: null,
  status: 'disconnected',
  screenSources: [],

  fetchScreenSources: async () => {
      const electronAPI = (window as any).electronAPI;
      if (electronAPI) {
          try {
              const sources = await electronAPI.getScreenSources();
              console.log('[ScreenShare] Fetched screen sources:', sources.length);
              set({ screenSources: sources });
          } catch (e) {
              console.error('[ScreenShare] Failed to fetch screen sources:', e);
          }
      }
  },

  // 화면 공유 수신 전용 채널 입장 (음성 채널 입장 시 자동 호출)
  joinScreenChannel: async (channelId: string, userId: string) => {
    console.log('[ScreenShare] joinScreenChannel called:', channelId);
    const { screenPeerConnection, currentChannelId } = get();
    
    if (currentChannelId === channelId && screenPeerConnection) {
        console.log('[ScreenShare] Already in this screen channel');
        return;
    }

    // 기존 연결 정리
    if (screenPeerConnection || currentChannelId) {
        get().leaveScreenChannel();
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    set({ currentChannelId: channelId });

    try {
      // PeerConnection 생성 (수신 전용)
      const pc = new RTCPeerConnection(ICE_SERVERS);
      set({ screenPeerConnection: pc });

      pc.onconnectionstatechange = () => {
        console.log(`[ScreenShare] Connection State: ${pc.connectionState}`);
        if (pc.connectionState === 'connected') {
            set({ status: 'connected' });
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
            set({ status: pc.connectionState === 'failed' ? 'failed' : 'disconnected' });
        }
      };

      pc.oniceconnectionstatechange = () => {
        console.log(`[ScreenShare] ICE Connection State: ${pc.iceConnectionState}`);
        
        if (pc.iceConnectionState === 'failed') {
            console.warn('[ScreenShare] ICE Failed, restarting ICE...');
            pc.restartIce();
        } else if (pc.iceConnectionState === 'disconnected') {
            console.warn('[ScreenShare] ICE Disconnected');
            setTimeout(() => {
                if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
                    console.log('[ScreenShare] ICE still disconnected, restarting...');
                    pc.restartIce();
                }
            }, 3000);
        }
      };

      // 원격 트랙 수신
      pc.ontrack = (event) => {
        console.log('[ScreenShare] Received remote screen track:', event.track.kind, 'stream:', event.streams[0]?.id);
        const remoteStream = event.streams[0];
        const hasVideoTrack = remoteStream.getVideoTracks().length > 0;
        console.log('[ScreenShare] Remote stream has video track:', hasVideoTrack);
        set({ remoteScreenStream: remoteStream, isRemoteScreenSharing: hasVideoTrack });
        
        // 트랙 종료 감지
        event.track.onended = () => {
            console.log('[ScreenShare] Remote track ended');
            const currentStream = get().remoteScreenStream;
            if (currentStream) {
                const stillHasVideo = currentStream.getVideoTracks().length > 0;
                if (!stillHasVideo) {
                    set({ isRemoteScreenSharing: false, remoteScreenStream: null });
                }
            }
        };
      };

      // ICE Candidate
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          const channel = get().screenSignalingChannel;
          if (channel) {
            channel.send({
              type: 'broadcast',
              event: 'screen_candidate',
              payload: { candidate: event.candidate, from: userId },
            });
          }
        }
      };

      // 시그널링 채널
      const channel = supabase.channel(`screen_signaling:${channelId}`);
      
      channel
        .on('broadcast', { event: 'screen_offer' }, async ({ payload }) => {
          if (payload.from === userId) return;
          console.log(`[ScreenShare] Received Offer from ${payload.from}`);

          try {
            if ((pc.signalingState as string) === 'closed') return;
            
            await pc.setRemoteDescription(new RTCSessionDescription(payload.offer));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            console.log('[ScreenShare] Answer sent');

            channel.send({
              type: 'broadcast',
              event: 'screen_answer',
              payload: { answer, from: userId },
            });
          } catch (err) {
            console.error('[ScreenShare] Error handling offer:', err);
          }
        })
        .on('broadcast', { event: 'screen_answer' }, async ({ payload }) => {
          if (payload.from === userId) return;
          console.log(`[ScreenShare] Received Answer from ${payload.from}`);

          try {
            if ((pc.signalingState as string) === 'closed' || pc.signalingState === 'stable') return;
            
            await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
            console.log('[ScreenShare] Connection established');
            set({ status: 'connected' });
          } catch (err) {
            console.error('[ScreenShare] Error handling answer:', err);
          }
        })
        .on('broadcast', { event: 'screen_candidate' }, async ({ payload }) => {
          if (payload.from === userId) return;

          try {
            if ((pc.signalingState as string) === 'closed' || !pc.remoteDescription) return;
            if (payload.candidate) {
              await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
            }
          } catch (err) {
             console.error('[ScreenShare] Error handling candidate:', err);
          }
        })
        .subscribe(async (status) => {
          console.log(`[ScreenShare] Signaling Channel Status: ${status}`);
          if (status === 'SUBSCRIBED') {
            set({ screenSignalingChannel: channel });
            
            await channel.track({ 
                user_id: userId, 
                online_at: new Date().toISOString() 
            });
          }
        });

      // 백그라운드 복귀 감지
      if (!screenVisibilityHandler) {
        screenVisibilityHandler = () => {
          if (!document.hidden) {
            const { screenPeerConnection, currentChannelId } = get();
            
            if (currentChannelId && screenPeerConnection) {
              const iceState = screenPeerConnection.iceConnectionState;
              const connState = screenPeerConnection.connectionState;
              
              console.log('[ScreenShare] App returned from background. ICE:', iceState, 'Conn:', connState);
              
              if (
                iceState === 'disconnected' || 
                iceState === 'failed' || 
                connState === 'disconnected' || 
                connState === 'failed'
              ) {
                console.log('[ScreenShare] Attempting reconnection...');
                screenPeerConnection.restartIce();
              }
            }
          }
        };
        document.addEventListener('visibilitychange', screenVisibilityHandler);
      }

    } catch (error) {
      console.error('[ScreenShare] joinScreenChannel error:', error);
    }
  },

  leaveScreenChannel: () => {
    console.log('[ScreenShare] leaveScreenChannel called');
    
    if (screenVisibilityHandler) {
        document.removeEventListener('visibilitychange', screenVisibilityHandler);
        screenVisibilityHandler = null;
    }

    const { screenPeerConnection, screenSignalingChannel, localScreenStream } = get();

    if (localScreenStream) {
      localScreenStream.getTracks().forEach(track => track.stop());
    }

    if (screenPeerConnection) {
      screenPeerConnection.ontrack = null;
      screenPeerConnection.onicecandidate = null;
      screenPeerConnection.onconnectionstatechange = null;
      screenPeerConnection.oniceconnectionstatechange = null;
      screenPeerConnection.close();
      console.log('[ScreenShare] PeerConnection closed');
    }

    if (screenSignalingChannel) {
      supabase.removeChannel(screenSignalingChannel);
      console.log('[ScreenShare] Signaling channel removed');
    }

    set({
      localScreenStream: null,
      remoteScreenStream: null,
      screenPeerConnection: null,
      screenSignalingChannel: null,
      isScreenSharing: false,
      isRemoteScreenSharing: false,
      currentChannelId: null,
      status: 'disconnected',
      screenSources: [],
    });
  },

  startScreenShare: async (channelId: string, userId: string, sourceId?: string) => {
    console.log('[ScreenShare] startScreenShare called:', { channelId, userId, sourceId });
    
    const { isScreenSharing, screenPeerConnection, currentChannelId } = get();
    
    if (isScreenSharing) {
        console.log('[ScreenShare] Already sharing screen');
        return;
    }

    // 아직 채널에 입장하지 않았다면 먼저 입장
    if (!screenPeerConnection || currentChannelId !== channelId) {
        console.log('[ScreenShare] Joining screen channel first...');
        await get().joinScreenChannel(channelId, userId);
        await new Promise(resolve => setTimeout(resolve, 200));
    }

    try {
      let screenStream: MediaStream;
      const electronAPI = (window as any).electronAPI;
      const isElectron = !!electronAPI;

      if (isElectron) {
          if (!sourceId) {
              console.log('[ScreenShare] Requesting screen sources for selection...');
              await get().fetchScreenSources();
              return;
          }

          try {
              console.log('[ScreenShare] Starting screen share with source:', sourceId);
              screenStream = await (navigator.mediaDevices as any).getUserMedia({
                  audio: false,
                  video: {
                      mandatory: {
                          chromeMediaSource: 'desktop',
                          chromeMediaSourceId: sourceId
                      }
                  }
              });
          } catch (err) {
              console.warn('[ScreenShare] getUserMedia failed:', err);
              throw err;
          }
      } else {
          screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: false,
          });
      }

      set({ screenSources: [] });

      const videoTrack = screenStream.getVideoTracks()[0];
      console.log('[ScreenShare] Screen track obtained:', videoTrack.id);
      
      videoTrack.onended = () => {
        console.log('[ScreenShare] Screen track ended via UI');
        get().stopScreenShare();
      };

      set({ localScreenStream: screenStream, isScreenSharing: true, status: 'connecting' });

      // 기존 PeerConnection 사용
      const pc = get().screenPeerConnection;
      const channel = get().screenSignalingChannel;
      
      if (!pc || !channel) {
          console.error('[ScreenShare] No PeerConnection or channel available');
          throw new Error('Screen channel not joined');
      }

      // 비디오 트랙 추가
      pc.addTrack(videoTrack, screenStream);
      console.log('[ScreenShare] Video track added to PeerConnection');

      // Offer 생성 및 전송
      setTimeout(async () => {
          try {
              if ((pc.signalingState as string) === 'closed') return;

              console.log('[ScreenShare] Creating Offer for screen share...');
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              
              channel.send({
                  type: 'broadcast',
                  event: 'screen_offer',
                  payload: { offer, from: userId },
              });
          } catch(e) {
               console.error('[ScreenShare] Offer creation failed:', e);
          }
      }, 200);

    } catch (error) {
      console.error('[ScreenShare] Screen share error:', error);
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
          toast.error('화면 공유 권한이 거부되었습니다.');
      } else {
          toast.error('화면 공유 실패');
      }
      get().stopScreenShare();
    }
  },

  stopScreenShare: () => {
    console.log('[ScreenShare] Stopping screen share...');
    const { localScreenStream, screenPeerConnection, screenSignalingChannel } = get();

    // 로컬 스트림 정지
    if (localScreenStream) {
      localScreenStream.getTracks().forEach(track => {
          console.log(`[ScreenShare] Stopping local screen track: ${track.id}`);
          track.stop();
      });
    }

    // PeerConnection에서 비디오 트랙 제거 (PeerConnection 자체는 유지)
    if (screenPeerConnection) {
        const senders = screenPeerConnection.getSenders();
        const videoSender = senders.find(s => s.track?.kind === 'video');
        
        if (videoSender) {
            try {
                console.log('[ScreenShare] Removing video sender from PeerConnection');
                screenPeerConnection.removeTrack(videoSender);
            } catch (e) {
                console.warn('[ScreenShare] Failed to remove track:', e);
            }
        }

        // Renegotiation (Offer 전송)
        if (screenSignalingChannel) {
            setTimeout(async () => {
                try {
                    if (screenPeerConnection.signalingState === 'closed') return;
                    
                    console.log('[ScreenShare] Creating Offer for stop screen share...');
                    const { data: { user } } = await supabase.auth.getUser();
                    if (user) {
                        const offer = await screenPeerConnection.createOffer();
                        await screenPeerConnection.setLocalDescription(offer);
                        screenSignalingChannel.send({
                            type: 'broadcast',
                            event: 'screen_offer',
                            payload: { offer, from: user.id },
                        });
                    }
                } catch (e) {
                    console.error('[ScreenShare] Stop screen share negotiation failed:', e);
                }
            }, 200);
        }
    }

    set({
      localScreenStream: null,
      isScreenSharing: false,
      screenSources: [],
    });
  },
}));


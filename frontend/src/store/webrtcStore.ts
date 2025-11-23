import { create } from 'zustand';
import { supabase } from '../utils/supabase';
import { RealtimeChannel } from '@supabase/supabase-js';
import { toast } from 'sonner';

/**
 * WebRTC Store - 음성 통화 전용
 * 오디오 트랙만 관리하며 화면 공유는 screenShareStore에서 처리
 */

interface WebRTCState {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  peerConnection: RTCPeerConnection | null;
  signalingChannel: RealtimeChannel | null;
  isMicMuted: boolean;
  isDeafened: boolean;
  currentChannelId: string | null;
  status: 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'failed';
  iceConnectionState: RTCIceConnectionState | null;
  signalingState: RTCSignalingState | null;
  isSpeaking: boolean;
  speakingUsers: Set<string>;
}

interface WebRTCActions {
  joinChannel: (channelId: string, userId: string) => Promise<void>;
  leaveChannel: () => void;
  toggleMic: () => void;
  toggleDeaf: () => void;
}

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' }
  ],
};

let connectionTimeout: ReturnType<typeof setTimeout> | null = null;
let audioContext: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let microphone: MediaStreamAudioSourceNode | null = null;
let speakingInterval: ReturnType<typeof setInterval> | null = null;
let visibilityChangeHandler: (() => void) | null = null;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 3;

export const useWebRTCStore = create<WebRTCState & WebRTCActions>((set, get) => ({
  localStream: null,
  remoteStream: null,
  peerConnection: null,
  signalingChannel: null,
  isMicMuted: false,
  isDeafened: false,
  currentChannelId: null,
  status: 'disconnected',
  iceConnectionState: null,
  signalingState: null,
  isSpeaking: false,
  speakingUsers: new Set(),

  joinChannel: async (channelId: string, userId: string) => {
    console.log(`[Voice] joinChannel called: ${channelId}, user: ${userId}`);
    const { currentChannelId, status } = get();
    
    if (currentChannelId === channelId && (status === 'connected' || status === 'connecting')) {
        console.log('[Voice] Already connected/connecting. Ignoring duplicate call.');
        return;
    }

    if (currentChannelId || status !== 'disconnected') {
        console.log('[Voice] Cleaning up previous connection...');
        get().leaveChannel();
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    set({ currentChannelId: channelId, status: 'connecting' });

    try {
      console.log('[Voice] Requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      console.log('[Voice] Local audio stream obtained:', stream.id);
      
      stream.getAudioTracks().forEach(track => {
          track.enabled = false;
      });
      
      set({ localStream: stream });

      const pc = new RTCPeerConnection(ICE_SERVERS);
      set({ peerConnection: pc });

      pc.onconnectionstatechange = () => {
        const newState = pc.connectionState;
        console.log(`[Voice] Connection State: ${newState}`);
        
        if (newState === 'connected') {
            set({ status: 'connected' });
            const { isMicMuted, localStream } = get();
            console.log(`[Voice] Connected! Syncing mic state. Muted: ${isMicMuted}`);
            if (localStream) {
                localStream.getAudioTracks().forEach(track => {
                    track.enabled = !isMicMuted;
                });
            }
            pc.getSenders().forEach(sender => {
                if (sender.track && sender.track.kind === 'audio') {
                    sender.track.enabled = !isMicMuted;
                }
            });
        } else if (newState === 'disconnected' || newState === 'failed') {
            console.warn(`[Voice] Connection ${newState}`);
            set({ status: newState === 'failed' ? 'failed' : 'disconnected' });
            const { localStream } = get();
            if (localStream) {
                localStream.getAudioTracks().forEach(track => {
                    track.enabled = false;
                });
            }
        } else if (newState === 'connecting') {
            set({ status: 'connecting' });
        }
      };
      
      pc.oniceconnectionstatechange = () => {
        console.log(`[Voice] ICE Connection State: ${pc.iceConnectionState}`);
        set({ iceConnectionState: pc.iceConnectionState });
        
        if (pc.iceConnectionState === 'failed') {
            console.warn('[Voice] ICE Failed, restarting ICE...');
            set({ status: 'reconnecting' });
            pc.restartIce();
        } else if (pc.iceConnectionState === 'disconnected') {
            console.warn('[Voice] ICE Disconnected, waiting...');
            set({ status: 'reconnecting' });
            
            setTimeout(() => {
                if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
                    console.log('[Voice] ICE still disconnected/failed, restarting ICE...');
                    pc.restartIce();
                }
            }, 5000);
        } else if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
            set({ status: 'connected' });
            reconnectAttempts = 0;
        }
      };

      pc.onsignalingstatechange = () => {
        console.log(`[Voice] Signaling State: ${pc.signalingState}`);
        set({ signalingState: pc.signalingState });
      };
      
      stream.getTracks().forEach((track) => {
        console.log(`[Voice] Adding local track: ${track.kind}, id: ${track.id}`);
        pc.addTrack(track, stream);
      });

      pc.ontrack = (event) => {
        console.log('[Voice] Received remote track:', event.track.kind, event.streams[0]?.id);
        const remoteStream = event.streams[0];
        set({ remoteStream: remoteStream }); 
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          const channel = get().signalingChannel;
          if (channel) {
            channel.send({
              type: 'broadcast',
              event: 'voice_candidate',
              payload: { candidate: event.candidate, from: userId },
            });
          }
        }
      };

      // 오디오 분석 (말하기 감지)
      if (!audioContext) {
          audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      if (audioContext.state === 'suspended') {
          await audioContext.resume();
      }
      
      const source = audioContext.createMediaStreamSource(stream);
      const analyserNode = audioContext.createAnalyser();
      analyserNode.fftSize = 256;
      source.connect(analyserNode);
      
      microphone = source;
      analyser = analyserNode;
      
      if (speakingInterval) clearInterval(speakingInterval);
      
      speakingInterval = setInterval(() => {
          const { isMicMuted, isSpeaking, signalingChannel, status } = get();
          
          if (status !== 'connected' || !analyser || isMicMuted) {
               if (isSpeaking) {
                  set({ isSpeaking: false });
                  signalingChannel?.send({
                      type: 'broadcast',
                      event: 'speaking',
                      payload: { isSpeaking: false, userId },
                  });
              }
              return;
          }
          
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(dataArray);
          
          const sum = dataArray.reduce((a, b) => a + b, 0);
          const average = sum / dataArray.length;
          const isNowSpeaking = average > 10;
          
          if (isNowSpeaking !== isSpeaking) {
              set({ isSpeaking: isNowSpeaking });
              signalingChannel?.send({
                  type: 'broadcast',
                  event: 'speaking',
                  payload: { isSpeaking: isNowSpeaking, userId },
              });
          }
      }, 100);

      // 시그널링 채널 (음성 전용)
      const channel = supabase.channel(`voice_signaling:${channelId}`);
      
      channel
        .on('broadcast', { event: 'voice_offer' }, async ({ payload }) => {
          if (payload.from === userId) return;
          console.log(`[Voice] Received Offer from ${payload.from}. SignalingState: ${pc.signalingState}`);

          try {
            if ((pc.signalingState as string) === 'closed') {
                console.warn('[Voice] Ignored Offer: signalingState is closed');
                return;
            }
            
            await pc.setRemoteDescription(new RTCSessionDescription(payload.offer));
            console.log('[Voice] Remote Description set (Offer)');
            
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            console.log('[Voice] Local Description set (Answer)');

            channel.send({
              type: 'broadcast',
              event: 'voice_answer',
              payload: { answer, from: userId },
            });
          } catch (err) {
            console.error('[Voice] Error handling offer:', err);
          }
        })
        .on('broadcast', { event: 'voice_answer' }, async ({ payload }) => {
          if (payload.from === userId) return;
          console.log(`[Voice] Received Answer from ${payload.from}. SignalingState: ${pc.signalingState}`);

          try {
            const currentState = pc.signalingState;
            if ((currentState as string) === 'closed') return;
            if (currentState === 'stable') {
                console.warn('[Voice] Ignored Answer: signalingState is stable');
                return;
            }
            
            await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
            console.log('[Voice] Remote Description set (Answer). Connection Established.');
            set({ status: 'connected' });
          } catch (err) {
            console.error('[Voice] Error handling answer:', err);
          }
        })
        .on('broadcast', { event: 'voice_candidate' }, async ({ payload }) => {
          if (payload.from === userId) return;

          try {
            if ((pc.signalingState as string) === 'closed') {
                 console.warn('[Voice] Ignored Candidate: Signaling closed');
                 return;
            }
            if (!pc.remoteDescription) {
                 console.warn('[Voice] Ignored Candidate: No remote description');
                 return;
            }
            
            if (payload.candidate) {
              await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
            }
          } catch (err) {
             console.error('[Voice] Error handling candidate:', err);
          }
        })
        .on('broadcast', { event: 'speaking' }, ({ payload }) => {
            const { isSpeaking, userId: speakerId } = payload;
            set(state => {
                const newSpeakingUsers = new Set(state.speakingUsers);
                if (isSpeaking) {
                    newSpeakingUsers.add(speakerId);
                } else {
                    newSpeakingUsers.delete(speakerId);
                }
                return { speakingUsers: newSpeakingUsers };
            });
        })
        .subscribe(async (status) => {
          console.log(`[Voice] Signaling Channel Status: ${status}`);
          if (status === 'SUBSCRIBED') {
            set({ signalingChannel: channel });
            
            await channel.track({ 
                user_id: userId, 
                online_at: new Date().toISOString() 
            });

            if (connectionTimeout) clearTimeout(connectionTimeout);
            
            connectionTimeout = setTimeout(async () => {
                if (get().currentChannelId !== channelId) return;

                const remoteConnections = await supabase
                    .from('channel_connections')
                    .select('user_id')
                    .eq('channel_id', channelId)
                    .neq('user_id', userId);
                
                console.log(`[Voice] Checking for existing peers: ${remoteConnections.data?.length || 0}`);

                if (remoteConnections.data && remoteConnections.data.length > 0) {
                    try {
                        if ((pc.signalingState as string) === 'closed') return;

                        console.log('[Voice] Creating initial Offer...');
                        const offer = await pc.createOffer();
                        if ((pc.signalingState as string) === 'closed') return;
                        
                        await pc.setLocalDescription(offer);
                        console.log('[Voice] Local Description set (Initial Offer)');
                        
                        channel.send({
                            type: 'broadcast',
                            event: 'voice_offer',
                            payload: { offer, from: userId },
                        });
                    } catch(e) {
                         console.error('[Voice] Initial offer failed:', e);
                    }
                }
            }, 500);
          }
        });

      // 백그라운드 복귀 감지
      if (!visibilityChangeHandler) {
        visibilityChangeHandler = () => {
          if (!document.hidden) {
            const { peerConnection, currentChannelId } = get();
            
            if (currentChannelId && peerConnection) {
              const iceState = peerConnection.iceConnectionState;
              const connState = peerConnection.connectionState;
              
              if (
                iceState === 'disconnected' || 
                iceState === 'failed' || 
                connState === 'disconnected' || 
                connState === 'failed'
              ) {
                if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
                  reconnectAttempts++;
                  set({ status: 'reconnecting' });
                  peerConnection.restartIce();
                  
                  setTimeout(async () => {
                    const { peerConnection, currentChannelId } = get();
                    if (
                      peerConnection && 
                      currentChannelId &&
                      (peerConnection.iceConnectionState === 'disconnected' || 
                       peerConnection.iceConnectionState === 'failed')
                    ) {
                      const channelIdToReconnect = currentChannelId;
                      const { data: { user: currentUser } } = await supabase.auth.getUser();
                      
                      if (currentUser) {
                        get().leaveChannel();
                        setTimeout(() => {
                          get().joinChannel(channelIdToReconnect, currentUser.id);
                        }, 1000);
                      }
                    }
                  }, 5000);
                } else {
                  toast.error('연결이 끊어졌습니다.');
                }
              }
            }
          }
        };
        document.addEventListener('visibilitychange', visibilityChangeHandler);
      }

    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        toast.error('마이크 권한이 거부되었습니다.');
      } else {
        toast.error('음성 채널 접속 실패');
      }
      get().leaveChannel();
    }
  },

  leaveChannel: () => {
    console.log('[Voice] leaveChannel called');
    if (connectionTimeout) {
        clearTimeout(connectionTimeout);
        connectionTimeout = null;
    }
    
    if (speakingInterval) {
        clearInterval(speakingInterval);
        speakingInterval = null;
    }
    
    if (microphone) {
        try { microphone.disconnect(); } catch (e) {}
        microphone = null;
    }
    
    if (analyser) {
        try { analyser.disconnect(); } catch (e) {}
        analyser = null;
    }

    if (audioContext && audioContext.state !== 'closed') {
        audioContext.close().catch(() => {});
        audioContext = null;
    }

    if (visibilityChangeHandler) {
        document.removeEventListener('visibilitychange', visibilityChangeHandler);
        visibilityChangeHandler = null;
    }
    
    reconnectAttempts = 0;

    const { localStream, peerConnection, signalingChannel } = get();

    if (localStream) {
      localStream.getTracks().forEach(track => {
          track.stop();
          console.log(`[Voice] Stopped local track: ${track.id}`);
      });
    }

    if (peerConnection) {
      peerConnection.ontrack = null;
      peerConnection.onicecandidate = null;
      peerConnection.onconnectionstatechange = null;
      peerConnection.oniceconnectionstatechange = null;
      peerConnection.close();
      console.log('[Voice] PeerConnection closed');
    }

    if (signalingChannel) {
      supabase.removeChannel(signalingChannel);
      console.log('[Voice] Signaling channel removed');
    }

    set({
      localStream: null,
      remoteStream: null,
      peerConnection: null,
      signalingChannel: null,
      currentChannelId: null,
      status: 'disconnected',
      iceConnectionState: null,
      signalingState: null,
      isSpeaking: false,
      speakingUsers: new Set(),
    });
  },

  toggleMic: () => {
    const { peerConnection, isMicMuted, localStream } = get();
    const newMutedState = !isMicMuted;
    
    if (peerConnection) {
        const senders = peerConnection.getSenders();
        const audioSenders = senders.filter(s => s.track?.kind === 'audio');
        
        audioSenders.forEach(sender => {
            if (sender.track) {
                sender.track.enabled = !newMutedState;
            }
        });
    }
    
    if (localStream) {
         localStream.getAudioTracks().forEach(track => {
            track.enabled = !newMutedState;
        });
    }

    set({ isMicMuted: newMutedState });
  },

  toggleDeaf: () => {
    const { isDeafened } = get();
    set({ isDeafened: !isDeafened });
  }
}));

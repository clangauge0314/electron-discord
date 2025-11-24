import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import * as mediasoupClient from 'mediasoup-client';
import { toast } from 'sonner';

// 백엔드 URL 설정 (환경변수 또는 하드코딩)
const SERVER_URL = import.meta.env.VITE_MEDIASOUP_SERVER_URL || 'http://localhost:3001';

interface PeerInfo {
  userId: string;
  audio?: boolean;
  screen?: boolean;
}

interface MediaState {
  socket: Socket | null;
  device: mediasoupClient.types.Device | null;
  sendTransport: mediasoupClient.types.Transport | null;
  recvTransport: mediasoupClient.types.Transport | null;
  
  producers: Map<string, mediasoupClient.types.Producer>;
  consumers: Map<string, mediasoupClient.types.Consumer>;
  producerIdToUserId: Map<string, { userId: string; kind: string }>;
  
  remoteAudioStreams: Map<string, MediaStream>;
  remoteScreenStreams: Map<string, MediaStream>;
  
  localAudioStream: MediaStream | null;
  localScreenStream: MediaStream | null;
  
  isConnected: boolean;
  isMicMuted: boolean;
  isDeafened: boolean;
  isScreenSharing: boolean;
  
  currentChannelId: string | null;
  currentMicDeviceId: string | null;
  availableMicrophones: MediaDeviceInfo[];
  
  peers: Map<string, PeerInfo>;
  speakingUsers: Set<string>;
}

interface MediaActions {
  joinChannel: (channelId: string, userId: string) => Promise<void>;
  leaveChannel: () => void;
  toggleMic: () => void;
  toggleDeaf: () => void;
  startScreenShare: (sourceId?: string) => Promise<void>;
  stopScreenShare: () => void;
  fetchScreenSources: () => Promise<any[]>;
  fetchMicrophones: () => Promise<void>;
  changeMicrophone: (deviceId: string) => Promise<void>;
}

interface TransportConnectParams { dtlsParameters: mediasoupClient.types.DtlsParameters }
interface ProduceParams { kind: mediasoupClient.types.MediaKind; rtpParameters: mediasoupClient.types.RtpParameters; appData: any }

let visibilityChangeHandler: (() => void) | null = null;

export const useMediasoupStore = create<MediaState & MediaActions>((set, get) => ({
  socket: null,
  device: null,
  sendTransport: null,
  recvTransport: null,
  producers: new Map(),
  consumers: new Map(),
  producerIdToUserId: new Map(),
  remoteAudioStreams: new Map(),
  remoteScreenStreams: new Map(),
  localAudioStream: null,
  localScreenStream: null,
  isConnected: false,
  isMicMuted: false,
  isDeafened: false,
  isScreenSharing: false,
  currentChannelId: null,
  currentMicDeviceId: null,
  availableMicrophones: [],
  peers: new Map(),
  speakingUsers: new Set(),

  joinChannel: async (channelId: string, userId: string) => {
    try {
      const { currentChannelId } = get();
      if (currentChannelId === channelId) return;
      if (currentChannelId) get().leaveChannel();

      console.log('[Mediasoup] Connecting to server:', SERVER_URL);
      
      const socket = io(SERVER_URL);
      
      socket.on('connect', () => {
        console.log('[Mediasoup] Socket connected');
      });


      set({ socket, currentChannelId: channelId });

      // 1. Join Room & Get Router Capabilities
      const { routerRtpCapabilities, producerList } = await new Promise<any>((resolve, reject) => {
        socket.emit('joinRoom', { roomId: channelId, userId }, (response: any) => {
          if (response.error) reject(response.error);
          else resolve(response);
        });
      });

      // 2. Load Device
      const device = new mediasoupClient.Device();
      await device.load({ routerRtpCapabilities });
      set({ device });

      // 3. Create Transports
      const sendTransport = await createTransport(socket, device, 'send', { channelId, userId });
      const recvTransport = await createTransport(socket, device, 'recv', { channelId, userId });
      
      set({ sendTransport, recvTransport });

      // 4. Produce Audio
      const { currentMicDeviceId } = get();
      const audioConstraints: MediaStreamConstraints = {
        audio: currentMicDeviceId ? { deviceId: { exact: currentMicDeviceId } } : true
      };
      const stream = await navigator.mediaDevices.getUserMedia(audioConstraints);
      const audioTrack = stream.getAudioTracks()[0];
      audioTrack.enabled = !get().isMicMuted;
      
      if (!currentMicDeviceId && audioTrack.getSettings().deviceId) {
        set({ currentMicDeviceId: audioTrack.getSettings().deviceId });
      }
      
      set({ localAudioStream: stream });

      const audioProducer = await sendTransport.produce({ track: audioTrack, appData: { kind: 'audio' } });
      const newProducers = new Map(get().producers);
      newProducers.set('audio', audioProducer);
      set({ producers: newProducers, isConnected: true });

      // 5. Consume Existing Producers
      for (const remoteProducer of producerList) {
        await consumeProducer(socket, device, recvTransport, remoteProducer.producerId, remoteProducer.userId, remoteProducer.kind, get, set);
      }

      // 6. Handle New Producers
      socket.on('newProducer', async ({ producerId, userId: producerUserId, kind }: { producerId: string, userId: string, kind: string }) => {
        await consumeProducer(socket, device, recvTransport, producerId, producerUserId, kind, get, set);
      });

      socket.on('producerClosed', ({ producerId }: { producerId: string }) => {
        const { consumers, producerIdToUserId, remoteAudioStreams, remoteScreenStreams } = get();
        const consumer = consumers.get(producerId);
        const producerInfo = producerIdToUserId.get(producerId);
        
        if (consumer) {
            consumer.close();
            const newConsumers = new Map(consumers);
            newConsumers.delete(producerId);
            set({ consumers: newConsumers });
        }
        
        if (producerInfo) {
            const { userId, kind } = producerInfo;
            const newProducerIdToUserId = new Map(producerIdToUserId);
            newProducerIdToUserId.delete(producerId);
            set({ producerIdToUserId: newProducerIdToUserId });
            
            if (kind === 'audio') {
                const newRemoteAudio = new Map(remoteAudioStreams);
                newRemoteAudio.delete(userId);
                set({ remoteAudioStreams: newRemoteAudio });
                
                const peers = new Map(get().peers);
                const peer = peers.get(userId);
                if (peer) {
                    peer.audio = false;
                    peers.set(userId, peer);
                    set({ peers });
                }
            } else if (kind === 'video' || kind === 'screen') {
                const newRemoteScreen = new Map(remoteScreenStreams);
                newRemoteScreen.delete(userId);
                set({ remoteScreenStreams: newRemoteScreen });
                
                const peers = new Map(get().peers);
                const peer = peers.get(userId);
                if (peer) {
                    peer.screen = false;
                    peers.set(userId, peer);
                    set({ peers });
                }
            }
        }
      });

      // 7. Handle Active Speaker
      socket.on('activeSpeaker', ({ userId, volume }: { userId: string | null, volume?: number }) => {
          const speakingUsers = new Set(get().speakingUsers);
          if (userId) {
              speakingUsers.add(userId);
          } else {
              speakingUsers.clear(); 
          }
          set({ speakingUsers });
      });

      // 8. Handle Page Visibility for Web Browser (백그라운드에서도 화면 공유 유지)
      if (visibilityChangeHandler) {
        document.removeEventListener('visibilitychange', visibilityChangeHandler);
      }
      
      visibilityChangeHandler = () => {
        if (document.hidden) {
          const { isScreenSharing, localScreenStream } = get();
          if (isScreenSharing && localScreenStream) {
            const videoTrack = localScreenStream.getVideoTracks()[0];
            if (videoTrack && videoTrack.readyState === 'live') {
              try {
                videoTrack.requestFrame();
              } catch (e) {
                console.log('[Mediasoup] requestFrame not supported');
              }
            }
          }
        }
      };
      
      document.addEventListener('visibilitychange', visibilityChangeHandler);
      
      socket.on('disconnect', () => {
        if (visibilityChangeHandler) {
          document.removeEventListener('visibilitychange', visibilityChangeHandler);
          visibilityChangeHandler = null;
        }
        console.log('[Mediasoup] Socket disconnected');
        set({ isConnected: false });
      });

    } catch (error) {
      console.error('[Mediasoup] Join failed:', error);
      toast.error('음성 채널 접속 실패');
      get().leaveChannel();
    }
  },

  leaveChannel: () => {
    const { socket, localAudioStream, localScreenStream, sendTransport, recvTransport } = get();
    
    if (localAudioStream) localAudioStream.getTracks().forEach(t => t.stop());
    if (localScreenStream) localScreenStream.getTracks().forEach(t => t.stop());
    
    if (sendTransport) sendTransport.close();
    if (recvTransport) recvTransport.close();
    
    if (socket) socket.disconnect();

    if (visibilityChangeHandler) {
      document.removeEventListener('visibilitychange', visibilityChangeHandler);
      visibilityChangeHandler = null;
    }

    set({
      socket: null,
      device: null,
      sendTransport: null,
      recvTransport: null,
      producers: new Map(),
      consumers: new Map(),
      producerIdToUserId: new Map(),
      remoteAudioStreams: new Map(),
      remoteScreenStreams: new Map(),
      localAudioStream: null,
      localScreenStream: null,
      isConnected: false,
      currentChannelId: null,
      peers: new Map(),
      speakingUsers: new Set()
    });
  },

  toggleMic: () => {
    const { isMicMuted, localAudioStream, producers } = get();
    const newMuted = !isMicMuted;
    
    if (localAudioStream) {
        localAudioStream.getAudioTracks().forEach(t => t.enabled = !newMuted);
    }
    
    const audioProducer = producers.get('audio');
    if (audioProducer) {
        if (newMuted) audioProducer.pause();
        else audioProducer.resume();
    }

    set({ isMicMuted: newMuted });
  },

  toggleDeaf: () => {
    // Client-side audio element muting logic in component
    set(state => ({ isDeafened: !state.isDeafened }));
  },

  fetchScreenSources: async () => {
      const electronAPI = (window as any).electronAPI;
      if (electronAPI) {
          try {
              return await electronAPI.getScreenSources();
          } catch (e) {
              console.error(e);
              return [];
          }
      }
      return [];
  },

  startScreenShare: async (sourceId?: string) => {
    try {
      const { device, sendTransport, isScreenSharing } = get();
      if (isScreenSharing || !device || !sendTransport) return;

      const electronAPI = (window as any).electronAPI;
      
      if (electronAPI) {
        await electronAPI.startScreenShare();
      }

      let stream: MediaStream;

      if (electronAPI && sourceId) {
          stream = await (navigator.mediaDevices as any).getUserMedia({
              audio: false,
              video: {
                  mandatory: {
                      chromeMediaSource: 'desktop',
                      chromeMediaSourceId: sourceId
                  }
              }
          });
      } else {
          stream = await navigator.mediaDevices.getDisplayMedia({ 
            video: {
              displaySurface: 'monitor',
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              frameRate: { ideal: 30 }
            } as any
          });
      }

      const videoTrack = stream.getVideoTracks()[0];
      videoTrack.onended = () => get().stopScreenShare();

      set({ localScreenStream: stream });

      const screenProducer = await sendTransport.produce({ track: videoTrack, appData: { kind: 'screen' } });
      
      const newProducers = new Map(get().producers);
      newProducers.set('screen', screenProducer);
      set({ producers: newProducers, isScreenSharing: true });

    } catch (error) {
      console.error('[Mediasoup] Screen share failed:', error);
      toast.error('화면 공유 실패');
      
      const electronAPI = (window as any).electronAPI;
      if (electronAPI) {
        await electronAPI.stopScreenShare();
      }
    }
  },

  stopScreenShare: () => {
    const { producers, localScreenStream, socket } = get();
    const screenProducer = producers.get('screen');
    
    if (screenProducer) {
        const producerId = screenProducer.id;
        screenProducer.close();
        const newProducers = new Map(producers);
        newProducers.delete('screen');
        set({ producers: newProducers });
        
        // 서버에 Producer 종료 알림
        if (socket) {
            socket.emit('closeProducer', { producerId }, () => {});
        }
    }

    if (localScreenStream) {
        localScreenStream.getTracks().forEach(t => t.stop());
        set({ localScreenStream: null });
    }

    const electronAPI = (window as any).electronAPI;
    if (electronAPI) {
      electronAPI.stopScreenShare();
    }

    set({ isScreenSharing: false });
  },

  fetchMicrophones: async () => {
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      const devices = await navigator.mediaDevices.enumerateDevices();
      const microphones = devices.filter(device => device.kind === 'audioinput');
      set({ availableMicrophones: microphones });
    } catch (error) {
      console.error('[Mediasoup] Failed to fetch microphones:', error);
      toast.error('마이크 목록을 가져올 수 없습니다');
    }
  },

  changeMicrophone: async (deviceId: string) => {
    try {
      const { sendTransport, producers, isMicMuted, localAudioStream } = get();
      
      if (!sendTransport) {
        set({ currentMicDeviceId: deviceId });
        return;
      }

      if (localAudioStream) {
        localAudioStream.getTracks().forEach(t => t.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: { exact: deviceId } }
      });
      
      const audioTrack = stream.getAudioTracks()[0];
      audioTrack.enabled = !isMicMuted;

      const oldProducer = producers.get('audio');
      if (oldProducer) {
        await oldProducer.replaceTrack({ track: audioTrack });
      }

      set({ 
        localAudioStream: stream,
        currentMicDeviceId: deviceId
      });

      toast.success('마이크가 변경되었습니다');
    } catch (error) {
      console.error('[Mediasoup] Failed to change microphone:', error);
      toast.error('마이크 변경 실패');
    }
  }
}));

// Helper functions
async function createTransport(socket: Socket, device: mediasoupClient.types.Device, direction: 'send' | 'recv', _context: any) {
  const transportParams = await new Promise<any>((resolve, reject) => {
    socket.emit('createWebRtcTransport', { consumer: direction === 'recv' }, (response: any) => {
      if (response.error) reject(response.error);
      else resolve(response);
    });
  });

  const transport = direction === 'send' 
    ? device.createSendTransport(transportParams)
    : device.createRecvTransport(transportParams);

  transport.on('connect', ({ dtlsParameters }: TransportConnectParams, callback: () => void, errback: (error: Error) => void) => {
    socket.emit('connectTransport', { transportId: transport.id, dtlsParameters }, (response: any) => {
      if (response?.error) errback(new Error(response.error));
      else callback();
    });
  });

  if (direction === 'send') {
    transport.on('produce', ({ kind, rtpParameters, appData }: ProduceParams, callback: (data: { id: string }) => void, errback: (error: Error) => void) => {
      socket.emit('produce', { transportId: transport.id, kind, rtpParameters, appData }, (response: any) => {
        if (response?.error) errback(new Error(response.error));
        else callback({ id: response.id });
      });
    });
  }

  return transport;
}

async function consumeProducer(socket: Socket, device: mediasoupClient.types.Device, transport: mediasoupClient.types.Transport, producerId: string, userId: string, kind: string, get: any, set: any) {
  const { rtpCapabilities } = device;
  
  const data = await new Promise<any>((resolve, reject) => {
    socket.emit('consume', { transportId: transport.id, producerId, rtpCapabilities }, (response: any) => {
      if (response.error) reject(response.error);
      else resolve(response);
    });
  });

  const consumer = await transport.consume({
    id: data.id,
    producerId: data.producerId,
    kind: data.kind,
    rtpParameters: data.rtpParameters,
  });

  const stream = new MediaStream();
  stream.addTrack(consumer.track);

  // 상태 업데이트
  if (kind === 'audio') {
      const newRemoteAudio = new Map(get().remoteAudioStreams);
      newRemoteAudio.set(userId, stream);
      set({ remoteAudioStreams: newRemoteAudio });
  } else if (kind === 'video' || kind === 'screen') {
      const newRemoteScreen = new Map(get().remoteScreenStreams);
      newRemoteScreen.set(userId, stream);
      set({ remoteScreenStreams: newRemoteScreen });
  }

  const consumers = new Map(get().consumers);
  consumers.set(producerId, consumer);
  set({ consumers });

  const producerIdToUserId = new Map(get().producerIdToUserId);
  producerIdToUserId.set(producerId, { userId, kind });
  set({ producerIdToUserId });

  // Resume consumer
  socket.emit('resume', { consumerId: consumer.id }, () => {
      consumer.resume();
  });
  
  // Update peers map for UI
  const peers = new Map(get().peers);
  const peer = peers.get(userId) || { userId };
  if (kind === 'audio') peer.audio = true;
  if (kind === 'video' || kind === 'screen') peer.screen = true;
  peers.set(userId, peer);
  set({ peers });
}

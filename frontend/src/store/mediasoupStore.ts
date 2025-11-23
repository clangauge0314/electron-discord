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
  
  producers: Map<string, mediasoupClient.types.Producer>; // kind -> Producer (audio, screen)
  consumers: Map<string, mediasoupClient.types.Consumer>; // producerId -> Consumer
  
  remoteAudioStreams: Map<string, MediaStream>; // userId -> Stream
  remoteScreenStreams: Map<string, MediaStream>; // userId -> Stream
  
  localAudioStream: MediaStream | null;
  localScreenStream: MediaStream | null;
  
  isConnected: boolean;
  isMicMuted: boolean;
  isDeafened: boolean;
  isScreenSharing: boolean;
  
  currentChannelId: string | null;
  
  // UI 표시용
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
}

interface TransportConnectParams { dtlsParameters: mediasoupClient.types.DtlsParameters }
interface ProduceParams { kind: mediasoupClient.types.MediaKind; rtpParameters: mediasoupClient.types.RtpParameters; appData: any }

export const useMediasoupStore = create<MediaState & MediaActions>((set, get) => ({
  socket: null,
  device: null,
  sendTransport: null,
  recvTransport: null,
  producers: new Map(),
  consumers: new Map(),
  remoteAudioStreams: new Map(),
  remoteScreenStreams: new Map(),
  localAudioStream: null,
  localScreenStream: null,
  isConnected: false,
  isMicMuted: false,
  isDeafened: false,
  isScreenSharing: false,
  currentChannelId: null,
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

      socket.on('disconnect', () => {
        console.log('[Mediasoup] Socket disconnected');
        set({ isConnected: false });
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
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioTrack = stream.getAudioTracks()[0];
      audioTrack.enabled = !get().isMicMuted;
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
        const consumers = get().consumers;
        const consumer = consumers.get(producerId);
        if (consumer) {
            consumer.close();
            consumers.delete(producerId);
            set({ consumers: new Map(consumers) });
            
            // Clean up remote streams if necessary
            // (Logic to remove stream from map can be added here if needed)
        }
      });

      // 7. Handle Active Speaker
      socket.on('activeSpeaker', ({ userId, volume }: { userId: string | null, volume?: number }) => {
          const speakingUsers = new Set(get().speakingUsers);
          if (userId) {
              speakingUsers.add(userId);
          } else {
              // silence event (userId is null) or specific user silence logic if expanded
              speakingUsers.clear(); 
          }
          set({ speakingUsers });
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

    set({
      socket: null,
      device: null,
      sendTransport: null,
      recvTransport: null,
      producers: new Map(),
      consumers: new Map(),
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

      let stream: MediaStream;
      const electronAPI = (window as any).electronAPI;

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
          stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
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
    }
  },

  stopScreenShare: () => {
    const { producers, localScreenStream } = get();
    const screenProducer = producers.get('screen');
    
    if (screenProducer) {
        screenProducer.close();
        const newProducers = new Map(producers);
        newProducers.delete('screen');
        set({ producers: newProducers });
    }

    if (localScreenStream) {
        localScreenStream.getTracks().forEach(t => t.stop());
        set({ localScreenStream: null });
    }

    set({ isScreenSharing: false });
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

  // Resume consumer
  socket.emit('resume', { consumerId: consumer.id }, () => {
      consumer.resume(); // Optimistically resume
  });
  
  // Update peers map for UI
  const peers = new Map(get().peers);
  const peer = peers.get(userId) || { userId };
  if (kind === 'audio') peer.audio = true;
  if (kind === 'video' || kind === 'screen') peer.screen = true;
  peers.set(userId, peer);
  set({ peers });
}

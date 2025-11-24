const { getRoomBySocket, getRoomById } = require('../../utils/roomHelper');
const { createRouter } = require('../../services/mediasoup');
const config = require('../../config');

async function handleJoinRoom(socket, { roomId, userId }, rooms, callback) {
  try {
    const router = await createRouter(roomId, rooms);
    
    if (!rooms.has(roomId)) {
      const audioLevelObserver = await router.createAudioLevelObserver({
        maxEntries: 1,
        threshold: -80,
        interval: 800
      });

      audioLevelObserver.on('volumes', (volumes) => {
        const { producer, volume } = volumes[0];
        const room = rooms.get(roomId);
        if (!room) return;
        
        for (const peer of room.peers.values()) {
          if (peer.producers.has(producer.id)) {
            socket.to(roomId).emit('activeSpeaker', {
              userId: peer.userId,
              volume: volume
            });
            break;
          }
        }
      });
      
      audioLevelObserver.on('silence', () => {
        socket.to(roomId).emit('activeSpeaker', { userId: null });
      });

      rooms.set(roomId, { 
        roomId, 
        router, 
        audioLevelObserver, 
        peers: new Map() 
      });
    }
    
    const room = rooms.get(roomId);
    socket.join(roomId);

    room.peers.set(socket.id, {
      socket,
      userId,
      transports: new Map(),
      producers: new Map(),
      consumers: new Map(),
    });

    console.log(`User ${userId} joined room ${roomId}`);

    const producerList = [];
    for (const [otherSocketId, otherPeer] of room.peers) {
      if (otherSocketId !== socket.id) {
        for (const [producerId, producer] of otherPeer.producers) {
          producerList.push({
            producerId,
            userId: otherPeer.userId,
            kind: producer.kind
          });
        }
      }
    }

    callback({
      routerRtpCapabilities: router.rtpCapabilities,
      producerList
    });
  } catch (err) {
    console.error('[Room] Join error:', err);
    callback({ error: err.message });
  }
}

async function handleCreateWebRtcTransport(socket, { consumer }, rooms, callback) {
  try {
    const room = getRoomBySocket(socket, rooms);
    if (!room) return callback({ error: 'Room not found' });

    const { maxIncomingBitrate, initialAvailableOutgoingBitrate } = config.mediasoup.webRtcTransport;

    const transport = await room.router.createWebRtcTransport({
      listenIps: config.mediasoup.webRtcTransport.listenIps,
      enableUdp: true,
      enableTcp: true,
      preferUdp: true,
      initialAvailableOutgoingBitrate,
    });

    if (maxIncomingBitrate) {
      try {
        await transport.setMaxIncomingBitrate(maxIncomingBitrate);
      } catch (error) {
      }
    }

    const peer = room.peers.get(socket.id);
    if (!peer) {
      return callback({ error: 'Peer not found' });
    }

    peer.transports.set(transport.id, transport);

    transport.on('dtlsstatechange', (dtlsState) => {
      if (dtlsState === 'closed') {
        transport.close();
      }
    });

    transport.on('close', () => {
      console.log('[Transport] Closed:', transport.id);
    });

    callback({
      id: transport.id,
      iceParameters: transport.iceParameters,
      iceCandidates: transport.iceCandidates,
      dtlsParameters: transport.dtlsParameters,
    });
  } catch (err) {
    console.error('[Room] Create transport error:', err);
    callback({ error: err.message });
  }
}

function cleanupRoom(socket, rooms) {
  let targetRoom = null;
  let targetRoomId = null;
  
  for (const [roomId, room] of rooms) {
    if (room.peers.has(socket.id)) {
      targetRoom = room;
      targetRoomId = roomId;
      break;
    }
  }

  if (!targetRoom) return;

  const peer = targetRoom.peers.get(socket.id);
  if (peer) {
    for (const transport of peer.transports.values()) {
      transport.close();
    }
    targetRoom.peers.delete(socket.id);
  }

  if (targetRoom.peers.size === 0) {
    targetRoom.router.close();
    rooms.delete(targetRoomId);
    console.log(`[Room] Room ${targetRoomId} cleaned up`);
  }
}

module.exports = {
  handleJoinRoom,
  handleCreateWebRtcTransport,
  cleanupRoom,
};

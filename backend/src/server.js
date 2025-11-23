require('dotenv').config();
const mediasoup = require('mediasoup');
const express = require('express');
const socketIO = require('socket.io');
const http = require('http');
const cors = require('cors');
const config = require('./config');

const app = express();
app.use(cors());
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: '*', // 모든 도메인 허용 (개발용)
    methods: ['GET', 'POST']
  }
});

// Global variables
let worker;
const rooms = new Map(); // { roomId: { roomId, router, audioLevelObserver, peers: { socketId: { ... } } } }
const userPresence = new Map(); // { userId: { status, socketId, lastSeen, username } }
const socketToUser = new Map(); // { socketId: userId } for quick lookup

(async () => {
  try {
    await runMediasoupWorker();
    createSocketConnection();
    server.listen(config.listenPort, () => {
      console.log(`Listening on port ${config.listenPort}`);
    });
  } catch (err) {
    console.error(err);
  }
})();

async function runMediasoupWorker() {
  worker = await mediasoup.createWorker({
    logLevel: config.mediasoup.worker.logLevel,
    logTags: config.mediasoup.worker.logTags,
    rtcMinPort: config.mediasoup.worker.rtcMinPort,
    rtcMaxPort: config.mediasoup.worker.rtcMaxPort,
  });

  worker.on('died', () => {
    console.error('mediasoup worker died, exiting in 2 seconds... [pid:%d]', worker.pid);
    setTimeout(() => process.exit(1), 2000);
  });

  console.log('Mediasoup worker created [pid:%d]', worker.pid);
}

function createSocketConnection() {
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // ===== 사용자 상태 관리 =====
    socket.on('updatePresence', ({ userId, status, username }) => {
      console.log(`[Presence] User ${userId} status: ${status}`);
      
      userPresence.set(userId, {
        status, // 'online', 'idle', 'dnd', 'offline'
        socketId: socket.id,
        lastSeen: new Date(),
        username: username || 'Unknown'
      });
      
      socketToUser.set(socket.id, userId);
      
      // 모든 클라이언트에게 상태 변경 알림
      io.emit('presenceUpdate', {
        userId,
        status,
        lastSeen: new Date(),
        username: username || 'Unknown'
      });
    });
    
    // 특정 사용자들의 상태 조회
    socket.on('getPresence', ({ userIds }, callback) => {
      const presenceData = userIds.map(userId => {
        const data = userPresence.get(userId);
        return {
          userId,
          status: data?.status || 'offline',
          lastSeen: data?.lastSeen || null,
          username: data?.username || 'Unknown'
        };
      });
      callback(presenceData);
    });
    
    // 모든 온라인 사용자 조회
    socket.on('getAllPresence', (callback) => {
      const allPresence = Array.from(userPresence.entries()).map(([userId, data]) => ({
        userId,
        ...data
      }));
      callback(allPresence);
    });

    socket.on('joinRoom', async ({ roomId, userId }, callback) => {
      try {
        const router = await getOrCreateRouter(roomId);
        
        if (!rooms.has(roomId)) {
          // AudioLevelObserver 생성
          const audioLevelObserver = await router.createAudioLevelObserver({
            maxEntries: 1,
            threshold: -80,
            interval: 800
          });

          audioLevelObserver.on('volumes', (volumes) => {
            const { producer, volume } = volumes[0];
            const room = rooms.get(roomId);
            if (!room) return;
            // 해당 producer의 peer 찾기
            for (const peer of room.peers.values()) {
                if (peer.producers.has(producer.id)) {
                    io.to(roomId).emit('activeSpeaker', {
                        userId: peer.userId,
                        volume: volume
                    });
                    break;
                }
            }
          });
          
          audioLevelObserver.on('silence', () => {
             io.to(roomId).emit('activeSpeaker', { userId: null });
          });

          // roomId도 객체에 포함하여 저장
          rooms.set(roomId, { roomId, router, audioLevelObserver, peers: new Map() });
        }
        
        const room = rooms.get(roomId);
        socket.join(roomId); // socket.io 룸 기능 사용

        room.peers.set(socket.id, {
          socket,
          userId,
          transports: new Map(),
          producers: new Map(),
          consumers: new Map(),
        });

        console.log(`User ${userId} joined room ${roomId}`);

        // 기존 Producer들을 새 참가자에게 알림 (Consumer 생성을 위해)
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
        console.error(err);
        callback({ error: err.message });
      }
    });

    socket.on('createWebRtcTransport', async ({ consumer }, callback) => {
      try {
        const room = getRoomBySocket(socket);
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
        peer.transports.set(transport.id, transport);

        transport.on('dtlsstatechange', (dtlsState) => {
          if (dtlsState === 'closed') {
            transport.close();
          }
        });

        transport.on('close', () => {
          console.log('Transport closed');
        });

        callback({
          id: transport.id,
          iceParameters: transport.iceParameters,
          iceCandidates: transport.iceCandidates,
          dtlsParameters: transport.dtlsParameters,
        });
      } catch (err) {
        console.error(err);
        callback({ error: err.message });
      }
    });

    socket.on('connectTransport', async ({ transportId, dtlsParameters }, callback) => {
      try {
        const room = getRoomBySocket(socket);
        if (!room) return;
        const peer = room.peers.get(socket.id);
        const transport = peer.transports.get(transportId);
        
        await transport.connect({ dtlsParameters });
        callback({});
      } catch (err) {
        console.error(err);
        callback({ error: err.message });
      }
    });

    socket.on('produce', async ({ transportId, kind, rtpParameters, appData }, callback) => {
      try {
        const room = getRoomBySocket(socket);
        if (!room) return;
        const peer = room.peers.get(socket.id);
        const transport = peer.transports.get(transportId);

        const producer = await transport.produce({ kind, rtpParameters, appData });
        peer.producers.set(producer.id, producer);

        if (kind === 'audio') {
            room.audioLevelObserver.addProducer({ producerId: producer.id });
        }

        console.log(`Producer created: ${producer.id} (${kind}) by ${peer.userId}`);

        // 다른 피어들에게 알림 (room.roomId 사용)
        socket.to(room.roomId).emit('newProducer', {
          producerId: producer.id,
          userId: peer.userId,
          kind: producer.kind
        });

        producer.on('transportclose', () => {
          producer.close();
        });

        callback({ id: producer.id });
      } catch (err) {
        console.error(err);
        callback({ error: err.message });
      }
    });

    socket.on('consume', async ({ transportId, producerId, rtpCapabilities }, callback) => {
      try {
        const room = getRoomBySocket(socket);
        if (!room) return;
        const peer = room.peers.get(socket.id);
        const transport = peer.transports.get(transportId);

        if (!room.router.canConsume({ producerId, rtpCapabilities })) {
          return callback({ error: 'Cannot consume' });
        }

        const consumer = await transport.consume({
          producerId,
          rtpCapabilities,
          paused: true, // Start paused
        });

        peer.consumers.set(consumer.id, consumer);

        consumer.on('transportclose', () => {
          consumer.close();
        });

        consumer.on('producerclose', () => {
          socket.emit('producerClosed', { producerId });
          consumer.close();
          peer.consumers.delete(consumer.id);
        });

        callback({
          id: consumer.id,
          producerId,
          kind: consumer.kind,
          rtpParameters: consumer.rtpParameters,
          type: consumer.type,
          producerPaused: consumer.producerPaused
        });
      } catch (err) {
        console.error(err);
        callback({ error: err.message });
      }
    });

    socket.on('resume', async ({ consumerId }, callback) => {
        try {
            const room = getRoomBySocket(socket);
            if (!room) return;
            const peer = room.peers.get(socket.id);
            const consumer = peer.consumers.get(consumerId);
            await consumer.resume();
            callback({});
        } catch(err) {
            callback({ error: err.message });
        }
    });

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
      
      // 사용자 상태를 오프라인으로 변경
      const userId = socketToUser.get(socket.id);
      if (userId) {
        const userData = userPresence.get(userId);
        if (userData) {
          userPresence.set(userId, {
            ...userData,
            status: 'offline',
            lastSeen: new Date()
          });
          
          // 오프라인 상태 알림
          io.emit('presenceUpdate', {
            userId,
            status: 'offline',
            lastSeen: new Date(),
            username: userData.username
          });
          
          console.log(`[Presence] User ${userId} went offline`);
        }
        socketToUser.delete(socket.id);
      }
      
      // Mediasoup 방 정리
      const room = getRoomBySocket(socket);
      if (room) {
        const peer = room.peers.get(socket.id);
        // Clean up
        for (const transport of peer.transports.values()) {
            transport.close();
        }
        room.peers.delete(socket.id);
        
        // 방이 비었으면 정리
        if (room.peers.size === 0) {
            room.router.close();
            rooms.delete(room.roomId);
        }
      }
    });
  });
}

// 주기적으로 오래된 상태 정리 (10분 이상 업데이트 없는 경우)
setInterval(() => {
  const now = new Date();
  for (const [userId, data] of userPresence.entries()) {
    const timeDiff = now.getTime() - data.lastSeen.getTime();
    if (timeDiff > 10 * 60 * 1000 && data.status !== 'offline') {
      userPresence.set(userId, {
        ...data,
        status: 'offline',
        lastSeen: now
      });
      
      io.emit('presenceUpdate', {
        userId,
        status: 'offline',
        lastSeen: now,
        username: data.username
      });
      
      console.log(`[Presence] User ${userId} auto-offline (inactive)`);
    }
  }
}, 60 * 1000); // 1분마다 체크

async function getOrCreateRouter(roomId) {
  let room = rooms.get(roomId);
  if (room) return room.router;

  const { mediaCodecs } = config.mediasoup.router;
  const router = await worker.createRouter({ mediaCodecs });
  // router.id = roomId; // DON'T DO THIS: Mediasoup router ID should not be overwritten
  return router;
}

function getRoomBySocket(socket) {
  for (const [roomId, room] of rooms) {
    if (room.peers.has(socket.id)) return room;
  }
  return null;
}


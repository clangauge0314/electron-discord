const { getRoomBySocket } = require('../../utils/roomHelper');

async function handleConnectTransport(socket, { transportId, dtlsParameters }, rooms, callback) {
  try {
    const room = getRoomBySocket(socket, rooms);
    if (!room) {
      return callback({ error: 'Room not found' });
    }

    const peer = room.peers.get(socket.id);
    if (!peer) {
      return callback({ error: 'Peer not found' });
    }

    const transport = peer.transports.get(transportId);
    if (!transport) {
      return callback({ error: 'Transport not found' });
    }

    await transport.connect({ dtlsParameters });
    callback({});
  } catch (err) {
    console.error('[WebRTC] Connect transport error:', err);
    callback({ error: err.message });
  }
}

async function handleProduce(socket, { transportId, kind, rtpParameters, appData }, rooms, callback) {
  try {
    const room = getRoomBySocket(socket, rooms);
    if (!room) {
      return callback({ error: 'Room not found' });
    }

    const peer = room.peers.get(socket.id);
    if (!peer) {
      return callback({ error: 'Peer not found' });
    }

    const transport = peer.transports.get(transportId);
    if (!transport) {
      return callback({ error: 'Transport not found' });
    }

    const producer = await transport.produce({ kind, rtpParameters, appData });
    peer.producers.set(producer.id, producer);

    if (kind === 'audio') {
      room.audioLevelObserver.addProducer({ producerId: producer.id });
    }

    console.log(`[WebRTC] Producer created: ${producer.id} (${kind}) by ${peer.userId}`);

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
    console.error('[WebRTC] Produce error:', err);
    callback({ error: err.message });
  }
}

async function handleConsume(socket, { transportId, producerId, rtpCapabilities }, rooms, callback) {
  try {
    const room = getRoomBySocket(socket, rooms);
    if (!room) {
      return callback({ error: 'Room not found' });
    }

    const peer = room.peers.get(socket.id);
    if (!peer) {
      return callback({ error: 'Peer not found' });
    }

    const transport = peer.transports.get(transportId);
    if (!transport) {
      return callback({ error: 'Transport not found' });
    }

    if (!room.router.canConsume({ producerId, rtpCapabilities })) {
      return callback({ error: 'Cannot consume' });
    }

    const consumer = await transport.consume({
      producerId,
      rtpCapabilities,
      paused: true,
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
    console.error('[WebRTC] Consume error:', err);
    callback({ error: err.message });
  }
}

async function handleResume(socket, { consumerId }, rooms, callback) {
  try {
    const room = getRoomBySocket(socket, rooms);
    if (!room) {
      return callback({ error: 'Room not found' });
    }

    const peer = room.peers.get(socket.id);
    if (!peer) {
      return callback({ error: 'Peer not found' });
    }

    const consumer = peer.consumers.get(consumerId);
    if (!consumer) {
      return callback({ error: 'Consumer not found' });
    }

    await consumer.resume();
    callback({});
  } catch (err) {
    console.error('[WebRTC] Resume error:', err);
    callback({ error: err.message });
  }
}

async function handleCloseProducer(socket, { producerId }, rooms, callback) {
  try {
    const room = getRoomBySocket(socket, rooms);
    if (!room) {
      return callback({ error: 'Room not found' });
    }

    const peer = room.peers.get(socket.id);
    if (!peer) {
      return callback({ error: 'Peer not found' });
    }

    const producer = peer.producers.get(producerId);
    if (!producer) {
      return callback({ error: 'Producer not found' });
    }

    producer.close();
    peer.producers.delete(producerId);
    
    console.log(`[WebRTC] Producer closed: ${producerId} by ${peer.userId}`);
    
    // Mediasoup에서 producer.close()는 자동으로 consumers에게 producerclose 이벤트를 발생시킴
    // 하지만 명시적으로 알리는 것이 안전할 수 있음 (이미 consumer.on('producerclose') 핸들러가 있음)

    callback({});
  } catch (err) {
    console.error('[WebRTC] Close producer error:', err);
    callback({ error: err.message });
  }
}

module.exports = {
  handleConnectTransport,
  handleProduce,
  handleConsume,
  handleResume,
  handleCloseProducer,
};

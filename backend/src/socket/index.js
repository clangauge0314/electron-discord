const socketIO = require('socket.io');
const { handleUpdatePresence, handleGetPresence, handleGetAllPresence, handleDisconnectPresence } = require('./handlers/presence');
const { handleJoinRoom, handleCreateWebRtcTransport, cleanupRoom } = require('./handlers/room');
const { handleConnectTransport, handleProduce, handleConsume, handleResume, handleCloseProducer } = require('./handlers/webrtc');

function createSocketConnection(io, rooms, userPresence, socketToUser) {
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('updatePresence', (data) => {
      handleUpdatePresence(socket, data, userPresence, socketToUser, io);
    });

    socket.on('getPresence', (data, callback) => {
      handleGetPresence(socket, data, userPresence, callback);
    });

    socket.on('getAllPresence', (callback) => {
      handleGetAllPresence(socket, userPresence, callback);
    });

    socket.on('joinRoom', async (data, callback) => {
      await handleJoinRoom(socket, data, rooms, callback);
    });

    socket.on('createWebRtcTransport', async (data, callback) => {
      await handleCreateWebRtcTransport(socket, data, rooms, callback);
    });

    socket.on('connectTransport', async (data, callback) => {
      await handleConnectTransport(socket, data, rooms, callback);
    });

    socket.on('produce', async (data, callback) => {
      await handleProduce(socket, data, rooms, callback);
    });

    socket.on('consume', async (data, callback) => {
      await handleConsume(socket, data, rooms, callback);
    });

    socket.on('resume', async (data, callback) => {
      await handleResume(socket, data, rooms, callback);
    });

    socket.on('closeProducer', async (data, callback) => {
      await handleCloseProducer(socket, data, rooms, callback);
    });

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);

      handleDisconnectPresence(socket, userPresence, socketToUser, io);

      cleanupRoom(socket, rooms);
    });
  });
}

module.exports = {
  createSocketConnection,
};

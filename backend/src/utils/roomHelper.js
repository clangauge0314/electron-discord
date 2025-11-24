function getRoomBySocket(socket, rooms) {
  for (const [roomId, room] of rooms) {
    if (room.peers.has(socket.id)) {
      return room;
    }
  }
  return null;
}

function getRoomById(roomId, rooms) {
  return rooms.get(roomId) || null;
}

function getPeerBySocket(socket, rooms) {
  const room = getRoomBySocket(socket, rooms);
  if (!room) return null;
  return room.peers.get(socket.id) || null;
}

module.exports = {
  getRoomBySocket,
  getRoomById,
  getPeerBySocket,
};

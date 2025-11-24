function handleUpdatePresence(socket, { userId, status, username }, userPresence, socketToUser, io) {
  console.log(`[Presence] User ${userId} status: ${status}`);
  
  userPresence.set(userId, {
    status,
    socketId: socket.id,
    lastSeen: new Date(),
    username: username || 'Unknown'
  });
  
  socketToUser.set(socket.id, userId);
  
  io.emit('presenceUpdate', {
    userId,
    status,
    lastSeen: new Date(),
    username: username || 'Unknown'
  });
}

function handleGetPresence(socket, { userIds }, userPresence, callback) {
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
}

function handleGetAllPresence(socket, userPresence, callback) {
  const allPresence = Array.from(userPresence.entries()).map(([userId, data]) => ({
    userId,
    ...data
  }));
  callback(allPresence);
}

function cleanupInactivePresence(userPresence, io, intervalMinutes = 10) {
  setInterval(() => {
    const now = new Date();
    for (const [userId, data] of userPresence.entries()) {
      const timeDiff = now.getTime() - data.lastSeen.getTime();
      if (timeDiff > intervalMinutes * 60 * 1000 && data.status !== 'offline') {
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
  }, 60 * 1000);
}

function handleDisconnectPresence(socket, userPresence, socketToUser, io) {
  const userId = socketToUser.get(socket.id);
  if (userId) {
    const userData = userPresence.get(userId);
    if (userData) {
      userPresence.set(userId, {
        ...userData,
        status: 'offline',
        lastSeen: new Date()
      });
      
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
}

module.exports = {
  handleUpdatePresence,
  handleGetPresence,
  handleGetAllPresence,
  cleanupInactivePresence,
  handleDisconnectPresence,
};

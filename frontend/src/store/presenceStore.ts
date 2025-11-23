import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';

const SERVER_URL = import.meta.env.VITE_MEDIASOUP_SERVER_URL || 'http://localhost:3001';

export type UserStatus = 'online' | 'idle' | 'dnd' | 'offline';

interface UserPresenceData {
  status: UserStatus;
  lastSeen: Date;
  username: string;
}

interface PresenceState {
  socket: Socket | null;
  userStatuses: Map<string, UserPresenceData>;
  currentUserId: string | null;
  currentStatus: UserStatus;
  isConnected: boolean;
}

interface PresenceActions {
  connect: (userId: string, username: string) => void;
  updateStatus: (status: UserStatus) => void;
  getPresence: (userIds: string[]) => Promise<UserPresenceData[]>;
  getAllPresence: () => Promise<UserPresenceData[]>;
  disconnect: () => void;
}

export const usePresenceStore = create<PresenceState & PresenceActions>((set, get) => ({
  socket: null,
  userStatuses: new Map(),
  currentUserId: null,
  currentStatus: 'offline',
  isConnected: false,

  connect: (userId: string, username: string) => {
    const existingSocket = get().socket;
    if (existingSocket?.connected) {
      console.log('[Presence] Already connected');
      return;
    }

    console.log('[Presence] Connecting to server:', SERVER_URL);
    const socket = io(SERVER_URL);

    socket.on('connect', () => {
      console.log('[Presence] Socket connected');
      set({ isConnected: true, currentUserId: userId });
      
      // 연결 시 온라인 상태로 업데이트
      socket.emit('updatePresence', { userId, status: 'online', username });
      set({ currentStatus: 'online' });
    });

    socket.on('disconnect', () => {
      console.log('[Presence] Socket disconnected');
      set({ isConnected: false });
    });

    socket.on('presenceUpdate', ({ userId: updatedUserId, status, lastSeen, username }: any) => {
      const userStatuses = new Map(get().userStatuses);
      userStatuses.set(updatedUserId, {
        status,
        lastSeen: new Date(lastSeen),
        username
      });
      set({ userStatuses });
      
      console.log(`[Presence] ${username} (${updatedUserId}) is now ${status}`);
    });

    set({ socket, currentUserId: userId });
  },

  updateStatus: (status: UserStatus) => {
    const { socket, currentUserId } = get();
    if (!socket || !currentUserId) {
      console.warn('[Presence] Cannot update status: not connected');
      return;
    }

    console.log(`[Presence] Updating status to: ${status}`);
    socket.emit('updatePresence', { 
      userId: currentUserId, 
      status,
      username: get().userStatuses.get(currentUserId)?.username || 'Unknown'
    });
    set({ currentStatus: status });
  },

  getPresence: async (userIds: string[]): Promise<UserPresenceData[]> => {
    const { socket } = get();
    if (!socket) {
      console.warn('[Presence] Cannot get presence: not connected');
      return [];
    }

    return new Promise((resolve) => {
      socket.emit('getPresence', { userIds }, (presenceData: any[]) => {
        presenceData.forEach(({ userId, status, lastSeen, username }) => {
          const userStatuses = new Map(get().userStatuses);
          userStatuses.set(userId, {
            status,
            lastSeen: lastSeen ? new Date(lastSeen) : new Date(),
            username
          });
          set({ userStatuses });
        });
        resolve(presenceData);
      });
    });
  },

  getAllPresence: async (): Promise<UserPresenceData[]> => {
    const { socket } = get();
    if (!socket) {
      console.warn('[Presence] Cannot get all presence: not connected');
      return [];
    }

    return new Promise((resolve) => {
      socket.emit('getAllPresence', (presenceData: any[]) => {
        const userStatuses = new Map<string, UserPresenceData>();
        presenceData.forEach(({ userId, status, lastSeen, username }) => {
          userStatuses.set(userId, {
            status,
            lastSeen: lastSeen ? new Date(lastSeen) : new Date(),
            username
          });
        });
        set({ userStatuses });
        resolve(presenceData);
      });
    });
  },

  disconnect: () => {
    const { socket, currentUserId } = get();
    if (socket) {
      if (currentUserId) {
        socket.emit('updatePresence', { 
          userId: currentUserId, 
          status: 'offline',
          username: get().userStatuses.get(currentUserId)?.username || 'Unknown'
        });
      }
      socket.disconnect();
      set({ socket: null, isConnected: false, currentStatus: 'offline' });
      console.log('[Presence] Disconnected');
    }
  }
}));

// 유틸리티 함수: 상태에 따른 색상 반환
export function getStatusColor(status: UserStatus): string {
  switch (status) {
    case 'online':
      return 'bg-green-500';
    case 'idle':
      return 'bg-yellow-500';
    case 'dnd':
      return 'bg-red-500';
    case 'offline':
    default:
      return 'bg-gray-500';
  }
}

// 유틸리티 함수: 상태 텍스트 반환
export function getStatusText(status: UserStatus): string {
  switch (status) {
    case 'online':
      return '온라인';
    case 'idle':
      return '자리 비움';
    case 'dnd':
      return '다른 용무 중';
    case 'offline':
    default:
      return '오프라인';
  }
}


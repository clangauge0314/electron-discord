import { motion } from 'framer-motion';
import { useThemeStore } from '../../store/themeStore';
import { useChannelStore } from '../../store/channelStore';
import { usePresenceStore } from '../../store/presenceStore';
import { useAuth } from '../../hooks/useAuth';

const ChannelConnections = () => {
  const { isDark } = useThemeStore();
  const { voiceChannelConnections, selectedVoiceChannelId } = useChannelStore();
  const { userStatuses } = usePresenceStore();
  const { user } = useAuth();

  if (!selectedVoiceChannelId) {
    return null;
  }

  const textColor = isDark ? 'text-[#96989D]' : 'text-[#72767D]';
  const hoverBgColor = isDark ? 'hover:bg-[#3C3F44]' : 'hover:bg-[#E3E5E8]';

  // voiceChannelConnections에 있는 사용자만 표시 (테이블에 실제로 접속한 사용자만)
  const displayConnections = [...voiceChannelConnections];

  if (displayConnections.length === 0) {
    return null;
  }

  // 현재 사용자를 맨 위에 표시
  const sortedConnections = displayConnections.sort((a, b) => {
    if (a.user_id === user?.id) return -1;
    if (b.user_id === user?.id) return 1;
    return a.connected_at.localeCompare(b.connected_at);
  });

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'online':
        return '#23A55A';
      case 'idle':
        return '#F0B232';
      case 'dnd':
        return '#F23F43';
      case 'offline':
      default:
        return '#80848E';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className={`ml-4 mt-1 mb-2 pt-1`}
    >
      <div className="space-y-0.5">
        {sortedConnections.map((connection, index) => {
          const displayName =
            connection.user?.display_name ||
            connection.user?.username ||
            '알 수 없음';
          const isCurrentUser = connection.user_id === user?.id;
          
          // Socket.io presenceStore에서 실시간 상태 가져오기
          const realtimeStatus = userStatuses.get(connection.user_id)?.status || 'offline';
          const statusColor = getStatusColor(realtimeStatus);

          return (
            <motion.div
              key={connection.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className={`flex items-center px-2 py-1 rounded text-sm ${textColor} ${hoverBgColor} transition-colors duration-200 ${
                isCurrentUser ? 'font-medium' : ''
              }`}
            >
              <motion.div
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                className="w-2 h-2 rounded-full mr-2 shrink-0"
                style={{ backgroundColor: statusColor }}
              />
              <span className="truncate flex items-center gap-1">
                <span>{isCurrentUser ? `${displayName} (나)` : displayName}</span>
                <span className="text-xs opacity-70">
                  {realtimeStatus === 'online' ? '🟢' : 
                   realtimeStatus === 'idle' ? '🟡' : 
                   realtimeStatus === 'dnd' ? '🔴' : '⚫'}
                </span>
              </span>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
};

export default ChannelConnections;

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, MessageCircle, UserPlus } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useServerStore } from '../../store/serverStore';
import { useChannelStore } from '../../store/channelStore';
import { useUIStore } from '../../store/uiStore';
import { useAuth } from '../../hooks/useAuth';
import ServerIcon from './ServerIcon';
import AddServerModal from './AddServerModal';
import JoinServerModal from './JoinServerModal';

const ServerList = () => {
  const { isDark } = useThemeStore();
  const { isAuthenticated } = useAuth();
  const { servers, isLoading, fetchServers } = useServerStore();
  const { selectedServerId, setSelectedServer } = useChannelStore();
  const { isDirectMessageOpen, setIsDirectMessageOpen } = useUIStore();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      fetchServers();
    }
  }, [isAuthenticated, fetchServers]);

  const dividerColor = isDark ? 'bg-[#3C3F44]' : 'bg-[#E3E5E8]';
  const addButtonBorderColor = isDark ? 'border-[#3C3F44]' : 'border-[#E3E5E8]';
  const addButtonTextColor = isDark ? 'text-[#3C3F44]' : 'text-[#72767D]';
  const addButtonHoverBg = isDark ? '#3C3F44' : '#E3E5E8';
  const addButtonHoverText = isDark ? '#FFFFFF' : '#2E3338';

  return (
    <div className="flex flex-col gap-2">
      <motion.button
        onClick={() => {
          setIsDirectMessageOpen(true);
          setSelectedServer(null);
        }}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ scale: 1.05, borderRadius: '16px' }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 400, damping: 17 }}
        className={`w-12 h-12 rounded-full flex items-center justify-center text-white cursor-pointer transition-colors ${
          isDirectMessageOpen ? 'bg-[#5865F2]' : 'bg-[#5865F2] hover:bg-[#4752C4]'
        }`}
        title="다이렉트 메시지"
      >
        <MessageCircle size={24} />
      </motion.button>

      <div className={`w-8 h-0.5 ${dividerColor} mx-auto my-1 transition-colors duration-300`} />

      {isLoading ? (
        <div className="flex items-center justify-center w-12 h-12">
          <div className={`w-6 h-6 border-2 ${isDark ? 'border-[#3C3F44]' : 'border-[#E3E5E8]'} border-t-[#5865F2] rounded-full animate-spin`} />
        </div>
      ) : (
        servers.filter(server => server && server.id).map((server, index) => (
          <motion.div
            key={server.id}
            initial={{ opacity: 0, scale: 0.8, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{
              duration: 0.3,
              delay: index * 0.1,
              type: 'spring',
              stiffness: 200,
              damping: 15,
            }}
          >
            <ServerIcon 
              serverId={server.id} 
              name={server.name} 
              icon={server.icon_url || undefined}
              isSelected={selectedServerId === server.id}
            />
          </motion.div>
        ))
      )}

      <motion.button
        onClick={() => setIsAddModalOpen(true)}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ scale: 1.05, backgroundColor: addButtonHoverBg, color: addButtonHoverText }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 200, damping: 15 }}
        className={`w-12 h-12 rounded-full bg-transparent border-2 border-dashed ${addButtonBorderColor} ${addButtonTextColor} flex items-center justify-center cursor-pointer transition-colors duration-300`}
        title="서버 추가"
      >
        <Plus size={22} />
      </motion.button>

      <motion.button
        onClick={() => setIsJoinModalOpen(true)}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ scale: 1.05, backgroundColor: addButtonHoverBg, color: addButtonHoverText }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 200, damping: 15 }}
        className={`w-12 h-12 rounded-full bg-transparent border-2 border-dashed ${addButtonBorderColor} ${addButtonTextColor} flex items-center justify-center cursor-pointer transition-colors duration-300`}
        title="서버 참여"
      >
        <UserPlus size={22} />
      </motion.button>

      <AddServerModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />
      <JoinServerModal isOpen={isJoinModalOpen} onClose={() => setIsJoinModalOpen(false)} />
    </div>
  );
};

export default ServerList;

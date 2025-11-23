import { motion } from 'framer-motion';
import { Mic, MicOff, Headphones, VolumeX, Settings } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useUIStore } from '../../store/uiStore';
import { useWebRTCStore } from '../../store/webrtcStore';
import { usePresenceStore, type UserStatus } from '../../store/presenceStore';
import { useAuth } from '../../hooks/useAuth';

const statusColorMap: Record<UserStatus, string> = {
  online: 'bg-[#23A55A]',
  idle: 'bg-[#F0B232]',
  dnd: 'bg-[#F23F43]',
  offline: 'bg-[#80848E]',
};

const statusLabelMap: Record<UserStatus, string> = {
  online: '온라인',
  idle: '자리 비움',
  dnd: '방해 금지',
  offline: '오프라인',
};

const UserFooter = () => {
  const { isDark } = useThemeStore();
  const { user, profile } = useAuth();
  const { setIsSettingsOpen } = useUIStore();
  const { isMicMuted, toggleMic, isDeafened, toggleDeaf } = useWebRTCStore();
  const { currentStatus, userStatuses } = usePresenceStore();

  const displayName =
    profile?.display_name?.trim() ||
    profile?.username ||
    user?.user_metadata?.username ||
    user?.email?.split('@')[0] ||
    'User';

  const avatar = profile?.avatar_url || user?.user_metadata?.avatar_url;
  const discriminator = profile?.discriminator || '0000';
  
  // Socket.io presenceStore에서 현재 사용자의 상태 가져오기
  const status = user?.id ? (userStatuses.get(user.id)?.status || currentStatus) : 'offline';

  const hoverBgColor = isDark ? '#3C3F44' : '#E3E5E8';
  const usernameColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const tagColor = isDark ? 'text-[#B9BBBE]' : 'text-[#72767D]';
  const iconColor = isDark ? 'text-[#B9BBBE] hover:text-white' : 'text-[#72767D] hover:text-[#2E3338]';
  const iconHoverBg = isDark ? '#3C3F44' : '#E3E5E8';
  const mutedColor = '#ED4245';
  const deafenedColor = '#ED4245';

  const handleMicToggle = () => {
    toggleMic();
  };

  const handleDeafenToggle = () => {
    toggleDeaf();
  };

  const handleSettings = () => {
    setIsSettingsOpen(true);
  };

  return (
    <div className="flex items-center gap-1 p-1 w-full h-full">
      <motion.div
        whileHover={{ backgroundColor: hoverBgColor, scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        transition={{ duration: 0.15 }}
        className="flex items-center gap-2 p-1 rounded cursor-pointer flex-1 min-w-0 transition-colors duration-300"
      >
        <motion.div
          className="relative"
          whileHover={{ scale: 1.1, rotate: 5 }}
          transition={{ type: 'spring', stiffness: 400, damping: 17 }}
        >
          <div className="w-8 h-8 rounded-full bg-[#5865F2] flex items-center justify-center text-white text-sm font-bold shrink-0">
            {avatar ? (
              <img
                src={avatar}
                alt={displayName}
                className="w-full h-full rounded-full"
              />
            ) : (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 300 }}
              >
                {displayName[0]?.toUpperCase() || 'U'}
              </motion.span>
            )}
          </div>
          <span
            className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 ${
              isDark ? 'border-[#2B2D31]' : 'border-white'
            } ${statusColorMap[status]}`}
          />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="flex-1 min-w-0"
        >
          <div className={`text-sm font-semibold ${usernameColor} overflow-hidden text-ellipsis whitespace-nowrap transition-colors duration-300`}>
            {displayName}
          </div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className={`flex items-center gap-2 text-xs ${tagColor} transition-colors duration-300`}
          >
            <span>#{discriminator}</span>
          </motion.div>
        </motion.div>
      </motion.div>

      <motion.button
        onClick={handleMicToggle}
        whileHover={{ backgroundColor: iconHoverBg, scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        transition={{ duration: 0.15 }}
        className={`w-8 h-8 rounded flex items-center justify-center transition-colors duration-300 ${iconColor}`}
        title={isMicMuted ? '마이크 켜기' : '마이크 끄기'}
      >
        {isMicMuted ? (
          <MicOff size={18} className={mutedColor} />
        ) : (
          <Mic size={18} />
        )}
      </motion.button>

      <motion.button
        onClick={handleDeafenToggle}
        whileHover={{ backgroundColor: iconHoverBg, scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        transition={{ duration: 0.15 }}
        className={`w-8 h-8 rounded flex items-center justify-center transition-colors duration-300 ${iconColor}`}
        title={isDeafened ? '음소거 해제' : '음소거'}
      >
        {isDeafened ? (
          <VolumeX size={18} className={deafenedColor} />
        ) : (
          <Headphones size={18} />
        )}
      </motion.button>

      <motion.button
        onClick={handleSettings}
        whileHover={{ backgroundColor: iconHoverBg, scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        transition={{ duration: 0.15 }}
        className={`w-8 h-8 rounded flex items-center justify-center transition-colors duration-300 ${iconColor}`}
        title="설정"
      >
        <Settings size={18} />
      </motion.button>
    </div>
  );
};

export default UserFooter;

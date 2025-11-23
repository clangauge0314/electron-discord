import { motion } from 'framer-motion';
import { useThemeStore } from '../../store/themeStore';
import { useUIStore } from '../../store/uiStore';

interface Member {
  id: string;
  name: string;
  status?: 'online' | 'offline' | 'idle' | 'dnd' | 'invisible';
}

interface MemberItemProps {
  member: Member;
  isCurrentUser?: boolean;
}

const MemberItem = ({ member, isCurrentUser = false }: MemberItemProps) => {
  const { isDark } = useThemeStore();
  const { setSelectedProfileUserId } = useUIStore();
  
  const statusColor = {
    online: '#23A55A',
    idle: '#F0B232',
    dnd: '#F23F43',
    invisible: '#80848E',
    offline: '#80848E',
  }[member.status || 'offline'];

  const hoverBgColor = isDark ? '#3C3F44' : '#E3E5E8';
  const hoverTextColor = isDark ? '#DCDDDE' : '#2E3338';
  const textColor = isDark ? 'text-[#96989D]' : 'text-[#72767D]';

  const handleClick = () => {
    setSelectedProfileUserId(member.id);
  };

  return (
    <motion.div
      whileHover={{ x: 4, backgroundColor: hoverBgColor, color: hoverTextColor }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.15 }}
      onClick={handleClick}
      className={`flex items-center py-1.5 px-2 rounded cursor-pointer ${textColor} text-base transition-colors duration-300 ${
        isCurrentUser ? 'opacity-100' : ''
      }`}
    >
      <motion.div
        animate={{ scale: [1, 1.2, 1] }}
        transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
        className="w-2 h-2 rounded-full mr-2 shrink-0"
        style={{ backgroundColor: statusColor }}
      />
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
      >
        {member.name}
        {isCurrentUser && (
          <span className={`ml-1 text-xs ${isDark ? 'text-[#80848E]' : 'text-[#96989D]'}`}>
            (나)
          </span>
        )}
      </motion.span>
    </motion.div>
  );
};

export default MemberItem;

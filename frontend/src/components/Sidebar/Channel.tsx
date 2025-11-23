import { motion } from 'framer-motion';
import { Hash, Headphones } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';

interface ChannelProps {
  name: string;
  type?: 'text' | 'voice';
  onClick?: () => void;
  isActive?: boolean;
}

const Channel = ({ name, type = 'text', onClick, isActive = false }: ChannelProps) => {
  const { isDark } = useThemeStore();

  const hoverBgColor = isDark ? '#3C3F44' : '#E3E5E8';
  const activeBgColor = isDark ? '#404249' : '#D4D7DC';
  const activeTextColor = isDark ? '#FFFFFF' : '#2E3338';
  const inactiveTextColor = isDark ? '#96989D' : '#72767D';
  const hoverTextColor = isDark ? '#FFFFFF' : '#2E3338';

  return (
    <motion.div
      onClick={onClick}
      whileHover={{ 
        x: 4, 
        backgroundColor: hoverBgColor,
        color: hoverTextColor,
      }}
      whileTap={{ scale: 0.98 }}
      animate={{
        backgroundColor: isActive ? activeBgColor : 'transparent',
        color: isActive ? activeTextColor : inactiveTextColor,
      }}
      transition={{ 
        duration: 0.15,
        backgroundColor: { duration: 0.15 },
        color: { duration: 0.15 },
      }}
      className="flex items-center py-1.5 px-2 rounded cursor-pointer text-base mb-0.5"
    >
      <motion.div
        animate={{ scale: isActive ? 1.1 : 1 }}
        transition={{ duration: 0.15 }}
        className="mr-1.5"
      >
        {type === 'text' ? (
          <Hash size={18} />
        ) : (
          <Headphones size={18} />
        )}
      </motion.div>
      <span>{name}</span>
    </motion.div>
  );
};

export default Channel;

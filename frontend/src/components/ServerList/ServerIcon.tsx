import { motion } from 'framer-motion';
import { Server } from 'lucide-react';
import { useChannelStore } from '../../store/channelStore';
import { useUIStore } from '../../store/uiStore';

interface ServerIconProps {
  serverId: string;
  name?: string;
  icon?: string;
  isSelected?: boolean;
}

const ServerIcon = ({ serverId, name, icon, isSelected = false }: ServerIconProps) => {
  const { setSelectedServer } = useChannelStore();
  const { setIsDirectMessageOpen } = useUIStore();

  const handleClick = async () => {
    try {
      // DM 모드 끄기
      setIsDirectMessageOpen(false);
      
      await setSelectedServer(serverId);
    } catch (error) {
      console.error('Failed to select server:', error);
    }
  };

  return (
    <motion.div
      onClick={handleClick}
      whileHover={{ scale: 1.05, borderRadius: '16px' }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 400, damping: 17 }}
      className={`w-12 h-12 rounded-full flex items-center justify-center text-white cursor-pointer transition-all duration-300 ${
        isSelected 
          ? 'bg-[#5865F2] rounded-2xl' 
          : 'bg-[#5865F2] hover:bg-[#4752C4]'
      }`}
      title={name}
    >
      {icon ? (
        <img
          src={icon}
          alt={name}
          className="w-full h-full rounded-inherit object-cover"
        />
      ) : (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.1, type: 'spring' }}
        >
          <Server size={24} />
        </motion.div>
      )}
    </motion.div>
  );
};

export default ServerIcon;

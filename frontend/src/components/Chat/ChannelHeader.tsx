import { motion } from 'framer-motion';
import { Hash, Headphones } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useChannelStore } from '../../store/channelStore';

const ChannelHeader = () => {
  const { isDark } = useThemeStore();
  const { selectedTextChannelId, channels } = useChannelStore();

  const selectedChannel = channels.find(ch => ch.id === selectedTextChannelId);

  if (!selectedChannel) {
    return (
      <motion.div
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-2"
      >
        <motion.h2
          className={`text-sm font-semibold m-0 transition-colors duration-300 ${
            isDark ? 'text-[#96989D]' : 'text-[#72767D]'
          }`}
        >
          채널을 선택해주세요
        </motion.h2>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
      className="flex items-center gap-2"
    >
      <motion.div
        animate={{ rotate: [0, 10, -10, 0] }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className={`transition-colors duration-300 ${isDark ? 'text-[#96989D]' : 'text-[#72767D]'}`}
      >
        {selectedChannel.type === 'text' ? (
          <Hash size={20} />
        ) : (
          <Headphones size={20} />
        )}
      </motion.div>
      <motion.h2
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className={`text-sm font-semibold m-0 transition-colors duration-300 ${
          isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]'
        }`}
      >
        {selectedChannel.name}
      </motion.h2>
    </motion.div>
  );
};

export default ChannelHeader;

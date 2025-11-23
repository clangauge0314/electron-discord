import { motion } from 'framer-motion';
import { useThemeStore } from '../../store/themeStore';
import MessageList from './MessageList';
import MessageInput from './MessageInput';

const MessageArea = () => {
  const { isDark } = useThemeStore();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, delay: 0.1 }}
      className="flex flex-col h-full overflow-hidden"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
        className="flex-1 overflow-y-auto px-4 pt-4 custom-scrollbar"
        id="message-scroll-container"
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: isDark ? '#2F3136 #202225' : '#E3E5E8 #F0F1F2',
        }}
      >
        <style>{`
          .custom-scrollbar::-webkit-scrollbar {
            width: 8px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
            background: ${isDark ? '#202225' : '#F0F1F2'};
            border-radius: 4px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
            background: ${isDark ? '#2F3136' : '#E3E5E8'};
            border-radius: 4px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: ${isDark ? '#3F4147' : '#D1D3D6'};
          }
        `}</style>
        <MessageList />
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.3 }}
        className="flex-none px-4 pb-6 pt-2"
      >
        <MessageInput />
      </motion.div>
    </motion.div>
  );
};

export default MessageArea;

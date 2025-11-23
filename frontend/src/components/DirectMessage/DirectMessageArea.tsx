import { motion } from 'framer-motion';
import { useThemeStore } from '../../store/themeStore';
import { useDirectMessageStore } from '../../store/directMessageStore';
import { useUIStore } from '../../store/uiStore';
import DirectMessageList from './DirectMessageList';
import DirectMessageChat from './DirectMessageChat';
import UserFooter from '../Footer/UserFooter';
import ResizeHandle from '../Sidebar/ResizeHandle';

const DirectMessageArea = () => {
  const { isDark } = useThemeStore();
  const { selectedConversationId } = useDirectMessageStore();
  const { dmListWidth, setDmListWidth } = useUIStore();

  return (
    <div className={`flex h-full ${isDark ? 'bg-[#313338]' : 'bg-white'}`}>
      {/* 대화 목록 */}
      <motion.div
        style={{ width: dmListWidth }}
        className={`border-r flex flex-col ${isDark ? 'bg-[#2B2D31] border-[#3F4147]' : 'bg-[#F7F8FA] border-[#E3E5E8]'}`}
      >
        <div className="flex-1 overflow-hidden">
          <DirectMessageList />
        </div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className={`h-[52px] border-t px-2 flex items-center transition-colors duration-300 ${
            isDark
              ? 'bg-[#232428] border-[#3F4147]'
              : 'bg-[#EBEDEF] border-[#E3E5E8]'
          }`}
        >
          <UserFooter />
        </motion.div>
      </motion.div>

      <ResizeHandle
        onResize={setDmListWidth}
        minWidth={200}
        maxWidth={500}
        initialWidth={dmListWidth}
        side="right"
      />

      {/* 채팅 영역 */}
      <div className="flex-1 flex flex-col">
        {selectedConversationId ? (
          <DirectMessageChat />
        ) : (
          <DirectMessageChat />
        )}
      </div>
    </div>
  );
};

export default DirectMessageArea;


import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useThemeStore } from '../store/themeStore';
import { useUIStore } from '../store/uiStore';
import ServerList from '../components/ServerList/ServerList';
import ServerSidebar from '../components/Sidebar/ServerSidebar';
import ResizeHandle from '../components/Sidebar/ResizeHandle';
import ChannelHeader from '../components/Chat/ChannelHeader';
import MessageArea from '../components/Chat/MessageArea';
import VoiceChannel from '../components/Voice/VoiceChannel';
import MemberList from '../components/MemberList/MemberList';
import DirectMessageArea from '../components/DirectMessage/DirectMessageArea';
import { useChannelStore } from '../store/channelStore';
import { useMessageStore } from '../store/messageStore';
import UserFooter from '../components/Footer/UserFooter';
import SettingsDrawer from '../components/Settings/SettingsDrawer';

const Main = () => {
  const { isDark } = useThemeStore();
  const { sidebarWidth, setSidebarWidth, memberListWidth, setMemberListWidth, isDirectMessageOpen } = useUIStore();
  const { selectedTextChannelId, selectedVoiceChannelId, channels, selectedServerId } = useChannelStore();
  const { setSelectedChannel } = useMessageStore();

  // 텍스트 채널 선택 시 메시지 스토어 업데이트
  useEffect(() => {
    setSelectedChannel(selectedTextChannelId);
  }, [selectedTextChannelId, setSelectedChannel]);

  const selectedTextChannel = channels.find(ch => ch.id === selectedTextChannelId);
  const selectedVoiceChannel = channels.find(ch => ch.id === selectedVoiceChannelId);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        duration: 0.3,
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, x: -20 },
    visible: {
      opacity: 1,
      x: 0,
      transition: { duration: 0.3 },
    },
  };

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className={`flex flex-col w-full h-full overflow-hidden transition-colors duration-300 ${
        isDark ? 'bg-[#121214] text-[#E8E8E8]' : 'bg-white text-[#2E3338]'
      }`}
    >
      <div className="flex flex-1 overflow-hidden">
      <motion.div
        variants={itemVariants}
        className={`w-[72px] border-r flex flex-col items-center pt-3 transition-colors duration-300 ${
          isDark
            ? 'bg-[#1E1F22] border-[#3F4147]'
            : 'bg-[#F2F3F5] border-[#E3E5E8]'
        }`}
      >
        <ServerList />
      </motion.div>

      {!isDirectMessageOpen && (
        <motion.div
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          style={{ width: sidebarWidth }}
          className={`border-r flex flex-col h-full transition-colors duration-300 ${
            isDark
              ? 'bg-[#2B2D31] border-[#3F4147]'
              : 'bg-[#F7F8FA] border-[#E3E5E8]'
          }`}
        >
          <div className="flex-1 overflow-hidden">
            <ServerSidebar />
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
      )}

      {!isDirectMessageOpen && (
        <ResizeHandle
          onResize={setSidebarWidth}
          minWidth={200}
          maxWidth={500}
          initialWidth={sidebarWidth}
          side="right"
        />
      )}

      {isDirectMessageOpen ? (
        <motion.div
          variants={itemVariants}
          className="flex-1 flex flex-col h-full"
        >
          <DirectMessageArea />
        </motion.div>
      ) : (
        <motion.div
          variants={itemVariants}
          className={`flex-1 flex flex-col h-full transition-colors duration-300 ${
            isDark ? 'bg-[#313338]' : 'bg-white'
          }`}
        >
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className={`h-12 border-b px-4 flex items-center transition-colors duration-300 ${
              isDark
                ? 'bg-[#313338] border-[#3F4147]'
                : 'bg-white border-[#E3E5E8]'
            }`}
          >
            <ChannelHeader />
          </motion.div>

          <div className="flex-1 flex flex-col overflow-hidden">
            {selectedTextChannel ? <MessageArea /> : selectedVoiceChannel ? <VoiceChannel /> : (
              <div className={`flex items-center justify-center h-full ${isDark ? 'text-[#96989D]' : 'text-[#72767D]'}`}>
                <p>채널을 선택해주세요</p>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {!isDirectMessageOpen && (
        <>
          <ResizeHandle
            onResize={setMemberListWidth}
            minWidth={200}
            maxWidth={500}
            initialWidth={memberListWidth}
            side="left"
          />

          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            style={{ width: memberListWidth }}
            className={`border-l flex flex-col h-full transition-colors duration-300 ${
              isDark
                ? 'bg-[#2B2D31] border-[#3F4147]'
                : 'bg-[#F7F8FA] border-[#E3E5E8]'
            }`}
          >
            <div className="flex-1 overflow-y-auto p-4">
              <MemberList />
            </div>
          </motion.div>
        </>
      )}
      </div>
      <SettingsDrawer />
    </motion.div>
  );
};

export default Main;

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Settings, Plus, Hash, Headphones } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useChannelStore } from '../../store/channelStore';
import { useServerStore } from '../../store/serverStore';
import Channel from './Channel';
import AddChannelModal from './AddChannelModal';
import ServerSettingsModal from '../Settings/ServerSettingsModal';
import ChannelConnections from './ChannelConnections';

const ServerSidebar = () => {
  const { isDark } = useThemeStore();
  const { 
    selectedServerId, 
    channels, 
    selectedTextChannelId,
    selectedVoiceChannelId,
    setSelectedTextChannel,
    setSelectedVoiceChannel,
    isLoading 
  } = useChannelStore();
  const { servers } = useServerStore();
  const [isAddTextModalOpen, setIsAddTextModalOpen] = useState(false);
  const [isAddVoiceModalOpen, setIsAddVoiceModalOpen] = useState(false);
  const [isServerSettingsOpen, setIsServerSettingsOpen] = useState(false);

  const selectedServer = servers.find(s => s.id === selectedServerId);

  // 텍스트 채널과 음성 채널 분리
  const textChannels = channels.filter(ch => ch.type === 'text');
  const voiceChannels = channels.filter(ch => ch.type === 'voice');

  const handleAddTextChannel = () => {
    setIsAddTextModalOpen(true);
  };

  const handleAddVoiceChannel = () => {
    setIsAddVoiceModalOpen(true);
  };

  const handleChannelClick = (channelId: string) => {
    const channel = channels.find(ch => ch.id === channelId);
    if (channel) {
      if (channel.type === 'text') {
        setSelectedTextChannel(channelId);
      } else {
        setSelectedVoiceChannel(channelId);
      }
    }
  };

  const borderColor = isDark ? 'border-white/5' : 'border-[#E3E5E8]';
  const titleColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const settingsHoverBg = isDark ? 'hover:bg-[#3C3F44]' : 'hover:bg-[#E3E5E8]';

  // 서버가 선택되지 않았을 때만 안내 메시지 표시
  if (!selectedServerId) {
    return (
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col h-full p-3 items-center justify-center"
      >
        <p className={`text-sm ${isDark ? 'text-[#96989D]' : 'text-[#72767D]'}`}>
          서버를 선택해주세요
        </p>
      </motion.div>
    );
  }

  // selectedServer가 없어도 서버 ID가 있으면 서버 이름 대신 ID 표시
  const serverName = selectedServer?.name || selectedServerId;

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      className="flex flex-col h-full p-3"
    >
      <div className={`h-12 px-2 flex items-center justify-between border-b ${borderColor} mb-2 transition-colors duration-300`}>
        <h2 className={`text-base font-semibold m-0 ${titleColor} transition-colors duration-300 truncate flex-1`}>
          {serverName}
        </h2>
        <motion.button
          onClick={() => setIsServerSettingsOpen(true)}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className={`p-1.5 rounded transition-colors duration-300 ${settingsHoverBg} ${isDark ? 'text-[#96989D] hover:text-white' : 'text-[#72767D] hover:text-[#2E3338]'}`}
          title="서버 설정"
        >
          <Settings size={18} />
        </motion.button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className={`w-6 h-6 border-2 ${isDark ? 'border-[#3C3F44]' : 'border-[#E3E5E8]'} border-t-[#5865F2] rounded-full animate-spin`} />
          </div>
        ) : (
          <>
            {/* 텍스트 채널 - 항상 표시 */}
            <div className="mb-4">
              <div className="flex items-center justify-between py-1 px-2 mb-1">
                <div className={`flex items-center ${isDark ? 'text-[#96989D]' : 'text-[#72767D]'} text-xs font-semibold uppercase`}>
                  <Hash size={12} className="mr-1" />
                  채팅 채널
                </div>
                <motion.button
                  onClick={handleAddTextChannel}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  className={`${isDark ? 'text-[#96989D] hover:text-white' : 'text-[#72767D] hover:text-[#2E3338]'} transition-colors duration-300 p-1 rounded`}
                  title="채팅 채널 추가"
                >
                  <Plus size={14} />
                </motion.button>
              </div>
              {textChannels.length > 0 ? (
                textChannels.map(ch => (
                  <Channel
                    key={ch.id}
                    name={ch.name}
                    type="text"
                    onClick={() => handleChannelClick(ch.id)}
                    isActive={selectedTextChannelId === ch.id}
                  />
                ))
              ) : (
                <div className={`px-2 py-1 text-xs ${isDark ? 'text-[#72767D]' : 'text-[#96989D]'}`}>
                  채널이 없습니다. + 버튼을 눌러 채널을 추가하세요.
                </div>
              )}
            </div>

            {/* 음성 채널 - 항상 표시 */}
            <div className="mb-4">
              <div className="flex items-center justify-between py-1 px-2 mb-1">
                <div className={`flex items-center ${isDark ? 'text-[#96989D]' : 'text-[#72767D]'} text-xs font-semibold uppercase`}>
                  <Headphones size={12} className="mr-1" />
                  음성 채널
                </div>
                <motion.button
                  onClick={handleAddVoiceChannel}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  className={`${isDark ? 'text-[#96989D] hover:text-white' : 'text-[#72767D] hover:text-[#2E3338]'} transition-colors duration-300 p-1 rounded`}
                  title="음성 채널 추가"
                >
                  <Plus size={14} />
                </motion.button>
              </div>
              {voiceChannels.length > 0 ? (
                voiceChannels.map(ch => (
                  <div key={ch.id}>
                    <Channel
                      name={ch.name}
                      type="voice"
                      onClick={() => handleChannelClick(ch.id)}
                      isActive={selectedVoiceChannelId === ch.id}
                    />
                    {selectedVoiceChannelId === ch.id && <ChannelConnections />}
                  </div>
                ))
              ) : (
                <div className={`px-2 py-1 text-xs ${isDark ? 'text-[#72767D]' : 'text-[#96989D]'}`}>
                  음성 채널이 없습니다. + 버튼을 눌러 채널을 추가하세요.
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <AddChannelModal
        isOpen={isAddTextModalOpen}
        onClose={() => setIsAddTextModalOpen(false)}
        type="text"
      />
      <AddChannelModal
        isOpen={isAddVoiceModalOpen}
        onClose={() => setIsAddVoiceModalOpen(false)}
        type="voice"
      />
      <ServerSettingsModal
        isOpen={isServerSettingsOpen}
        onClose={() => setIsServerSettingsOpen(false)}
      />
    </motion.div>
  );
};

export default ServerSidebar;

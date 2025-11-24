import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff, Headphones, HeadphoneOff, Users, PhoneOff, Monitor, MonitorOff, Maximize, Settings } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useChannelStore } from '../../store/channelStore';
import { useMediasoupStore } from '../../store/mediasoupStore';
import { useAuth } from '../../hooks/useAuth';
import { toast } from 'sonner';

const VoiceChannel = () => {
  const { isDark } = useThemeStore();
  const { selectedVoiceChannelId, channels, voiceChannelConnections, disconnectFromVoiceChannel, setSelectedVoiceChannel } = useChannelStore();
  const { user } = useAuth();

  const {
    joinChannel,
    leaveChannel,
    toggleMic,
    toggleDeaf,
    startScreenShare,
    stopScreenShare,
    fetchScreenSources,
    fetchMicrophones,
    changeMicrophone,
    remoteAudioStreams,
    remoteScreenStreams,
    localScreenStream,
    isMicMuted,
    isDeafened,
    isConnected,
    isScreenSharing,
    currentMicDeviceId,
    availableMicrophones,
    speakingUsers,
  } = useMediasoupStore();

  const [screenSources, setScreenSources] = useState<any[]>([]);
  const [isViewingScreen, setIsViewingScreen] = useState(false);
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [showMicSelector, setShowMicSelector] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const connectingChannelRef = useRef<string | null>(null);
  const screenShareContainerRef = useRef<HTMLDivElement>(null);

  // 화면 공유 소스 선택 핸들러
  const handleScreenSelect = async (sourceId: string) => {
    await startScreenShare(sourceId);
    setScreenSources([]);
  };

  const handleScreenShareToggle = async () => {
    if (isScreenSharing) {
      stopScreenShare();
    } else {
      // Electron 환경이면 소스 목록 가져오기
      const sources = await fetchScreenSources();
      if (sources.length > 0) {
        setScreenSources(sources);
      } else {
        // 웹 환경은 바로 시작 (브라우저 UI)
        startScreenShare();
      }
    }
  };

  const handleCancelScreenShare = () => {
    setScreenSources([]);
  };

  const handleOpenMicSelector = async () => {
    await fetchMicrophones();
    setShowMicSelector(true);
  };

  const handleSelectMicrophone = async (deviceId: string) => {
    await changeMicrophone(deviceId);
    setShowMicSelector(false);
  };

  const handleLeaveChannel = async () => {
    if (!selectedVoiceChannelId) return;
    
    leaveChannel();
    await disconnectFromVoiceChannel(selectedVoiceChannelId);
    toast.success('채널에서 나갔습니다.');
    setSelectedVoiceChannel(null);
  };
  
  const handleFullScreen = () => {
      if (screenShareContainerRef.current) {
          if (document.fullscreenElement) {
              document.exitFullscreen();
          } else {
              screenShareContainerRef.current.requestFullscreen();
          }
      }
  };

  // 채널 입장/퇴장 관리
  useEffect(() => {
    if (selectedVoiceChannelId && user) {
      if (connectingChannelRef.current === selectedVoiceChannelId) return;
      
      connectingChannelRef.current = selectedVoiceChannelId;
      joinChannel(selectedVoiceChannelId, user.id);
    }

    return () => {
      connectingChannelRef.current = null;
      leaveChannel();
      setIsViewingScreen(false);
      setViewingUserId(null);
    };
  }, [selectedVoiceChannelId, user, joinChannel, leaveChannel]);

  // 로컬 화면 공유 미리보기
  useEffect(() => {
    if (localVideoRef.current && localScreenStream && isScreenSharing) {
       localVideoRef.current.srcObject = localScreenStream;
       localVideoRef.current.play().catch(() => {});
    }
  }, [localScreenStream, isScreenSharing]);

  // 원격 화면 공유 스트림 연결
  useEffect(() => {
    if (isViewingScreen && viewingUserId && remoteVideoRef.current) {
        const stream = remoteScreenStreams.get(viewingUserId);
        if (stream) {
            remoteVideoRef.current.srcObject = stream;
            remoteVideoRef.current.play().catch(() => {});
        } else {
            setIsViewingScreen(false);
            setViewingUserId(null);
        }
    }
  }, [isViewingScreen, viewingUserId, remoteScreenStreams]);

  // 상대방이 화면 공유를 중지하면 자동으로 화면 보기 닫기
  useEffect(() => {
    if (isViewingScreen && viewingUserId && !remoteScreenStreams.has(viewingUserId)) {
        setIsViewingScreen(false);
        setViewingUserId(null);
    }
  }, [isViewingScreen, viewingUserId, remoteScreenStreams]);


  const selectedChannel = channels.find(ch => ch.id === selectedVoiceChannelId);
  if (!selectedChannel || selectedChannel.type !== 'voice') {
    return null;
  }

  const bgColor = isDark ? 'bg-[#313338]' : 'bg-white';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const secondaryTextColor = isDark ? 'text-[#96989D]' : 'text-[#72767D]';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';

  // Audio Elements for Remote Streams
  // React 컴포넌트 리렌더링과 별개로 오디오 요소 관리
  // 여기서는 간단하게 모든 remoteAudioStreams를 순회하며 audio 태그 생성
  const remoteAudioElements = Array.from(remoteAudioStreams.entries()).map(([userId, stream]) => (
      <AudioElement key={userId} stream={stream} muted={isDeafened} />
  ));

  const showScreenShareView = isScreenSharing || (isViewingScreen && viewingUserId);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className={`flex flex-col h-full ${bgColor} relative`}
    >
      {/* Hidden Audio Elements */}
      <div className="hidden">
          {remoteAudioElements}
      </div>

      {/* 화면 선택 모달 */}
      {screenSources.length > 0 && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-8">
          <div className={`w-full max-w-3xl max-h-full flex flex-col rounded-lg shadow-2xl overflow-hidden ${isDark ? 'bg-[#313338]' : 'bg-white'}`}>
            <div className="p-6 border-b border-gray-700/50 flex justify-between items-center shrink-0">
              <h3 className={`text-xl font-bold ${textColor}`}>화면 공유 선택</h3>
              <button onClick={handleCancelScreenShare} className={`${secondaryTextColor} hover:text-white`}>✕</button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-2 md:grid-cols-3 gap-4">
              {screenSources.map((source) => (
                <button key={source.id} onClick={() => handleScreenSelect(source.id)} className={`flex flex-col gap-3 p-3 rounded-lg group ${isDark ? 'hover:bg-[#404249]' : 'hover:bg-gray-100'}`}>
                  <div className={`relative w-full aspect-video rounded overflow-hidden border-2 ${isDark ? 'bg-black border-[#2B2D31] group-hover:border-[#5865F2]' : 'bg-gray-100 border-gray-200 group-hover:border-[#5865F2]'}`}>
                    {source.thumbnail && <img src={source.thumbnail.toDataURL()} alt={source.name} className="w-full h-full object-contain" />}
                  </div>
                  <span className={`text-sm font-medium truncate w-full text-center ${textColor}`}>{source.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 마이크 선택 모달 */}
      {showMicSelector && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-8">
          <div className={`w-full max-w-md flex flex-col rounded-lg shadow-2xl overflow-hidden ${isDark ? 'bg-[#313338]' : 'bg-white'}`}>
            <div className={`p-6 border-b ${borderColor} flex justify-between items-center`}>
              <h3 className={`text-xl font-bold ${textColor}`}>마이크 선택</h3>
              <button onClick={() => setShowMicSelector(false)} className={`${secondaryTextColor} hover:text-white`}>✕</button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-2">
              {availableMicrophones.length === 0 ? (
                <p className={`text-center ${secondaryTextColor}`}>사용 가능한 마이크가 없습니다</p>
              ) : (
                availableMicrophones.map((device) => (
                  <button
                    key={device.deviceId}
                    onClick={() => handleSelectMicrophone(device.deviceId)}
                    className={`w-full p-4 rounded-lg text-left transition-colors ${
                      currentMicDeviceId === device.deviceId
                        ? isDark ? 'bg-[#5865F2] text-white' : 'bg-[#5865F2] text-white'
                        : isDark ? 'bg-[#2B2D31] hover:bg-[#404249]' : 'bg-[#F7F8FA] hover:bg-[#E3E5E8]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Mic size={20} />
                      <div className="flex-1">
                        <p className={`font-medium ${currentMicDeviceId === device.deviceId ? 'text-white' : textColor}`}>
                          {device.label || `마이크 ${device.deviceId.substring(0, 8)}`}
                        </p>
                        {currentMicDeviceId === device.deviceId && (
                          <p className="text-xs text-white/70">현재 사용 중</p>
                        )}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 메인 콘텐츠 */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {showScreenShareView ? (
           <div className="flex-1 p-4 grid grid-cols-1 gap-4 bg-black relative" ref={screenShareContainerRef}>
              {isViewingScreen && !isScreenSharing && (
                  <>
                    <div className="absolute top-4 left-4 right-4 z-10 flex justify-between items-start pointer-events-none">
                        <button
                            onClick={() => setIsViewingScreen(false)}
                            className="pointer-events-auto px-3 py-1.5 bg-black/50 text-white text-xs rounded hover:bg-black/70 transition-colors flex items-center gap-1"
                        >
                            ← 목록으로
                        </button>
                        <button
                            onClick={handleFullScreen}
                            className="pointer-events-auto p-2 bg-black/50 text-white rounded hover:bg-black/70 transition-colors"
                            title="전체 화면"
                        >
                            <Maximize size={20} />
                        </button>
                    </div>
                  </>
              )}

              {isScreenSharing && (
                  <div className="relative w-full h-full min-h-[200px] flex items-center justify-center bg-[#202225] rounded-lg overflow-hidden">
                      <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-contain" />
                      <div className="absolute bottom-2 left-2 bg-black/50 px-2 py-1 rounded text-white text-xs">나의 화면</div>
                  </div>
              )}

              {isViewingScreen && !isScreenSharing && (
                   <div className="relative w-full h-full min-h-[200px] flex items-center justify-center bg-[#202225] rounded-lg overflow-hidden">
                      <video ref={remoteVideoRef} autoPlay playsInline muted className="w-full h-full object-contain" />
                  </div>
              )}
           </div>
        ) : (
           <>
            <div className={`px-6 py-8 border-b ${borderColor}`}>
                <div className="flex flex-col items-center justify-center">
                    <div className={`w-24 h-24 rounded-full flex items-center justify-center mb-4 ${isDark ? 'bg-[#2B2D31]' : 'bg-[#F7F8FA]'}`}>
                        <Headphones size={48} className={secondaryTextColor} />
                    </div>
                    <h2 className={`text-2xl font-bold mb-2 ${textColor}`}>{selectedChannel.name}</h2>
                    <div className="flex flex-col items-center gap-1">
                        <p className={`text-sm font-medium ${isConnected ? 'text-green-500' : 'text-yellow-500'}`}>
                            {isConnected ? '음성 연결됨 (SFU)' : '연결 중...'}
                        </p>
                        <p className={`text-sm ${secondaryTextColor} mt-2`}>
                            {voiceChannelConnections.length}명이 접속 중
                        </p>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
                <div className="space-y-2">
                    {voiceChannelConnections.map((connection) => {
                        const isCurrentUser = connection.user_id === user?.id;
                        const hasRemoteScreen = remoteScreenStreams.has(connection.user_id);
                        const isSpeaking = speakingUsers.has(connection.user_id);
                        
                        return (
                            <div key={connection.id} className={`flex items-center justify-between p-3 rounded-lg transition-colors ${isDark ? 'bg-[#2B2D31]' : 'bg-[#F7F8FA]'} ${isSpeaking ? 'ring-2 ring-green-500 bg-green-500/10' : ''}`}>
                                <div className="flex items-center gap-3">
                                    <div className={`relative w-10 h-10 rounded-full flex items-center justify-center ${isDark ? 'bg-[#1E1F22]' : 'bg-[#E3E5E8]'}`}>
                                        <Users size={20} className={secondaryTextColor} />
                                        {isSpeaking && (
                                            <span className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 border-2 border-[#2B2D31] rounded-full animate-pulse" />
                                        )}
                                    </div>
                                    <div>
                                        <p className={`text-sm font-medium ${isCurrentUser ? textColor : secondaryTextColor} ${isSpeaking ? 'text-green-500 font-bold' : ''}`}>
                                            {connection.user?.display_name || connection.user?.username || 'User'} {isCurrentUser && '(나)'}
                                        </p>
                                        {isSpeaking && <p className="text-xs text-green-500">말하는 중...</p>}
                                    </div>
                                </div>
                                {hasRemoteScreen && !isCurrentUser && (
                                    <button 
                                        onClick={() => { setViewingUserId(connection.user_id); setIsViewingScreen(true); }}
                                        className="px-2 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700 transition-colors"
                                    >
                                        화면 보기
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
           </>
        )}
      </div>

      {/* 하단 컨트롤 */}
      <div className={`px-6 py-4 border-t ${borderColor}`}>
        <div className={`flex items-center justify-between p-3 rounded-lg ${isDark ? 'bg-[#2B2D31]' : 'bg-[#F7F8FA]'}`}>
          <div className="flex items-center gap-3">
             {/* User Info */}
             <div>
                 <p className={`text-sm font-medium ${textColor}`}>User</p>
                 <div className="flex items-center gap-2 mt-1">
                    <span className={`text-xs ${isMicMuted ? 'text-red-500' : 'text-green-500'}`}>
                        {isMicMuted ? '마이크 꺼짐' : '마이크 켜짐'}
                    </span>
                 </div>
             </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleOpenMicSelector} className={`p-2 rounded ${isDark ? 'hover:bg-[#404249]' : 'hover:bg-gray-200'}`} title="마이크 설정">
                <Settings size={20} />
            </button>
            <button onClick={handleScreenShareToggle} className={`p-2 rounded ${isScreenSharing ? 'bg-green-500 text-white' : isDark ? 'hover:bg-[#404249]' : 'hover:bg-gray-200'}`} title="화면 공유">
                {isScreenSharing ? <MonitorOff size={20} /> : <Monitor size={20} />}
            </button>
            <button onClick={toggleMic} className={`p-2 rounded ${isMicMuted ? 'bg-red-500 text-white' : isDark ? 'hover:bg-[#404249]' : 'hover:bg-gray-200'}`} title="마이크">
                {isMicMuted ? <MicOff size={20} /> : <Mic size={20} />}
            </button>
            <button onClick={toggleDeaf} className={`p-2 rounded ${isDeafened ? 'bg-red-500 text-white' : isDark ? 'hover:bg-[#404249]' : 'hover:bg-gray-200'}`} title="스피커">
                {isDeafened ? <HeadphoneOff size={20} /> : <Headphones size={20} />}
            </button>
            <button onClick={handleLeaveChannel} className="p-2 rounded hover:bg-red-100 text-red-500" title="채널 나가기">
                <PhoneOff size={20} />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// Helper component for Audio
const AudioElement = ({ stream, muted }: { stream: MediaStream, muted: boolean }) => {
    const audioRef = useRef<HTMLAudioElement>(null);
    
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.srcObject = stream;
            audioRef.current.play().catch(() => {});
        }
    }, [stream]);

    return <audio ref={audioRef} autoPlay playsInline muted={muted} />;
};

export default VoiceChannel;

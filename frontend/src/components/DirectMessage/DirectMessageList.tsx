import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { MessageCircle, User } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useDirectMessageStore } from '../../store/directMessageStore';
import { usePresenceStore } from '../../store/presenceStore';
import FriendsSection from './FriendsSection';

const formatLastMessageTime = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return '방금';
  if (diffMins < 60) return `${diffMins}분 전`;
  if (diffHours < 24) return `${diffHours}시간 전`;
  if (diffDays < 7) return `${diffDays}일 전`;
  
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return `${month}/${day}`;
};

const DirectMessageList = () => {
  const { isDark } = useThemeStore();
  const { conversations, selectedConversationId, isLoading, fetchConversations, setSelectedConversation } = useDirectMessageStore();
  const { userStatuses } = usePresenceStore();

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const bgColor = isDark ? 'bg-[#2B2D31]' : 'bg-[#F7F8FA]';
  const hoverBg = isDark ? 'hover:bg-[#3C3F44]' : 'hover:bg-[#E3E5E8]';
  const activeBg = isDark ? 'bg-[#3C3F44]' : 'bg-[#E3E5E8]';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const secondaryTextColor = isDark ? 'text-[#96989D]' : 'text-[#72767D]';

  return (
    <div className={`flex flex-col h-full ${bgColor}`}>
      <div className={`px-4 py-3 border-b ${isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]'}`}>
        <h2 className={`text-sm font-semibold uppercase ${secondaryTextColor}`}>다이렉트 메시지</h2>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className={`flex items-center justify-center py-8 ${bgColor}`}>
            <div className={`w-6 h-6 border-2 ${isDark ? 'border-[#3C3F44]' : 'border-[#E3E5E8]'} border-t-[#5865F2] rounded-full animate-spin`} />
          </div>
        ) : (
          <>
            {/* 친구 섹션 */}
            <FriendsSection />

            {/* 대화 목록 */}
            {conversations.length > 0 ? (
              <>
                <div className={`px-4 py-2 border-t ${isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]'}`}>
                  <h3 className={`text-xs font-semibold uppercase mb-2 ${secondaryTextColor}`}>메시지</h3>
                </div>
                {conversations.map((conversation) => {
          const recipient = conversation.recipient;
          const displayName = recipient?.display_name || recipient?.username || '알 수 없음';
          const isActive = selectedConversationId === conversation.id;
          
          // Socket.io presenceStore에서 실시간 상태 가져오기
          const recipientId = recipient?.id;
          const recipientStatus = recipientId ? userStatuses.get(recipientId)?.status : null;

          return (
            <motion.button
              key={conversation.id}
              onClick={() => setSelectedConversation(conversation.id)}
              whileHover={{ backgroundColor: isDark ? '#3C3F44' : '#E3E5E8' }}
              whileTap={{ scale: 0.98 }}
              className={`w-full px-4 py-2 flex items-center gap-3 transition-colors ${
                isActive ? activeBg : hoverBg
              }`}
            >
              <div className="relative shrink-0">
                {recipient?.avatar_url ? (
                  <img
                    src={recipient.avatar_url}
                    alt={displayName}
                    className="w-10 h-10 rounded-full"
                  />
                ) : (
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isDark ? 'bg-[#5865F2]' : 'bg-[#5865F2]'}`}>
                    <User size={20} className="text-white" />
                  </div>
                )}
                {recipientStatus && (
                  <div
                    className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 ${bgColor} ${
                      recipientStatus === 'online' ? 'bg-[#23A55A]' :
                      recipientStatus === 'idle' ? 'bg-[#F0B232]' :
                      recipientStatus === 'dnd' ? 'bg-[#F23F43]' :
                      'bg-[#80848E]'
                    }`}
                  />
                )}
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-sm font-medium truncate ${textColor}`}>{displayName}</p>
                  {conversation.unread_count && conversation.unread_count > 0 && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full shrink-0 ${isDark ? 'bg-[#5865F2] text-white' : 'bg-[#5865F2] text-white'}`}>
                      {conversation.unread_count}
                    </span>
                  )}
                </div>
                {conversation.last_message_content && (
                  <div className="flex items-center gap-2 mt-0.5">
                    <p className={`text-xs truncate ${secondaryTextColor}`}>
                      {conversation.last_message_content}
                    </p>
                    <span className={`text-xs shrink-0 ${secondaryTextColor}`}>
                      {formatLastMessageTime(conversation.last_message_at)}
                    </span>
                  </div>
                )}
              </div>
            </motion.button>
          );
        })}
              </>
            ) : (
              <div className={`flex flex-col items-center justify-center py-8 px-4 ${bgColor}`}>
                <MessageCircle size={48} className={secondaryTextColor} />
                <p className={`mt-4 text-sm ${secondaryTextColor}`}>다이렉트 메시지가 없습니다</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default DirectMessageList;


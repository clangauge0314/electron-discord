import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronRight, UserPlus, User, Check, X, Clock } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useFriendStore } from '../../store/friendStore';
import { useDirectMessageStore } from '../../store/directMessageStore';
import { usePresenceStore } from '../../store/presenceStore';
import { toast } from 'sonner';
import FindFriendsModal from './FindFriendsModal';

const FriendsSection = () => {
  const { isDark } = useThemeStore();
  const { 
    friends, 
    friendRequests, 
    sentFriendRequests,
    fetchFriends, 
    fetchFriendRequests,
    fetchSentFriendRequests,
    acceptFriendRequest, 
    rejectFriendRequest,
    cancelFriendRequest
  } = useFriendStore();
  const { conversations, setSelectedConversation, fetchConversations } = useDirectMessageStore();
  const { userStatuses } = usePresenceStore();
  const [isExpanded, setIsExpanded] = useState(true);
  const [isFindFriendsOpen, setIsFindFriendsOpen] = useState(false);

  useEffect(() => {
    fetchFriends();
    fetchFriendRequests();
    fetchSentFriendRequests();
  }, [fetchFriends, fetchFriendRequests, fetchSentFriendRequests]);

  const bgColor = isDark ? 'bg-[#2B2D31]' : 'bg-[#F7F8FA]';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const secondaryTextColor = isDark ? 'text-[#96989D]' : 'text-[#72767D]';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const hoverBg = isDark ? 'hover:bg-[#3C3F44]' : 'hover:bg-[#E3E5E8]';

  const handleFriendClick = async (friendUserId: string) => {
    const existingConversation = conversations.find(
      conv => conv.recipient?.id === friendUserId
    );

    if (existingConversation) {
      setSelectedConversation(existingConversation.id);
    } else {
      await fetchConversations();
      const { conversations: refreshedConversations } = useDirectMessageStore.getState();
      const foundConversation = refreshedConversations.find(
        conv => conv.recipient?.id === friendUserId
      );
      
      if (foundConversation) {
        setSelectedConversation(foundConversation.id);
      } else {
        // 대화가 없으면 수신자 선택하여 메시지 입력 UI 표시
        const { setSelectedRecipient } = useDirectMessageStore.getState();
        setSelectedRecipient(friendUserId);
      }
    }
  };

  return (
    <>
      <div className={`border-b ${borderColor}`}>
        <div className="flex items-center justify-between px-4 py-2">
          <motion.button
            onClick={() => setIsExpanded(!isExpanded)}
            className={`flex items-center gap-1 ${textColor} hover:opacity-80 transition-opacity`}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            <span className="text-sm font-semibold">친구</span>
            {(friendRequests.length > 0 || sentFriendRequests.length > 0) && (
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${isDark ? 'bg-[#5865F2] text-white' : 'bg-[#5865F2] text-white'}`}>
                {friendRequests.length + sentFriendRequests.length}
              </span>
            )}
          </motion.button>
          <motion.button
            onClick={() => setIsFindFriendsOpen(true)}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className={`p-1.5 rounded transition-colors ${
              isDark
                ? 'text-[#96989D] hover:text-white hover:bg-[#3C3F44]'
                : 'text-[#72767D] hover:text-[#2E3338] hover:bg-[#E3E5E8]'
            }`}
            title="친구 찾기"
          >
            <UserPlus size={16} />
          </motion.button>
        </div>

        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-2 space-y-2 max-h-[400px] overflow-y-auto">
                {/* 받은 친구 요청 */}
                {friendRequests.length > 0 && (
                  <div>
                    <h4 className={`text-xs font-semibold uppercase mb-2 ${secondaryTextColor}`}>
                      받은 요청 ({friendRequests.length})
                    </h4>
                    {friendRequests.map((request) => {
                      const requester = request.requester;
                      const displayName = requester?.display_name || requester?.username || '알 수 없음';

                      return (
                        <div
                          key={request.id}
                          className={`p-2 rounded mb-2 ${isDark ? 'bg-[#1E1F22]' : 'bg-[#F2F3F5]'}`}
                        >
                          <div className="flex items-center gap-2 mb-2">
                            {requester?.avatar_url ? (
                              <img
                                src={requester.avatar_url}
                                alt={displayName}
                                className="w-8 h-8 rounded-full"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-[#5865F2] flex items-center justify-center">
                                <User size={16} className="text-white" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className={`text-sm font-medium truncate ${textColor}`}>{displayName}</p>
                              <p className={`text-xs truncate ${secondaryTextColor}`}>@{requester?.username}</p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <motion.button
                              onClick={async () => {
                                const { error } = await acceptFriendRequest(request.id);
                                if (error) {
                                  toast.error('친구 요청 수락에 실패했습니다.');
                                } else {
                                  toast.success('친구 요청을 수락했습니다.');
                                }
                              }}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded text-xs font-medium ${
                                isDark
                                  ? 'bg-[#23A55A] text-white hover:bg-[#1E8E4A]'
                                  : 'bg-[#23A55A] text-white hover:bg-[#1E8E4A]'
                              }`}
                            >
                              <Check size={12} />
                              수락
                            </motion.button>
                            <motion.button
                              onClick={async () => {
                                const { error } = await rejectFriendRequest(request.id);
                                if (error) {
                                  toast.error('친구 요청 거절에 실패했습니다.');
                                } else {
                                  toast.success('친구 요청을 거절했습니다.');
                                }
                              }}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded text-xs font-medium ${
                                isDark
                                  ? 'bg-[#F23F43] text-white hover:bg-[#D32F2F]'
                                  : 'bg-[#F23F43] text-white hover:bg-[#D32F2F]'
                              }`}
                            >
                              <X size={12} />
                              거절
                            </motion.button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 보낸 친구 요청 */}
                {sentFriendRequests.length > 0 && (
                  <div>
                    <h4 className={`text-xs font-semibold uppercase mb-2 ${secondaryTextColor}`}>
                      보낸 요청 ({sentFriendRequests.length})
                    </h4>
                    {sentFriendRequests.map((request) => {
                      const addressee = request.addressee;
                      const displayName = addressee?.display_name || addressee?.username || '알 수 없음';

                      return (
                        <div
                          key={request.id}
                          className={`p-2 rounded mb-2 flex items-center justify-between ${isDark ? 'bg-[#1E1F22]' : 'bg-[#F2F3F5]'}`}
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            {addressee?.avatar_url ? (
                              <img
                                src={addressee.avatar_url}
                                alt={displayName}
                                className="w-8 h-8 rounded-full flex-shrink-0"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-[#5865F2] flex items-center justify-center flex-shrink-0">
                                <User size={16} className="text-white" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className={`text-sm font-medium truncate ${textColor}`}>{displayName}</p>
                              <p className={`text-xs truncate ${secondaryTextColor}`}>@{addressee?.username}#{addressee?.discriminator}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock size={14} className={secondaryTextColor} />
                            <motion.button
                              onClick={async () => {
                                const { error } = await cancelFriendRequest(request.id);
                                if (error) {
                                  toast.error('친구 요청 취소에 실패했습니다.');
                                } else {
                                  toast.success('친구 요청을 취소했습니다.');
                                }
                              }}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className={`px-2 py-1 rounded text-xs font-medium ${
                                isDark
                                  ? 'text-[#F23F43] hover:bg-[#F23F43]/20'
                                  : 'text-[#F23F43] hover:bg-red-50'
                              }`}
                            >
                              취소
                            </motion.button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 친구 목록 */}
                {friends.length > 0 && (
                  <div>
                    <h4 className={`text-xs font-semibold uppercase mb-2 ${secondaryTextColor}`}>
                      모든 친구 ({friends.length})
                    </h4>
                    {friends.map((friend) => {
                      const friendUser = friend.user;
                      if (!friendUser) return null;

                      const displayName = friendUser.display_name || friendUser.username || '알 수 없음';
                      
                      // Socket.io presenceStore에서 실시간 상태 가져오기
                      const friendStatus = userStatuses.get(friendUser.id)?.status;

                      return (
                        <motion.button
                          key={friend.id}
                          onClick={() => handleFriendClick(friendUser.id)}
                          whileHover={{ backgroundColor: isDark ? '#3C3F44' : '#E3E5E8' }}
                          whileTap={{ scale: 0.98 }}
                          className={`w-full p-2 rounded flex items-center gap-2 transition-colors ${hoverBg}`}
                        >
                          <div className="relative flex-shrink-0">
                            {friendUser.avatar_url ? (
                              <img
                                src={friendUser.avatar_url}
                                alt={displayName}
                                className="w-8 h-8 rounded-full"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-[#5865F2] flex items-center justify-center">
                                <User size={16} className="text-white" />
                              </div>
                            )}
                            {friendStatus && (
                              <div
                                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 ${bgColor} ${
                                  friendStatus === 'online' ? 'bg-[#23A55A]' :
                                  friendStatus === 'idle' ? 'bg-[#F0B232]' :
                                  friendStatus === 'dnd' ? 'bg-[#F23F43]' :
                                  'bg-[#80848E]'
                                }`}
                              />
                            )}
                          </div>
                          <div className="flex-1 min-w-0 text-left">
                            <p className={`text-sm font-medium truncate ${textColor}`}>{displayName}</p>
                            <p className={`text-xs truncate ${secondaryTextColor}`}>@{friendUser.username}</p>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                )}

                {/* 친구가 없을 때 */}
                {friends.length === 0 && friendRequests.length === 0 && sentFriendRequests.length === 0 && (
                  <div className={`text-center py-8 ${secondaryTextColor}`}>
                    <UserPlus size={32} className="mx-auto mb-2 opacity-50" />
                    <p className="text-sm">친구가 없습니다</p>
                    <p className="text-xs mt-1">친구 찾기 버튼을 눌러 친구를 추가하세요</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <FindFriendsModal
        isOpen={isFindFriendsOpen}
        onClose={() => {
          setIsFindFriendsOpen(false);
          fetchFriends();
          fetchSentFriendRequests();
        }}
      />
    </>
  );
};

export default FriendsSection;


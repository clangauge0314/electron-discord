import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search, Check, User, XCircle } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useFriendStore } from '../../store/friendStore';
import { toast } from 'sonner';

interface FindFriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FindFriendsModal = ({ isOpen, onClose }: FindFriendsModalProps) => {
  const { isDark } = useThemeStore();
  const { searchUsers, sendFriendRequest, cancelFriendRequest, friends, sentFriendRequests, fetchSentFriendRequests } = useFriendStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [sendingRequests, setSendingRequests] = useState<Set<string>>(new Set());
  const [cancelingRequests, setCancelingRequests] = useState<Set<string>>(new Set());

  const cardBg = isDark ? 'bg-[#232428]' : 'bg-white';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const inputBg = isDark ? 'bg-[#1E1F22]' : 'bg-white';

  useEffect(() => {
    if (isOpen) {
      fetchSentFriendRequests();
    }
  }, [isOpen, fetchSentFriendRequests]);

  useEffect(() => {
    const search = async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults([]);
        return;
      }

      setIsSearching(true);
      const { data, error } = await searchUsers(searchQuery);
      
      if (error) {
        toast.error('사용자 검색에 실패했습니다.');
        setSearchResults([]);
      } else {
        setSearchResults(data || []);
      }
      
      setIsSearching(false);
    };

    const timeoutId = setTimeout(search, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery, searchUsers]);

  const handleSendRequest = async (userId: string) => {
    if (sendingRequests.has(userId)) return;

    setSendingRequests(prev => new Set(prev).add(userId));
    const { error } = await sendFriendRequest(userId);

    if (error) {
      toast.error(error instanceof Error ? error.message : '친구 요청 전송에 실패했습니다.');
    } else {
      toast.success('친구 요청을 전송했습니다.');
      await fetchSentFriendRequests();
    }

    setSendingRequests(prev => {
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
  };

  const handleCancelRequest = async (userId: string) => {
    if (cancelingRequests.has(userId)) return;

    const sentRequest = sentFriendRequests.find(req => req.addressee?.id === userId);
    if (!sentRequest) return;

    setCancelingRequests(prev => new Set(prev).add(userId));
    const { error } = await cancelFriendRequest(sentRequest.id);

    if (error) {
      toast.error(error instanceof Error ? error.message : '친구 요청 취소에 실패했습니다.');
    } else {
      toast.success('친구 요청을 취소했습니다.');
      await fetchSentFriendRequests();
    }

    setCancelingRequests(prev => {
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
  };

  const isFriend = (userId: string) => {
    return friends.some(friend => friend.user?.id === userId);
  };

  const hasSentRequest = (userId: string) => {
    return sentFriendRequests.some(req => req.addressee?.id === userId);
  };

  const handleClose = () => {
    setSearchQuery('');
    setSearchResults([]);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/50 z-50"
            onClick={handleClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-[500px] ${cardBg} rounded-lg shadow-2xl z-50`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-6 py-4 border-b ${borderColor} flex items-center justify-between`}>
              <h2 className={`text-xl font-semibold ${textColor}`}>친구 찾기</h2>
              <motion.button
                onClick={handleClose}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                className={`w-8 h-8 rounded flex items-center justify-center transition-colors duration-300 ${
                  isDark
                    ? 'text-[#B9BBBE] hover:text-white hover:bg-[#2A2A2D]'
                    : 'text-[#72767D] hover:text-[#2E3338] hover:bg-[#E3E5E8]'
                }`}
              >
                <X size={18} />
              </motion.button>
            </div>

            <div className="p-6 space-y-4">
              <div className="relative">
                <Search className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-[#B9BBBE]' : 'text-[#72767D]'}`} size={18} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="username으로 검색..."
                  className={`w-full pl-10 pr-4 py-2 rounded ${inputBg} border ${borderColor} text-sm focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
                    isDark
                      ? 'text-white placeholder:text-[#B9BBBE]'
                      : 'text-[#2E3338] placeholder:text-[#72767D]'
                  }`}
                />
              </div>

              {isSearching && (
                <div className="flex justify-center py-4">
                  <div className={`w-5 h-5 border-2 ${isDark ? 'border-[#3C3F44]' : 'border-[#E3E5E8]'} border-t-[#5865F2] rounded-full animate-spin`} />
                </div>
              )}

              {!isSearching && searchQuery.trim().length >= 2 && searchResults.length === 0 && (
                <div className={`text-center py-8 ${isDark ? 'text-[#96989D]' : 'text-[#72767D]'}`}>
                  <p className="text-sm">검색 결과가 없습니다.</p>
                </div>
              )}

              {!isSearching && searchResults.length > 0 && (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {searchResults.map((user) => {
                    const displayName = user.display_name || user.username || '알 수 없음';
                    const alreadyFriend = isFriend(user.id);
                    const sentRequest = hasSentRequest(user.id);
                    const isSending = sendingRequests.has(user.id);
                    const isCanceling = cancelingRequests.has(user.id);

                    return (
                      <div
                        key={user.id}
                        className={`p-3 rounded-md border ${borderColor} ${
                          isDark ? 'bg-[#1E1F22]' : 'bg-[#F2F3F5]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            {user.avatar_url ? (
                              <img
                                src={user.avatar_url}
                                alt={displayName}
                                className="w-10 h-10 rounded-full shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-[#5865F2] flex items-center justify-center shrink-0">
                                <User size={20} className="text-white" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className={`text-sm font-medium truncate ${textColor}`}>
                                {displayName}
                              </p>
                              <p className={`text-xs truncate ${isDark ? 'text-[#96989D]' : 'text-[#72767D]'}`}>
                                @{user.username}#{user.discriminator}
                              </p>
                            </div>
                          </div>
                          {alreadyFriend ? (
                            <div className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs ${isDark ? 'text-[#23A55A]' : 'text-[#23A55A]'}`}>
                              <Check size={14} />
                              친구
                            </div>
                          ) : sentRequest ? (
                            <motion.button
                              onClick={() => handleCancelRequest(user.id)}
                              disabled={isCanceling}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1 ${
                                isCanceling
                                  ? isDark
                                    ? 'bg-[#F23F43]/50 text-white cursor-not-allowed'
                                    : 'bg-[#F23F43]/50 text-white cursor-not-allowed'
                                  : isDark
                                  ? 'bg-[#F23F43] text-white hover:bg-[#D32F2F]'
                                  : 'bg-[#F23F43] text-white hover:bg-[#D32F2F]'
                              }`}
                            >
                              <XCircle size={14} />
                              {isCanceling ? '취소 중...' : '친구 취소'}
                            </motion.button>
                          ) : (
                            <motion.button
                              onClick={() => handleSendRequest(user.id)}
                              disabled={isSending}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                                isSending
                                  ? isDark
                                    ? 'bg-[#5865F2]/50 text-white cursor-not-allowed'
                                    : 'bg-[#5865F2]/50 text-white cursor-not-allowed'
                                  : isDark
                                  ? 'bg-[#5865F2] text-white hover:bg-[#4752C4]'
                                  : 'bg-[#5865F2] text-white hover:bg-[#4752C4]'
                              }`}
                            >
                              {isSending ? '전송 중...' : '친구 추가'}
                            </motion.button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {searchQuery.trim().length < 2 && (
                <div className={`text-center py-8 ${isDark ? 'text-[#96989D]' : 'text-[#72767D]'}`}>
                  <p className="text-sm">사용자 이름을 입력하여 검색하세요.</p>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default FindFriendsModal;


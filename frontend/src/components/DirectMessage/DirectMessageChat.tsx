import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Send, Edit2, Trash2, X } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useDirectMessageStore, DirectMessage } from '../../store/directMessageStore';
import { useAuth } from '../../hooks/useAuth';
import { usePresenceStore } from '../../store/presenceStore';
import { supabase } from '../../utils/supabase';
import { toast } from 'sonner';

const DirectMessageHeader = () => {
  const { isDark } = useThemeStore();
  const { selectedConversationId, selectedRecipientId, conversations } = useDirectMessageStore();
  const { userStatuses } = usePresenceStore();
  const [recipientProfile, setRecipientProfile] = useState<any>(null);
  const conversation = conversations.find(conv => conv.id === selectedConversationId);
  const recipient = conversation?.recipient || recipientProfile;

  useEffect(() => {
    const fetchRecipientProfile = async () => {
      if (selectedRecipientId && !conversation) {
        const { data, error } = await supabase
          .from('user_profiles')
          .select('id, username, display_name, avatar_url')
          .eq('id', selectedRecipientId)
          .single();

        if (!error && data) {
          setRecipientProfile(data);
        }
      } else {
        setRecipientProfile(null);
      }
    };

    fetchRecipientProfile();
  }, [selectedRecipientId, conversation]);

  if (!recipient) return null;

  const recipientId = recipient.id;
  const status = userStatuses.get(recipientId)?.status || 'offline';

  const displayName = recipient.display_name || recipient.username || '알 수 없음';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';

  return (
    <div className={`h-12 border-b px-4 flex items-center gap-3 ${isDark ? 'bg-[#313338]' : 'bg-white'} ${borderColor}`}>
      {recipient.avatar_url ? (
        <img
          src={recipient.avatar_url}
          alt={displayName}
          className="w-8 h-8 rounded-full"
        />
      ) : (
        <div className="w-8 h-8 rounded-full bg-[#5865F2] flex items-center justify-center">
          <User size={16} className="text-white" />
        </div>
      )}
      <h2 className={`text-base font-semibold ${textColor}`}>{displayName}</h2>
      {status && (
        <div
          className={`w-2 h-2 rounded-full ${
            status === 'online' ? 'bg-[#23A55A]' :
            status === 'idle' ? 'bg-[#F0B232]' :
            status === 'dnd' ? 'bg-[#F23F43]' :
            'bg-[#80848E]'
          }`}
        />
      )}
    </div>
  );
};

interface DirectMessageItemProps {
  message: DirectMessage;
}

const DirectMessageItem = ({ message }: DirectMessageItemProps) => {
  const { isDark } = useThemeStore();
  const { user } = useAuth();
  const { updateMessage, deleteMessage } = useDirectMessageStore();
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isEditing) {
      setEditContent(message.content);
    }
  }, [isEditing, message.content]);

  const isOwnMessage = user?.id === message.user_id;
  const displayName = message.user?.display_name || message.user?.username || '알 수 없음';
  const avatarUrl = message.user?.avatar_url;
  const initials = displayName[0]?.toUpperCase() || 'U';

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const hours = date.getHours();
    const minutes = date.getMinutes();
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };

  const handleEdit = async () => {
    if (editContent.trim() === message.content) {
      setIsEditing(false);
      return;
    }

    if (editContent.trim().length === 0) {
      toast.error('메시지 내용을 입력해주세요.');
      return;
    }

    const { error } = await updateMessage(message.id, editContent);
    if (error) {
      toast.error('메시지 수정에 실패했습니다.', {
        description: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
      });
    } else {
      toast.success('메시지가 수정되었습니다.');
      setIsEditing(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('정말 이 메시지를 삭제하시겠습니까?')) {
      return;
    }

    setIsDeleting(true);
    const { error } = await deleteMessage(message.id);
    if (error) {
      toast.error('메시지 삭제에 실패했습니다.', {
        description: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
      });
      setIsDeleting(false);
    } else {
      toast.success('메시지가 삭제되었습니다.');
      setIsDeleting(false);
    }
  };

  const hoverBgColor = isDark ? 'rgba(4, 4, 5, 0.07)' : 'rgba(0, 0, 0, 0.03)';
  const contentColor = isDark ? '#DCDDDE' : '#2E3338';
  const timestampColor = isDark ? '#72767D' : '#96989D';

  return (
    <motion.div
      whileHover={{ backgroundColor: hoverBgColor, x: isOwnMessage ? -4 : 4 }}
      transition={{ duration: 0.3 }}
      className={`flex gap-3 py-1 px-4 rounded transition-colors duration-300 group relative ${isOwnMessage ? 'flex-row-reverse' : ''}`}
    >
      <motion.div
        whileHover={{ scale: 1.1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 17 }}
        className="w-10 h-10 rounded-full bg-[#5865F2] flex items-center justify-center text-white text-sm font-bold shrink-0"
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayName}
            className="w-full h-full rounded-full object-cover"
          />
        ) : (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 300 }}
          >
            {initials}
          </motion.span>
        )}
      </motion.div>

      <div className={`flex-1 min-w-0 ${isOwnMessage ? 'flex flex-col items-end' : ''}`}>
        {!isOwnMessage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="flex items-baseline gap-2 mb-1"
          >
            <span
              className="text-sm font-semibold transition-colors duration-300"
              style={{ color: isDark ? '#F2F3F5' : '#2E3338' }}
            >
              {displayName}
            </span>
          </motion.div>
        )}
        {isEditing ? (
          <div className="flex gap-2 items-center">
            <input
              type="text"
              value={editContent}
              onChange={(e) => {
                e.stopPropagation();
                setEditContent(e.target.value);
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleEdit();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setIsEditing(false);
                  setEditContent(message.content);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              onFocus={(e) => e.stopPropagation()}
              autoFocus
              className={`px-2 py-1 rounded text-sm ${isDark ? 'bg-[#1E1F22] text-white' : 'bg-[#F0F1F2] text-[#2E3338]'} border ${isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]'} focus:outline-none focus:ring-2 focus:ring-[#5865F2] z-10`}
            />
            <motion.button
              onClick={handleEdit}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              className="p-1 text-[#5865F2]"
            >
              <Edit2 size={16} />
            </motion.button>
            <motion.button
              onClick={() => {
                setIsEditing(false);
                setEditContent(message.content);
              }}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              className="p-1 text-[#72767D]"
            >
              <X size={16} />
            </motion.button>
          </div>
        ) : (
          <>
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className={`inline-block px-4 py-2 rounded-lg max-w-[70%] ${
                isOwnMessage
                  ? isDark
                    ? 'bg-[#5865F2] text-white'
                    : 'bg-[#5865F2] text-white'
                  : isDark
                  ? 'bg-[#383A40] text-[#F2F3F5]'
                  : 'bg-[#EBEDEF] text-[#2E3338]'
              }`}
            >
              <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
            </motion.div>
            
            <div className={`flex items-center gap-2 mt-1 ${isOwnMessage ? 'flex-row-reverse' : ''}`}>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="flex items-center gap-1"
              >
                <span
                  className="text-xs transition-colors duration-300"
                  style={{ color: timestampColor }}
                >
                  {formatTime(message.created_at)}
                </span>
                {message.updated_at && message.updated_at !== message.created_at && (
                  <span
                    className="text-xs italic transition-colors duration-300"
                    style={{ color: timestampColor }}
                  >
                    (수정됨)
                  </span>
                )}
              </motion.div>

              {isOwnMessage && (
                <div className={`flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity`}>
                  <motion.button
                    onClick={() => setIsEditing(true)}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    className={`p-1 rounded ${isDark ? 'text-[#96989D] hover:text-white hover:bg-[#3C3F44]' : 'text-[#72767D] hover:text-[#2E3338] hover:bg-[#E3E5E8]'}`}
                    title="수정"
                  >
                    <Edit2 size={14} />
                  </motion.button>
                  <motion.button
                    onClick={handleDelete}
                    disabled={isDeleting}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    className={`p-1 rounded text-red-500 disabled:opacity-50 ${isDark ? 'hover:bg-[#3C3F44]' : 'hover:bg-[#E3E5E8]'}`}
                    title="삭제"
                  >
                    <Trash2 size={14} />
                  </motion.button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
};

const DirectMessageChat = () => {
  const { isDark } = useThemeStore();
  const { 
    messages, 
    selectedConversationId,
    selectedRecipientId,
    isLoading, 
    isLoadingMore,
    hasMoreMessages,
    fetchMessages,
    fetchMoreMessages,
    sendMessage,
    sendTypingEvent,
    typingUsers,
    subscribeToMessages,
    unsubscribeFromMessages
  } = useDirectMessageStore();
  const { user } = useAuth();
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
  const [previousScrollHeight, setPreviousScrollHeight] = useState(0);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef<number>(0);

  useEffect(() => {
    const container = document.getElementById('dm-scroll-container');
    if (container) {
      scrollContainerRef.current = container as HTMLDivElement;
    }
  }, []);

  useEffect(() => {
    if (selectedConversationId) {
      fetchMessages(selectedConversationId);
      subscribeToMessages(selectedConversationId);
    }

    return () => {
      unsubscribeFromMessages();
    };
  }, [selectedConversationId, fetchMessages, subscribeToMessages, unsubscribeFromMessages]);

  useEffect(() => {
    if (shouldScrollToBottom && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, shouldScrollToBottom]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 50;
      setShouldScrollToBottom(isNearBottom);

      if (scrollTop < 100 && hasMoreMessages && !isLoadingMore && selectedConversationId) {
        const currentScrollHeight = scrollHeight;
        setPreviousScrollHeight(currentScrollHeight);
        fetchMoreMessages(selectedConversationId);
      }
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [hasMoreMessages, isLoadingMore, selectedConversationId, fetchMoreMessages]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || previousScrollHeight === 0) return;

    if (isLoadingMore === false && previousScrollHeight > 0) {
      const newScrollHeight = container.scrollHeight;
      const scrollDifference = newScrollHeight - previousScrollHeight;
      container.scrollTop = scrollDifference;
      setPreviousScrollHeight(0);
    }
  }, [isLoadingMore, previousScrollHeight]);

  useEffect(() => {
    if (selectedConversationId && messagesEndRef.current) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
        setShouldScrollToBottom(true);
      }, 100);
    }
  }, [selectedConversationId]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      sendTypingEvent(false);
    };
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputValue(newValue);

    if (!selectedConversationId && !selectedRecipientId) return;

    if (newValue.trim().length > 0) {
      const now = Date.now();
      if (now - lastTypingSentRef.current > 2000) {
        sendTypingEvent(true);
        lastTypingSentRef.current = now;
      }
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    } else {
      sendTypingEvent(false);
      lastTypingSentRef.current = 0;
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isSending || !user) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    sendTypingEvent(false);
    lastTypingSentRef.current = 0;

    setIsSending(true);
    
    let recipientId: string;

    if (selectedConversationId) {
      const conversation = useDirectMessageStore.getState().conversations.find(
        conv => conv.id === selectedConversationId
      );

      if (!conversation) {
        toast.error('대화를 찾을 수 없습니다.');
        setIsSending(false);
        return;
      }

      recipientId = conversation.user_id === user.id 
        ? conversation.recipient_id 
        : conversation.user_id;
    } else if (selectedRecipientId) {
      recipientId = selectedRecipientId;
    } else {
      toast.error('수신자를 선택해주세요.');
      setIsSending(false);
      return;
    }

    const { error } = await sendMessage(recipientId, inputValue.trim());

    if (error) {
      toast.error('메시지 전송에 실패했습니다.');
    } else {
      setInputValue('');
    }

    setIsSending(false);
  };

  const bgColor = isDark ? 'bg-[#313338]' : 'bg-white';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const secondaryTextColor = isDark ? 'text-[#96989D]' : 'text-[#72767D]';
  const inputBg = isDark
    ? isFocused
      ? 'bg-[#40444B]'
      : 'bg-[#383A40]'
    : isFocused
    ? 'bg-[#E8E9EA]'
    : 'bg-[#EBEDEF]';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const placeholderColor = isDark ? '#72767D' : '#96989D';
  const buttonColor = isDark ? '#B9BBBE' : '#72767D';

  if (!selectedConversationId && !selectedRecipientId) {
    return (
      <div className={`flex items-center justify-center h-full ${bgColor}`}>
        <div className={`text-center ${secondaryTextColor}`}>
          <p className="text-lg mb-2">대화를 선택해주세요</p>
          <p className="text-sm">친구 목록에서 대화를 시작할 친구를 선택하세요</p>
        </div>
      </div>
    );
  }

  if (isLoading && selectedConversationId) {
    return (
      <div className={`flex items-center justify-center h-full ${bgColor}`}>
        <div className={`w-6 h-6 border-2 ${isDark ? 'border-[#3C3F44]' : 'border-[#E3E5E8]'} border-t-[#5865F2] rounded-full animate-spin`} />
      </div>
    );
  }

  const uniqueMessages = Array.from(
    new Map(messages.map(msg => [msg.id, msg])).values()
  );

  return (
    <div className={`flex flex-col h-full ${bgColor}`}>
      <DirectMessageHeader />

      <div
        id="dm-scroll-container"
        className="flex-1 overflow-y-auto p-4 space-y-1 custom-scrollbar"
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
        {!selectedConversationId && selectedRecipientId && (
          <div className={`flex items-center justify-center h-full ${secondaryTextColor}`}>
            <div className="text-center">
              <p className="text-lg mb-2">대화를 시작하세요</p>
              <p className="text-sm">아래 입력창에 메시지를 입력하여 대화를 시작할 수 있습니다</p>
            </div>
          </div>
        )}
        {isLoadingMore && (
          <div className="flex justify-center py-2">
            <div className={`w-5 h-5 border-2 ${isDark ? 'border-[#3C3F44]' : 'border-[#E3E5E8]'} border-t-[#5865F2] rounded-full animate-spin`} />
          </div>
        )}
        {uniqueMessages.map((message) => (
          <DirectMessageItem key={message.id} message={message} />
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="w-full border-t border-[#3F4147]">
        <div className="h-6 pl-4 mb-1 text-xs text-[#96989D] font-medium flex items-center min-h-[24px]">
          <AnimatePresence>
            {typingUsers.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2"
              >
                <div className="flex gap-0.5 items-end h-3 pb-0.5">
                  <motion.div
                    className="w-1 h-1 rounded-full bg-[#96989D]"
                    animate={{ y: [0, -3, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
                  />
                  <motion.div
                    className="w-1 h-1 rounded-full bg-[#96989D]"
                    animate={{ y: [0, -3, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }}
                  />
                  <motion.div
                    className="w-1 h-1 rounded-full bg-[#96989D]"
                    animate={{ y: [0, -3, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }}
                  />
                </div>
                <span className="font-bold">
                  {typingUsers.length === 1
                    ? `${typingUsers[0].username}님이 입력 중입니다...`
                    : typingUsers.length <= 3
                    ? `${typingUsers.map(u => u.username).join(', ')}님이 입력 중입니다...`
                    : '여러 명이 입력 중입니다...'}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <form onSubmit={handleSubmit} className="w-full px-4 pb-4">
          <motion.div
            animate={{
              scale: isFocused ? 1.01 : 1,
            }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            className={`flex items-center rounded-lg px-4 border-none transition-colors duration-300 ${inputBg}`}
          >
            <motion.input
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="메시지 입력..."
              disabled={isSending}
              className="flex-1 bg-transparent border-none outline-none text-sm py-3 leading-snug transition-colors duration-300"
              style={{
                color: textColor,
              }}
            />
            <style>{`
              input::placeholder {
                color: ${placeholderColor} !important;
              }
            `}</style>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.1, rotate: 5 }}
              whileTap={{ scale: 0.9 }}
              animate={{ opacity: inputValue.trim() ? 1 : 0.5 }}
              transition={{ duration: 0.2 }}
              className="bg-transparent border-none cursor-pointer p-2 flex items-center justify-center transition-colors duration-300"
              style={{ color: buttonColor }}
              disabled={!inputValue.trim() || isSending}
            >
              <Send size={18} />
            </motion.button>
          </motion.div>
        </form>
      </div>
    </div>
  );
};

export default DirectMessageChat;

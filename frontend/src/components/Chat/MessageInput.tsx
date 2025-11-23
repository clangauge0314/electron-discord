import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useMessageStore } from '../../store/messageStore';
import { useChannelStore } from '../../store/channelStore';
import { toast } from 'sonner';

const MessageInput = () => {
  const { isDark } = useThemeStore();
  const { selectedTextChannelId } = useChannelStore();
  const { createMessage, sendTypingEvent, typingUsers } = useMessageStore();
  const [message, setMessage] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef<number>(0);

  // 컴포넌트 언마운트 시 타이핑 상태 해제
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
    setMessage(newValue);

    if (!selectedTextChannelId) return;

    if (newValue.trim().length > 0) {
      const now = Date.now();
      // 2초에 한 번씩만 갱신 (Heartbeat 역할 및 중복 호출 방지)
      if (now - lastTypingSentRef.current > 2000) {
        sendTypingEvent(true);
        lastTypingSentRef.current = now;
      }
      
      // 기존의 끄기 타이머가 있다면 취소 (입력이 있는 한 유지)
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    } else {
      // 내용이 비어있으면 즉시 해제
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
    
    if (!selectedTextChannelId) {
      toast.error('채널을 선택해주세요.');
      return;
    }

    if (!message.trim() || isSending) {
      return;
    }

    // 전송 시 타이핑 상태 해제
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    sendTypingEvent(false);
    lastTypingSentRef.current = 0;

    setIsSending(true);
    const { error } = await createMessage(selectedTextChannelId, message);
    
    if (error) {
      toast.error('메시지 전송에 실패했습니다.', {
        description: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
      });
    } else {
      setMessage('');
    }
    
    setIsSending(false);
  };

  const bgClassName = isDark
    ? isFocused
      ? 'bg-[#40444B]'
      : 'bg-[#383A40]'
    : isFocused
    ? 'bg-[#E8E9EA]'
    : 'bg-[#F0F1F2]';

  const textColor = isDark ? '#DCDDDE' : '#2E3338';
  const placeholderColor = isDark ? '#72767D' : '#96989D';
  const buttonColor = isDark ? '#B9BBBE' : '#72767D';

  return (
    <div className="w-full">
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
      <form onSubmit={handleSubmit} className="w-full">
        <motion.div
          animate={{
            scale: isFocused ? 1.01 : 1,
          }}
          transition={{ duration: 0.2, ease: 'easeInOut' }}
          className={`flex items-center rounded-lg px-4 border-none transition-colors duration-300 ${bgClassName}`}
        >
          <motion.input
            type="text"
            value={message}
            onChange={handleInputChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={selectedTextChannelId ? "메시지 보내기" : "채널을 선택해주세요"}
            disabled={!selectedTextChannelId || isSending}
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
            animate={{ opacity: message.trim() ? 1 : 0.5 }}
            transition={{ duration: 0.2 }}
            className="bg-transparent border-none cursor-pointer p-2 flex items-center justify-center transition-colors duration-300"
            style={{ color: buttonColor }}
            disabled={!message.trim() || !selectedTextChannelId || isSending}
          >
            <Send size={18} />
          </motion.button>
        </motion.div>
      </form>
    </div>
  );
};

export default MessageInput;

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Edit2, Trash2, X } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useMessageStore, type Message } from '../../store/messageStore';
import { useAuth } from '../../hooks/useAuth';
import { toast } from 'sonner';

interface MessageItemProps {
  message: Message;
}

const MessageItem = ({ message }: MessageItemProps) => {
  const { isDark } = useThemeStore();
  const { user } = useAuth();
  const { updateMessage, deleteMessage } = useMessageStore();
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [isDeleting, setIsDeleting] = useState(false);

  // 편집 모드가 활성화될 때 editContent를 현재 메시지 내용으로 초기화
  useEffect(() => {
    if (isEditing) {
      setEditContent(message.content);
    }
  }, [isEditing, message.content]);

  const isOwnMessage = user?.id === message.user_id;

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const hours = date.getHours();
    const minutes = date.getMinutes();
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return '오늘';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return '어제';
    } else {
      return date.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
    }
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
  const authorColor = isDark ? '#F2F3F5' : '#2E3338';
  const timestampColor = isDark ? '#72767D' : '#96989D';
  const contentColor = isDark ? '#DCDDDE' : '#2E3338';

  const displayName = message.user?.display_name || message.user?.username || '알 수 없음';
  const avatarUrl = message.user?.avatar_url;
  const initials = displayName[0]?.toUpperCase() || 'U';

  return (
    <motion.div
      whileHover={{ backgroundColor: hoverBgColor, x: 4 }}
      transition={{ duration: 0.3 }}
      className="flex gap-4 py-1 px-4 rounded transition-colors duration-300 group relative"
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

      <div className="flex-1 min-w-0">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="flex items-baseline gap-2 mb-1"
        >
          <span
            className="text-sm font-semibold transition-colors duration-300"
            style={{ color: authorColor }}
          >
            {displayName}
          </span>
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-xs transition-colors duration-300"
            style={{ color: timestampColor }}
          >
            {formatTime(message.created_at)}
          </motion.span>
          {message.updated_at && message.updated_at !== message.created_at && (
            <span
              className="text-xs italic transition-colors duration-300"
              style={{ color: timestampColor }}
            >
              (수정됨)
            </span>
          )}
        </motion.div>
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
              disabled={false}
              className={`flex-1 px-2 py-1 rounded text-sm ${isDark ? 'bg-[#1E1F22] text-white' : 'bg-[#F0F1F2] text-[#2E3338]'} border ${isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]'} focus:outline-none focus:ring-2 focus:ring-[#5865F2] z-10`}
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
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="text-sm leading-snug wrap-break-word transition-colors duration-300"
            style={{ color: contentColor }}
          >
            {message.content}
          </motion.div>
        )}
      </div>

      {isOwnMessage && !isEditing && (
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <motion.button
            onClick={() => setIsEditing(true)}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className={`p-1.5 rounded ${isDark ? 'text-[#96989D] hover:text-white hover:bg-[#3C3F44]' : 'text-[#72767D] hover:text-[#2E3338] hover:bg-[#E3E5E8]'}`}
            title="수정"
          >
            <Edit2 size={16} />
          </motion.button>
          <motion.button
            onClick={handleDelete}
            disabled={isDeleting}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className={`p-1.5 rounded text-red-500 disabled:opacity-50 ${isDark ? 'hover:bg-[#3C3F44]' : 'hover:bg-[#E3E5E8]'}`}
            title="삭제"
          >
            <Trash2 size={16} />
          </motion.button>
        </div>
      )}
    </motion.div>
  );
};

export default MessageItem;

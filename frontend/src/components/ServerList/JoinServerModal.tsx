import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useServerStore } from '../../store/serverStore';
import { useChannelStore } from '../../store/channelStore';
import { toast } from 'sonner';

interface JoinServerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const JoinServerModal = ({ isOpen, onClose }: JoinServerModalProps) => {
  const { isDark } = useThemeStore();
  const { joinServerByInvite } = useServerStore();
  const { setSelectedServer } = useChannelStore();
  const [inviteCode, setInviteCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  const cardBg = isDark ? 'bg-[#232428]' : 'bg-white';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const inputBg = isDark ? 'bg-[#1E1F22]' : 'bg-white';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedCode = inviteCode.trim().toUpperCase();
    if (trimmedCode.length !== 8) {
      toast.error('초대 코드는 8자리여야 합니다.');
      return;
    }

    setIsJoining(true);
    const { data, error } = await joinServerByInvite(trimmedCode);

    if (error) {
      toast.error('서버 참여에 실패했습니다.', {
        description: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
      });
      setIsJoining(false);
      return;
    }

    if (data) {
      toast.success('서버에 참여했습니다!', {
        description: `${data.name} 서버에 참여했습니다.`,
      });
      setInviteCode('');
      setIsJoining(false);
      onClose();
      // 참여한 서버 선택
      if (data.id) {
        setSelectedServer(data.id);
      }
    }
  };

  const handleClose = () => {
    if (isJoining) return;
    setInviteCode('');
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
            className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-[440px] ${cardBg} rounded-lg shadow-2xl z-50`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-6 py-4 border-b ${borderColor} flex items-center justify-between`}>
              <h2 className={`text-xl font-semibold ${textColor}`}>서버 참여</h2>
              <motion.button
                onClick={handleClose}
                disabled={isJoining}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                className={`w-8 h-8 rounded flex items-center justify-center transition-colors duration-300 ${
                  isDark
                    ? 'text-[#B9BBBE] hover:text-white hover:bg-[#2A2A2D]'
                    : 'text-[#72767D] hover:text-[#2E3338] hover:bg-[#E3E5E8]'
                } ${isJoining ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <X size={18} />
              </motion.button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label
                  className={`text-xs font-semibold block mb-2 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}
                >
                  초대 코드 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => {
                    const value = e.target.value.replace(/[^A-Za-z0-9]/g, '');
                    if (value.length <= 8) {
                      setInviteCode(value);
                    }
                  }}
                  maxLength={8}
                  disabled={isJoining}
                  required
                  placeholder="ABCD1234"
                  className={`w-full rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm font-mono text-center text-lg tracking-widest focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
                    isDark
                      ? 'text-white placeholder:text-[#B9BBBE]'
                      : 'text-[#2E3338] placeholder:text-[#72767D]'
                  } ${isJoining ? 'opacity-50 cursor-not-allowed' : ''}`}
                />
                <p className={`text-xs mt-1 ${isDark ? 'text-[#80848E]' : 'text-[#72767D]'}`}>
                  초대 코드를 입력하세요 (8자리)
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isJoining}
                  className={`px-4 py-2 rounded-md text-sm font-medium border ${borderColor} ${
                    isDark
                      ? 'text-white hover:bg-white/5'
                      : 'text-[#2E3338] hover:bg-[#E3E5E8]'
                  } ${isJoining ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={isJoining || inviteCode.length !== 8}
                  className={`px-4 py-2 rounded-md text-sm font-semibold transition-colors ${
                    isJoining || inviteCode.length !== 8
                      ? 'bg-[#5865F2]/50 text-white cursor-not-allowed'
                      : 'bg-[#5865F2] text-white hover:bg-[#4752C4]'
                  }`}
                >
                  {isJoining ? '참여 중...' : '서버 참여'}
                </button>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default JoinServerModal;


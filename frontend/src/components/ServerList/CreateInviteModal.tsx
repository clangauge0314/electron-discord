import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useServerStore } from '../../store/serverStore';
import { useChannelStore } from '../../store/channelStore';
import { toast } from 'sonner';

interface CreateInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CreateInviteModal = ({ isOpen, onClose }: CreateInviteModalProps) => {
  const { isDark } = useThemeStore();
  const { selectedServerId } = useChannelStore();
  const { createInvite } = useServerStore();
  const [expiresInDays, setExpiresInDays] = useState<number | null>(7);
  const [maxUses, setMaxUses] = useState<number | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [createdInvite, setCreatedInvite] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const cardBg = isDark ? 'bg-[#232428]' : 'bg-white';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const inputBg = isDark ? 'bg-[#1E1F22]' : 'bg-white';

  const handleCreate = async () => {
    if (!selectedServerId) {
      toast.error('서버를 선택해주세요.');
      return;
    }

    setIsCreating(true);
    const { data, error } = await createInvite(selectedServerId, expiresInDays, maxUses);

    if (error) {
      toast.error('초대 코드 생성에 실패했습니다.', {
        description: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
      });
      setIsCreating(false);
      return;
    }

    if (data) {
      setCreatedInvite(data.code);
      toast.success('초대 코드가 생성되었습니다!');
    }
    setIsCreating(false);
  };

  const handleCopy = async () => {
    if (!createdInvite) return;

    try {
      await navigator.clipboard.writeText(createdInvite);
      setCopied(true);
      toast.success('초대 코드가 복사되었습니다!');
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast.error('복사에 실패했습니다.');
    }
  };

  const handleClose = () => {
    if (isCreating) return;
    setCreatedInvite(null);
    setExpiresInDays(7);
    setMaxUses(null);
    setCopied(false);
    onClose();
  };

  const inviteUrl = createdInvite ? `${window.location.origin}/invite/${createdInvite}` : '';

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
              <h2 className={`text-xl font-semibold ${textColor}`}>초대 코드 생성</h2>
              <motion.button
                onClick={handleClose}
                disabled={isCreating}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                className={`w-8 h-8 rounded flex items-center justify-center transition-colors duration-300 ${
                  isDark
                    ? 'text-[#B9BBBE] hover:text-white hover:bg-[#2A2A2D]'
                    : 'text-[#72767D] hover:text-[#2E3338] hover:bg-[#E3E5E8]'
                } ${isCreating ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <X size={18} />
              </motion.button>
            </div>

            <div className="p-6 space-y-4">
              {createdInvite ? (
                <div className="space-y-4">
                  <div>
                    <label className={`text-xs font-semibold block mb-2 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}>
                      초대 코드
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={createdInvite}
                        readOnly
                        className={`flex-1 rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm font-mono ${
                          isDark ? 'text-white' : 'text-[#2E3338]'
                        }`}
                      />
                      <motion.button
                        onClick={handleCopy}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        className={`p-2 rounded border ${borderColor} ${
                          isDark
                            ? 'text-[#B9BBBE] hover:text-white hover:bg-[#2A2A2D]'
                            : 'text-[#72767D] hover:text-[#2E3338] hover:bg-[#E3E5E8]'
                        }`}
                      >
                        {copied ? <Check size={18} /> : <Copy size={18} />}
                      </motion.button>
                    </div>
                  </div>
                  <div>
                    <label className={`text-xs font-semibold block mb-2 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}>
                      초대 링크
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={inviteUrl}
                        readOnly
                        className={`flex-1 rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm ${
                          isDark ? 'text-white' : 'text-[#2E3338]'
                        }`}
                      />
                      <motion.button
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(inviteUrl);
                            toast.success('초대 링크가 복사되었습니다!');
                          } catch (error) {
                            toast.error('복사에 실패했습니다.');
                          }
                        }}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        className={`p-2 rounded border ${borderColor} ${
                          isDark
                            ? 'text-[#B9BBBE] hover:text-white hover:bg-[#2A2A2D]'
                            : 'text-[#72767D] hover:text-[#2E3338] hover:bg-[#E3E5E8]'
                        }`}
                      >
                        <Copy size={18} />
                      </motion.button>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={handleClose}
                      className={`px-4 py-2 rounded-md text-sm font-medium border ${borderColor} ${
                        isDark
                          ? 'text-white hover:bg-white/5'
                          : 'text-[#2E3338] hover:bg-[#E3E5E8]'
                      }`}
                    >
                      닫기
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <label className={`text-xs font-semibold block mb-2 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}>
                      만료 기간 (일)
                    </label>
                    <input
                      type="number"
                      value={expiresInDays || ''}
                      onChange={(e) => setExpiresInDays(e.target.value ? parseInt(e.target.value) : null)}
                      min="1"
                      placeholder="무제한 (비워두기)"
                      disabled={isCreating}
                      className={`w-full rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
                        isDark
                          ? 'text-white placeholder:text-[#B9BBBE]'
                          : 'text-[#2E3338] placeholder:text-[#72767D]'
                      } ${isCreating ? 'opacity-50 cursor-not-allowed' : ''}`}
                    />
                    <p className={`text-xs mt-1 ${isDark ? 'text-[#80848E]' : 'text-[#72767D]'}`}>
                      비워두면 만료되지 않습니다
                    </p>
                  </div>

                  <div>
                    <label className={`text-xs font-semibold block mb-2 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}>
                      최대 사용 횟수
                    </label>
                    <input
                      type="number"
                      value={maxUses || ''}
                      onChange={(e) => setMaxUses(e.target.value ? parseInt(e.target.value) : null)}
                      min="1"
                      placeholder="무제한 (비워두기)"
                      disabled={isCreating}
                      className={`w-full rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
                        isDark
                          ? 'text-white placeholder:text-[#B9BBBE]'
                          : 'text-[#2E3338] placeholder:text-[#72767D]'
                      } ${isCreating ? 'opacity-50 cursor-not-allowed' : ''}`}
                    />
                    <p className={`text-xs mt-1 ${isDark ? 'text-[#80848E]' : 'text-[#72767D]'}`}>
                      비워두면 사용 횟수 제한이 없습니다
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleClose}
                      disabled={isCreating}
                      className={`px-4 py-2 rounded-md text-sm font-medium border ${borderColor} ${
                        isDark
                          ? 'text-white hover:bg-white/5'
                          : 'text-[#2E3338] hover:bg-[#E3E5E8]'
                      } ${isCreating ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      취소
                    </button>
                    <button
                      onClick={handleCreate}
                      disabled={isCreating}
                      className={`px-4 py-2 rounded-md text-sm font-semibold transition-colors ${
                        isCreating
                          ? 'bg-[#5865F2]/50 text-white cursor-not-allowed'
                          : 'bg-[#5865F2] text-white hover:bg-[#4752C4]'
                      }`}
                    >
                      {isCreating ? '생성 중...' : '초대 코드 생성'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default CreateInviteModal;


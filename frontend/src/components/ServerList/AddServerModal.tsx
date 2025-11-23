import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useServerStore } from '../../store/serverStore';
import { toast } from 'sonner';

interface AddServerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const AddServerModal = ({ isOpen, onClose }: AddServerModalProps) => {
  const { isDark } = useThemeStore();
  const { createServer } = useServerStore();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const bgColor = isDark ? 'bg-[#1E1F22]' : 'bg-[#F2F3F5]';
  const cardBg = isDark ? 'bg-[#232428]' : 'bg-white';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const inputBg = isDark ? 'bg-[#1E1F22]' : 'bg-white';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name.trim()) {
      toast.error('서버 이름을 입력해주세요.');
      return;
    }

    setIsCreating(true);
    const { data, error } = await createServer(name, description);

    if (error) {
      let errorMessage = '서버 생성에 실패했습니다.';
      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (typeof error === 'object' && error !== null) {
        const err = error as { message?: string; code?: string; details?: string };
        errorMessage = err.message || err.details || errorMessage;
        if (err.code) {
          console.error('Server creation error code:', err.code);
        }
      }
      toast.error('서버 생성 실패', {
        description: errorMessage,
      });
      setIsCreating(false);
      return;
    }

    toast.success('서버가 생성되었습니다!', {
      description: `${data?.name} 서버에 참여했습니다.`,
    });

    setName('');
    setDescription('');
    setIsCreating(false);
    onClose();
  };

  const handleClose = () => {
    if (isCreating) return;
    setName('');
    setDescription('');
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
              <h2 className={`text-xl font-semibold ${textColor}`}>서버 만들기</h2>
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

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label
                  className={`text-xs font-semibold block mb-2 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}
                >
                  서버 이름 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  disabled={isCreating}
                  required
                  className={`w-full rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
                    isDark
                      ? 'text-white placeholder:text-[#B9BBBE]'
                      : 'text-[#2E3338] placeholder:text-[#72767D]'
                  } ${isCreating ? 'opacity-50 cursor-not-allowed' : ''}`}
                  placeholder="서버 이름을 입력하세요"
                />
                <p className={`text-xs mt-1 ${isDark ? 'text-[#80848E]' : 'text-[#72767D]'}`}>
                  {name.length}/100
                </p>
              </div>

              <div>
                <label
                  className={`text-xs font-semibold block mb-2 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}
                >
                  서버 설명 (선택사항)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  maxLength={500}
                  disabled={isCreating}
                  className={`w-full rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
                    isDark
                      ? 'text-white placeholder:text-[#B9BBBE]'
                      : 'text-[#2E3338] placeholder:text-[#72767D]'
                  } ${isCreating ? 'opacity-50 cursor-not-allowed' : ''}`}
                  placeholder="서버에 대한 간단한 설명을 입력하세요"
                />
                <p className={`text-xs mt-1 ${isDark ? 'text-[#80848E]' : 'text-[#72767D]'}`}>
                  {description.length}/500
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
                  type="submit"
                  disabled={isCreating || !name.trim()}
                  className={`px-4 py-2 rounded-md text-sm font-semibold transition-colors ${
                    isCreating || !name.trim()
                      ? 'bg-[#5865F2]/50 text-white cursor-not-allowed'
                      : 'bg-[#5865F2] text-white hover:bg-[#4752C4]'
                  }`}
                >
                  {isCreating ? '생성 중...' : '서버 만들기'}
                </button>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default AddServerModal;


import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, UserPlus, Copy, Check, Trash2, LogOut } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useServerStore, ServerInvite } from '../../store/serverStore';
import { useChannelStore } from '../../store/channelStore';
import { useAuth } from '../../hooks/useAuth';
import { toast } from 'sonner';
import { supabase } from '../../utils/supabase';
import CreateInviteModal from '../ServerList/CreateInviteModal';

interface ServerSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ServerSettingsModal = ({ isOpen, onClose }: ServerSettingsModalProps) => {
  const { isDark } = useThemeStore();
  const { servers, fetchServers, fetchInvites, deleteInvite, leaveServer, deleteServer } = useServerStore();
  const { selectedServerId, setSelectedServer } = useChannelStore();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [invites, setInvites] = useState<ServerInvite[]>([]);
  const [isLoadingInvites, setIsLoadingInvites] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const selectedServer = servers.find(s => s.id === selectedServerId);
  const isOwner = selectedServer && user && selectedServer.owner_id === user.id;

  useEffect(() => {
    if (selectedServer) {
      setName(selectedServer.name || '');
      setDescription(selectedServer.description || '');
    }
  }, [selectedServer]);

  useEffect(() => {
    const loadInvites = async () => {
      if (!selectedServerId || !isOpen) return;
      
      setIsLoadingInvites(true);
      const { data, error } = await fetchInvites(selectedServerId);
      if (error) {
        console.error('Failed to load invites:', error);
      } else {
        setInvites(data || []);
      }
      setIsLoadingInvites(false);
    };

    loadInvites();
  }, [selectedServerId, isOpen, fetchInvites]);

  const bgColor = isDark ? 'bg-[#1E1F22]' : 'bg-[#F2F3F5]';
  const cardBg = isDark ? 'bg-[#232428]' : 'bg-white';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const inputBg = isDark ? 'bg-[#1E1F22]' : 'bg-white';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedServerId || !selectedServer) {
      toast.error('서버를 선택해주세요.');
      return;
    }

    const trimmedName = name.trim();
    if (trimmedName.length < 1 || trimmedName.length > 100) {
      toast.error('서버 이름은 1자 이상 100자 이하로 입력해주세요.');
      return;
    }

    setIsSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error('로그인이 필요합니다.');
        setIsSaving(false);
        return;
      }

      // 서버 소유자만 수정 가능
      if (selectedServer.owner_id !== user.id) {
        toast.error('서버 소유자만 설정을 변경할 수 있습니다.');
        setIsSaving(false);
        return;
      }

      const { error } = await supabase
        .from('servers')
        .update({
          name: trimmedName,
          description: description.trim() || null,
        })
        .eq('id', selectedServerId)
        .eq('owner_id', user.id);

      if (error) {
        console.error('Server update error:', error);
        toast.error('서버 설정 업데이트에 실패했습니다.', {
          description: error.message,
        });
        setIsSaving(false);
        return;
      }

      toast.success('서버 설정이 업데이트되었습니다!');
      await fetchServers();
      setIsSaving(false);
      onClose();
    } catch (error) {
      console.error('Failed to update server:', error);
      toast.error('서버 설정 업데이트 중 오류가 발생했습니다.');
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    if (isSaving) return;
    if (selectedServer) {
      setName(selectedServer.name || '');
      setDescription(selectedServer.description || '');
    }
    setInvites([]);
    setCopiedCode(null);
    onClose();
  };

  const handleCopyInvite = async (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    e.preventDefault();
    
    const inviteUrl = `${window.location.origin}/invite/${code}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedCode(code);
      toast.success('초대 링크가 복사되었습니다!');
      setTimeout(() => setCopiedCode(null), 2000);
    } catch (error) {
      toast.error('복사에 실패했습니다.');
    }
  };

  const handleDeleteInvite = async (e: React.MouseEvent, inviteId: string) => {
    e.stopPropagation();
    e.preventDefault();
    
    if (!confirm('이 초대 코드를 삭제하시겠습니까?')) return;

    const { error } = await deleteInvite(inviteId);
    if (error) {
      toast.error('초대 코드 삭제에 실패했습니다.');
    } else {
      toast.success('초대 코드가 삭제되었습니다.');
      // 목록 새로고침
      if (selectedServerId) {
        const { data } = await fetchInvites(selectedServerId);
        setInvites(data || []);
      }
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '만료 없음';
    const date = new Date(dateString);
    const now = new Date();
    if (date < now) return '만료됨';
    return date.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
  };

  const isExpired = (invite: ServerInvite) => {
    if (!invite.expires_at) return false;
    return new Date(invite.expires_at) < new Date();
  };

  const isMaxUsesReached = (invite: ServerInvite) => {
    if (!invite.max_uses) return false;
    return invite.uses >= invite.max_uses;
  };

  const handleLeaveServer = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    if (!selectedServerId || !selectedServer) return;

    const serverName = selectedServer.name || '이 서버';
    if (!confirm(`정말로 ${serverName}에서 탈퇴하시겠습니까?`)) {
      return;
    }

    setIsLeaving(true);
    const { error } = await leaveServer(selectedServerId);
    
    if (error) {
      toast.error('서버 탈퇴에 실패했습니다.', {
        description: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
      });
      setIsLeaving(false);
      return;
    }

    toast.success('서버에서 탈퇴했습니다.');
    setSelectedServer(null);
    setIsLeaving(false);
    onClose();
  };

  const handleDeleteServer = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    if (!selectedServerId || !selectedServer) return;

    const serverName = selectedServer.name || '이 서버';
    if (!confirm(`정말로 ${serverName}를 삭제하시겠습니까?\n\n이 작업은 되돌릴 수 없으며, 서버의 모든 데이터가 삭제됩니다.`)) {
      return;
    }

    setIsDeleting(true);
    const { error } = await deleteServer(selectedServerId);
    
    if (error) {
      toast.error('서버 삭제에 실패했습니다.', {
        description: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
      });
      setIsDeleting(false);
      return;
    }

    toast.success('서버가 삭제되었습니다.');
    setSelectedServer(null);
    setIsDeleting(false);
    onClose();
  };

  if (!selectedServer) {
    return null;
  }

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
              <h2 className={`text-xl font-semibold ${textColor}`}>서버 설정</h2>
              <motion.button
                onClick={handleClose}
                disabled={isSaving}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                className={`w-8 h-8 rounded flex items-center justify-center transition-colors duration-300 ${
                  isDark
                    ? 'text-[#B9BBBE] hover:text-white hover:bg-[#2A2A2D]'
                    : 'text-[#72767D] hover:text-[#2E3338] hover:bg-[#E3E5E8]'
                } ${isSaving ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <X size={18} />
              </motion.button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {isOwner ? (
                <>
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
                      disabled={isSaving || isLeaving}
                      required
                      className={`w-full rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
                        isDark
                          ? 'text-white placeholder:text-[#B9BBBE]'
                          : 'text-[#2E3338] placeholder:text-[#72767D]'
                      } ${isSaving || isLeaving ? 'opacity-50 cursor-not-allowed' : ''}`}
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
                      disabled={isSaving || isLeaving}
                      className={`w-full rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
                        isDark
                          ? 'text-white placeholder:text-[#B9BBBE]'
                          : 'text-[#2E3338] placeholder:text-[#72767D]'
                      } ${isSaving || isLeaving ? 'opacity-50 cursor-not-allowed' : ''}`}
                      placeholder="서버에 대한 간단한 설명을 입력하세요"
                    />
                    <p className={`text-xs mt-1 ${isDark ? 'text-[#80848E]' : 'text-[#72767D]'}`}>
                      {description.length}/500
                    </p>
                  </div>
                </>
              ) : (
                <div className={`p-4 rounded-md ${isDark ? 'bg-[#1E1F22]' : 'bg-[#F2F3F5]'}`}>
                  <h3 className={`text-sm font-semibold mb-2 ${textColor}`}>
                    {selectedServer?.name || '서버'}
                  </h3>
                  {selectedServer?.description && (
                    <p className={`text-sm ${isDark ? 'text-[#B9BBBE]' : 'text-[#72767D]'}`}>
                      {selectedServer.description}
                    </p>
                  )}
                  <p className={`text-xs mt-2 ${isDark ? 'text-[#80848E]' : 'text-[#72767D]'}`}>
                    서버 설정은 서버 소유자만 변경할 수 있습니다.
                  </p>
                </div>
              )}

              <div className="border-t pt-4 mt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className={`text-sm font-semibold ${textColor}`}>초대 코드</h3>
                  <button
                    type="button"
                    onClick={() => setIsInviteModalOpen(true)}
                    disabled={isSaving}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium border ${borderColor} ${
                      isDark
                        ? 'text-white hover:bg-white/5'
                        : 'text-[#2E3338] hover:bg-[#E3E5E8]'
                    } ${isSaving ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <UserPlus size={14} />
                    새로 만들기
                  </button>
                </div>

                {isLoadingInvites ? (
                  <div className={`text-center py-4 ${isDark ? 'text-[#B9BBBE]' : 'text-[#72767D]'}`}>
                    로딩 중...
                  </div>
                ) : invites.length === 0 ? (
                  <div className={`text-center py-4 ${isDark ? 'text-[#80848E]' : 'text-[#72767D]'}`}>
                    생성된 초대 코드가 없습니다.
                  </div>
                ) : (
                  <div 
                    className="space-y-2 max-h-[300px] overflow-y-auto"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {invites.map((invite) => {
                      const inviteUrl = `${window.location.origin}/invite/${invite.code}`;
                      const expired = isExpired(invite);
                      const maxUsesReached = isMaxUsesReached(invite);
                      const isCopied = copiedCode === invite.code;

                      return (
                        <div
                          key={invite.id}
                          className={`p-3 rounded-md border ${borderColor} ${
                            isDark ? 'bg-[#1E1F22]' : 'bg-[#F2F3F5]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <code className={`text-xs font-mono ${isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]'}`}>
                                  {invite.code}
                                </code>
                                {(expired || maxUsesReached) && (
                                  <span className={`text-xs px-1.5 py-0.5 rounded ${
                                    expired
                                      ? 'bg-red-500/20 text-red-400'
                                      : 'bg-yellow-500/20 text-yellow-400'
                                  }`}>
                                    {expired ? '만료됨' : '사용 완료'}
                                  </span>
                                )}
                              </div>
                              <div className={`text-xs space-y-0.5 ${isDark ? 'text-[#80848E]' : 'text-[#72767D]'}`}>
                                <div>만료: {formatDate(invite.expires_at)}</div>
                                <div>
                                  사용: {invite.uses}
                                  {invite.max_uses ? ` / ${invite.max_uses}` : ' / 무제한'}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <motion.button
                                type="button"
                                onClick={(e) => handleCopyInvite(e, invite.code)}
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                className={`p-1.5 rounded transition-colors ${
                                  isDark
                                    ? 'hover:bg-[#2A2A2D] text-[#B9BBBE] hover:text-white'
                                    : 'hover:bg-[#E3E5E8] text-[#72767D] hover:text-[#2E3338]'
                                }`}
                                title="링크 복사"
                              >
                                {isCopied ? <Check size={14} /> : <Copy size={14} />}
                              </motion.button>
                              <motion.button
                                type="button"
                                onClick={(e) => handleDeleteInvite(e, invite.id)}
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                className={`p-1.5 rounded transition-colors ${
                                  isDark
                                    ? 'hover:bg-red-500/20 text-[#B9BBBE] hover:text-red-400'
                                    : 'hover:bg-red-50 text-[#72767D] hover:text-red-600'
                                }`}
                                title="삭제"
                              >
                                <Trash2 size={14} />
                              </motion.button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 위험한 작업 섹션 - 소유자와 일반 멤버 모두 */}
              <div className="border-t pt-4 mt-4">
                <div className={`p-4 rounded-md ${isDark ? 'bg-red-500/10 border border-red-500/20' : 'bg-red-50 border border-red-200'}`}>
                  <h3 className={`text-sm font-semibold mb-2 ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                    위험한 작업
                  </h3>
                  {isOwner ? (
                    <>
                      <p className={`text-xs mb-3 ${isDark ? 'text-[#B9BBBE]' : 'text-[#72767D]'}`}>
                        서버를 삭제하면 모든 데이터가 영구적으로 삭제되며 되돌릴 수 없습니다.
                      </p>
                      <button
                        type="button"
                        onClick={handleDeleteServer}
                        disabled={isDeleting || isSaving || isLeaving}
                        className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium transition-colors ${
                          isDark
                            ? 'bg-red-500 text-white hover:bg-red-600 border border-red-600'
                            : 'bg-red-500 text-white hover:bg-red-600 border border-red-600'
                        } ${isDeleting || isSaving || isLeaving ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <Trash2 size={16} />
                        {isDeleting ? '삭제 중...' : '서버 삭제하기'}
                      </button>
                    </>
                  ) : (
                    <>
                      <p className={`text-xs mb-3 ${isDark ? 'text-[#B9BBBE]' : 'text-[#72767D]'}`}>
                        서버에서 나가면 다시 초대받기 전까지 접근할 수 없습니다.
                      </p>
                      <button
                        type="button"
                        onClick={handleLeaveServer}
                        disabled={isLeaving || isSaving}
                        className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium transition-colors ${
                          isDark
                            ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30'
                            : 'bg-red-500 text-white hover:bg-red-600 border border-red-600'
                        } ${isLeaving || isSaving ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <LogOut size={16} />
                        {isLeaving ? '탈퇴 중...' : '서버 나가기'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSaving || isLeaving || isDeleting}
                  className={`px-4 py-2 rounded-md text-sm font-medium border ${borderColor} ${
                    isDark
                      ? 'text-white hover:bg-white/5'
                      : 'text-[#2E3338] hover:bg-[#E3E5E8]'
                  } ${isSaving || isLeaving ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  취소
                </button>
                {isOwner && (
                  <button
                    type="submit"
                    disabled={isSaving || !name.trim() || isLeaving || isDeleting}
                    className={`px-4 py-2 rounded-md text-sm font-semibold transition-colors ${
                      isSaving || !name.trim() || isLeaving
                        ? 'bg-[#5865F2]/50 text-white cursor-not-allowed'
                        : 'bg-[#5865F2] text-white hover:bg-[#4752C4]'
                    }`}
                  >
                    {isSaving ? '저장 중...' : '저장'}
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        </>
      )}
      <CreateInviteModal
        isOpen={isInviteModalOpen}
        onClose={async () => {
          setIsInviteModalOpen(false);
          // 초대 코드 생성 후 목록 새로고침
          if (selectedServerId) {
            const { data } = await fetchInvites(selectedServerId);
            setInvites(data || []);
          }
        }}
      />
    </AnimatePresence>
  );
};

export default ServerSettingsModal;


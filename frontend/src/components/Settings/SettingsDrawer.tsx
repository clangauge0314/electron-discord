import { useState, useEffect, useMemo, type ChangeEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useUIStore } from '../../store/uiStore';
import { useAuth, type UserStatus } from '../../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import ProfileCard from './ProfileCard';
import ProfileEditForm from './ProfileEditForm';
import LogoutButton from './LogoutButton';

const SettingsDrawer = () => {
  const { isDark } = useThemeStore();
  const { isSettingsOpen, setIsSettingsOpen } = useUIStore();
  const { signOut, user, profile, presence, updateProfile, updateStatus } = useAuth();
  const navigate = useNavigate();

  const fallbackUsername = useMemo(
    () => user?.user_metadata?.username || user?.email?.split('@')[0] || 'User',
    [user]
  );
  const resolvedUsername = useMemo(
    () => profile?.username || fallbackUsername,
    [profile?.username, fallbackUsername]
  );
  const resolvedDisplayName = useMemo(
    () => profile?.display_name?.trim() || resolvedUsername,
    [profile?.display_name, resolvedUsername]
  );

  const displayName = resolvedDisplayName;
  const avatar = profile?.avatar_url || user?.user_metadata?.avatar_url;
  const discriminator = profile?.discriminator || '0000';
  const bio = profile?.bio;
  const status = presence?.status || 'offline';

  const baseValues = useMemo(
    () => ({
      displayName: resolvedDisplayName,
      username: resolvedUsername,
      bio: profile?.bio || '',
      status,
    }),
    [resolvedDisplayName, resolvedUsername, profile?.bio, status]
  );

  const [formValues, setFormValues] = useState(baseValues);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setFormValues(baseValues);
  }, [baseValues]);

  const isDifferent = useMemo(() => {
    return (
      formValues.displayName !== baseValues.displayName ||
      formValues.username !== baseValues.username ||
      formValues.bio !== baseValues.bio ||
      formValues.status !== baseValues.status
    );
  }, [formValues, baseValues]);

  const handleFieldChange =
    (field: 'displayName' | 'username' | 'bio') =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = event.target;
      setFormValues((prev) => ({ ...prev, [field]: value }));
    };

  const handleStatusChange = (status: UserStatus) => {
    setFormValues((prev) => ({ ...prev, status }));
  };

  const handleSaveProfile = async () => {
    if (!isDifferent || isSaving) return;
    const trimmedUsername = formValues.username.trim();

    if (trimmedUsername.length < 2 || trimmedUsername.length > 32) {
      toast.error('사용자 이름은 2자 이상 32자 이하로 입력해주세요.');
      return;
    }

    const trimmedDisplayName = formValues.displayName.trim();
    const trimmedBio = formValues.bio.trim();

    setIsSaving(true);
    try {
      const { error } = await updateProfile({
        username: trimmedUsername,
        display_name: trimmedDisplayName || trimmedUsername,
        bio: trimmedBio || null,
      });

      if (error) {
        throw error;
      }

      if (formValues.status !== status) {
        const { error: statusError } = await updateStatus(formValues.status);
        if (statusError) {
          throw statusError;
        }
      }

      toast.success('프로필이 업데이트되었습니다.');
    } catch (err) {
      const description = err instanceof Error ? err.message : '잠시 후 다시 시도해주세요.';
      toast.error('프로필 업데이트에 실패했습니다.', {
        description,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetProfile = () => {
    setFormValues(baseValues);
  };

  const handleLogout = async () => {
    const { error } = await signOut();

    if (error) {
      toast.error('로그아웃 실패', {
        description: error instanceof Error ? error.message : '오류가 발생했습니다.',
      });
      return;
    }

    toast.success('로그아웃 성공', {
      description: '다음에 또 만나요!',
    });

    setIsSettingsOpen(false);
    navigate('/login');
  };

  const bgColor = isDark ? 'bg-[#1E1F22]' : 'bg-[#F2F3F5]';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  return (
    <AnimatePresence>
      {isSettingsOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/50 z-40"
            onClick={() => setIsSettingsOpen(false)}
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className={`fixed right-0 top-0 bottom-0 w-[320px] ${bgColor} ${borderColor} border-l shadow-2xl z-50 flex flex-col`}
          >
            <div className={`h-12 px-4 flex items-center justify-between ${borderColor} border-b`}>
              <h2 className={`text-base font-semibold ${textColor}`}>사용자 설정</h2>
              <motion.button
                onClick={() => setIsSettingsOpen(false)}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                className={`w-8 h-8 rounded flex items-center justify-center transition-colors duration-300 ${
                  isDark ? 'text-[#B9BBBE] hover:text-white hover:bg-[#2A2A2D]' : 'text-[#72767D] hover:text-[#2E3338] hover:bg-[#E3E5E8]'
                }`}
              >
                <X size={18} />
              </motion.button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <ProfileCard
                displayName={displayName}
                discriminator={discriminator}
                avatar={avatar}
                bio={bio}
                status={status}
                lastSeen={presence?.last_seen || null}
              />

              <ProfileEditForm
                formValues={formValues}
                isDifferent={isDifferent}
                isSaving={isSaving}
                onFieldChange={handleFieldChange}
                onStatusChange={handleStatusChange}
                onSave={handleSaveProfile}
                onReset={handleResetProfile}
              />

              <LogoutButton onLogout={handleLogout} />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default SettingsDrawer;


import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useUIStore } from '../../store/uiStore';
import { usePresenceStore } from '../../store/presenceStore';
import { supabase } from '../../utils/supabase';
import ProfileCard from '../Settings/ProfileCard';

const ProfileModal = () => {
  const { isDark } = useThemeStore();
  const { selectedProfileUserId, setSelectedProfileUserId } = useUIStore();
  const { userStatuses } = usePresenceStore();
  const [profile, setProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  const userId = selectedProfileUserId;
  const isOpen = userId !== null;

  useEffect(() => {
    const fetchProfile = async () => {
      if (!userId) {
        setProfile(null);
        return;
      }

      setIsLoading(true);
      try {
        // 프로필 정보 가져오기
        const { data: profileData, error: profileError } = await supabase
          .from('user_profiles')
          .select('*')
          .eq('id', userId)
          .single();

        if (profileError) throw profileError;

        setProfile(profileData);
      } catch (error) {
        console.error('Failed to fetch profile:', error);
        setProfile(null);
      } finally {
        setIsLoading(false);
      }
    };

    if (isOpen) {
      fetchProfile();
    }
  }, [userId, isOpen]);

  const handleClose = () => {
    setSelectedProfileUserId(null);
  };

  const cardBg = isDark ? 'bg-[#2B2D31]' : 'bg-white';
  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';

  if (!isOpen) return null;

  const displayName = profile?.display_name || profile?.username || 'Unknown';
  const discriminator = profile?.discriminator || '0000';
  const avatar = profile?.avatar_url;
  const bio = profile?.bio;
  const presenceData = userId ? userStatuses.get(userId) : null;
  const status = presenceData?.status || 'offline';
  const lastSeen = presenceData?.lastSeen;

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
            className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-[400px] ${cardBg} rounded-lg shadow-2xl z-50`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-6 py-4 border-b ${borderColor} flex items-center justify-between`}>
              <h2 className={`text-xl font-semibold ${textColor}`}>프로필</h2>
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

            <div className="p-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-6 h-6 border-2 border-[#3C3F44] border-t-[#5865F2] rounded-full animate-spin" />
                </div>
              ) : profile ? (
                <ProfileCard
                  displayName={displayName}
                  discriminator={discriminator}
                  avatar={avatar}
                  bio={bio}
                  status={status}
                  lastSeen={lastSeen}
                />
              ) : (
                <div className="flex items-center justify-center py-8">
                  <p className={`text-sm ${isDark ? 'text-[#96989D]' : 'text-[#72767D]'}`}>
                    프로필을 불러올 수 없습니다
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ProfileModal;


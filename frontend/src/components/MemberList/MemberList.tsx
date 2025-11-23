import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useThemeStore } from '../../store/themeStore';
import { useChannelStore } from '../../store/channelStore';
import { useAuth } from '../../hooks/useAuth';
import { usePresenceStore } from '../../store/presenceStore';
import { supabase } from '../../utils/supabase';
import MemberItem from './MemberItem';
import ProfileModal from './ProfileModal';

interface Member {
  id: string;
  name: string;
  status?: 'online' | 'offline' | 'idle' | 'dnd';
  username?: string;
  display_name?: string;
  avatar_url?: string | null;
}

const MemberList = () => {
  const { isDark } = useThemeStore();
  const { selectedServerId } = useChannelStore();
  const { user, profile: currentUserProfile } = useAuth();
  const { userStatuses, getPresence } = usePresenceStore();
  const [members, setMembers] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const fetchMembers = async () => {
      if (!selectedServerId) {
        setMembers([]);
        return;
      }

      setIsLoading(true);
      try {
        // 1. server_members 테이블에서 해당 서버의 멤버 user_id 목록 가져오기
        const { data: serverMembers, error: membersError } = await supabase
          .from('server_members')
          .select('user_id')
          .eq('server_id', selectedServerId);

        if (membersError) throw membersError;

        if (!serverMembers || serverMembers.length === 0) {
          setMembers([]);
          setIsLoading(false);
          return;
        }

        // 2. user_id 목록 추출
        const userIds = serverMembers.map((sm) => sm.user_id);

        // 3. user_profiles 테이블에서 프로필 정보 가져오기
        const { data: profilesData, error: profilesError } = await supabase
          .from('user_profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', userIds);

        if (profilesError) throw profilesError;

        // 4. Socket.io에서 실시간 상태 가져오기
        await getPresence(userIds);

        // 5. 데이터 변환
        const membersList: Member[] = (profilesData || []).map((profile) => {
          const presenceData = userStatuses.get(profile.id);
          return {
            id: profile.id,
            name: profile.display_name || profile.username || 'Unknown',
            status: presenceData?.status || 'offline',
            username: profile.username,
            display_name: profile.display_name,
            avatar_url: profile.avatar_url,
          };
        });

        // 6. 현재 사용자도 포함
        if (user && currentUserProfile) {
          const currentUserPresence = userStatuses.get(user.id);
          const currentUser: Member = {
            id: user.id,
            name: currentUserProfile.display_name || currentUserProfile.username || 'Unknown',
            status: currentUserPresence?.status || 'offline',
            username: currentUserProfile.username,
            display_name: currentUserProfile.display_name,
            avatar_url: currentUserProfile.avatar_url,
          };

          // 이미 목록에 있으면 제외하고 맨 위에 추가
          const filteredMembers = membersList.filter(m => m.id !== user.id);
          setMembers([currentUser, ...filteredMembers]);
        } else {
          setMembers(membersList);
        }
      } catch (error) {
        console.error('Failed to fetch members:', error);
        setMembers([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMembers();
  }, [selectedServerId, user, currentUserProfile, getPresence]);

  // 실시간 상태 업데이트 반영
  useEffect(() => {
    if (!selectedServerId) return;

    // userStatuses가 변경될 때마다 멤버 상태 업데이트
    setMembers(prev => prev.map(member => {
      const presenceData = userStatuses.get(member.id);
      if (presenceData) {
        return { ...member, status: presenceData.status };
      }
      return member;
    }));
  }, [userStatuses, selectedServerId]);

  const headerColor = isDark ? 'text-[#8E9297]' : 'text-[#72767D]';

  // 서버가 선택되지 않았을 때
  if (!selectedServerId) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className={`text-sm ${headerColor}`}>서버를 선택해주세요</p>
      </div>
    );
  }

  // 로딩 중
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className={`w-6 h-6 border-2 ${isDark ? 'border-[#3C3F44]' : 'border-[#E3E5E8]'} border-t-[#5865F2] rounded-full animate-spin`} />
      </div>
    );
  }

  // 멤버가 없을 때
  if (members.length === 0) {
    return (
      <div>
        <div className={`py-4 px-2 pt-4 text-xs font-semibold ${headerColor} uppercase transition-colors duration-300`}>
          멤버 — 0
        </div>
        <div className="flex items-center justify-center py-8">
          <p className={`text-sm ${headerColor}`}>멤버가 없습니다</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className={`py-4 px-2 pt-4 text-xs font-semibold ${headerColor} uppercase transition-colors duration-300`}>
        멤버 — {members.length}
      </div>
      <div className="flex flex-col gap-0.5">
        {members.map((member) => (
          <div key={member.id}>
            <MemberItem member={member} isCurrentUser={member.id === user?.id} />
          </div>
        ))}
      </div>
      <ProfileModal />
    </div>
  );
};

export default MemberList;

import { useThemeStore } from '../../store/themeStore';
import { type UserStatus } from '../../hooks/useAuth';

const statusLabelMap: Record<UserStatus, string> = {
  online: '온라인',
  idle: '자리 비움',
  dnd: '방해 금지',
  invisible: '오프라인 표시',
  offline: '오프라인',
};

const statusColorMap: Record<UserStatus, string> = {
  online: 'bg-[#23A55A]',
  idle: 'bg-[#F0B232]',
  dnd: 'bg-[#F23F43]',
  invisible: 'bg-[#80848E]',
  offline: 'bg-[#80848E]',
};

interface ProfileCardProps {
  displayName: string;
  discriminator: string;
  avatar?: string | null;
  bio?: string | null;
  status: UserStatus;
  lastSeen?: string | null;
}

const ProfileCard = ({ displayName, discriminator, avatar, bio, status, lastSeen }: ProfileCardProps) => {
  const { isDark } = useThemeStore();

  const textColor = isDark ? 'text-[#F2F3F5]' : 'text-[#2E3338]';
  const formattedLastSeen = lastSeen ? new Date(lastSeen).toLocaleString() : null;

  return (
    <div className={`p-4 rounded-lg ${isDark ? 'bg-[#232428]' : 'bg-white'} mb-4`}>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 rounded-full bg-[#5865F2] flex items-center justify-center text-white text-lg font-bold shrink-0">
          {avatar ? (
            <img src={avatar} alt={displayName} className="w-full h-full rounded-full" />
          ) : (
            <span>{displayName[0]?.toUpperCase() || 'U'}</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className={`text-base font-semibold ${textColor} overflow-hidden text-ellipsis whitespace-nowrap`}>
            {displayName}
          </div>
          <div className={`text-sm ${isDark ? 'text-[#B9BBBE]' : 'text-[#72767D]'}`}>
            #{discriminator}
          </div>
        </div>
      </div>

      {bio && (
        <p className={`text-sm mt-2 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}>
          {bio}
        </p>
      )}

      <div className="mt-3 flex flex-col gap-1">
        <div className={`text-xs ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}>
          상태
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className={`w-3 h-3 rounded-full ${statusColorMap[status]}`} />
          <span className={isDark ? 'text-white' : 'text-[#2E3338]'}>
            {statusLabelMap[status]}
          </span>
        </div>
        {formattedLastSeen && (
          <div className={`text-xs ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}>
            마지막 활동: {formattedLastSeen}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfileCard;


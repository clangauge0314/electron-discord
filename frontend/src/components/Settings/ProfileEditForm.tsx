import { type ChangeEvent } from 'react';
import { useThemeStore } from '../../store/themeStore';
import { type UserStatus } from '../../hooks/useAuth';
import StatusSelector from './StatusSelector';

interface ProfileEditFormProps {
  formValues: {
    displayName: string;
    username: string;
    bio: string;
    status: UserStatus;
  };
  isDifferent: boolean;
  isSaving: boolean;
  onFieldChange: (field: 'displayName' | 'username' | 'bio') => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onStatusChange: (status: UserStatus) => void;
  onSave: () => void;
  onReset: () => void;
}

const ProfileEditForm = ({
  formValues,
  isDifferent,
  isSaving,
  onFieldChange,
  onStatusChange,
  onSave,
  onReset,
}: ProfileEditFormProps) => {
  const { isDark } = useThemeStore();

  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const inputBg = isDark ? 'bg-[#1E1F22]' : 'bg-white';

  return (
    <div className={`p-4 rounded-lg ${isDark ? 'bg-[#232428]' : 'bg-white'} space-y-4`}>
      <div>
        <label
          className={`text-xs font-semibold block mb-1 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}
        >
          표시 이름
        </label>
        <input
          type="text"
          value={formValues.displayName}
          onChange={onFieldChange('displayName')}
          maxLength={32}
          className={`w-full rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
            isDark ? 'text-white placeholder:text-[#B9BBBE]' : 'text-[#2E3338] placeholder:text-[#72767D]'
          }`}
          placeholder="표시 이름을 입력하세요"
        />
      </div>

      <div>
        <label
          className={`text-xs font-semibold block mb-1 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}
        >
          사용자 이름
        </label>
        <input
          type="text"
          value={formValues.username}
          onChange={onFieldChange('username')}
          maxLength={32}
          className={`w-full rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
            isDark ? 'text-white placeholder:text-[#B9BBBE]' : 'text-[#2E3338] placeholder:text-[#72767D]'
          }`}
          placeholder="사용자 이름"
        />
      </div>

      <div>
        <label
          className={`text-xs font-semibold block mb-1 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}
        >
          소개
        </label>
        <textarea
          value={formValues.bio}
          onChange={onFieldChange('bio')}
          rows={3}
          maxLength={190}
          className={`w-full rounded ${inputBg} border ${borderColor} px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#5865F2] ${
            isDark ? 'text-white placeholder:text-[#B9BBBE]' : 'text-[#2E3338] placeholder:text-[#72767D]'
          }`}
          placeholder="간단한 소개를 입력하세요"
        />
      </div>

      <StatusSelector
        currentStatus={formValues.status}
        onStatusChange={onStatusChange}
      />

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onReset}
          disabled={!isDifferent || isSaving}
          className={`px-3 py-2 rounded-md text-sm font-medium border ${borderColor} ${
            isDifferent && !isSaving
              ? isDark
                ? 'text-white hover:bg-white/5'
                : 'text-[#2E3338] hover:bg-[#E3E5E8]'
              : 'opacity-50 cursor-not-allowed'
          }`}
        >
          취소
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={!isDifferent || isSaving}
          className={`px-4 py-2 rounded-md text-sm font-semibold transition-colors ${
            isDifferent && !isSaving
              ? 'bg-[#5865F2] text-white hover:bg-[#4752C4]'
              : 'bg-[#5865F2]/50 text-white cursor-not-allowed'
          }`}
        >
          {isSaving ? '저장 중...' : '저장'}
        </button>
      </div>
    </div>
  );
};

export default ProfileEditForm;


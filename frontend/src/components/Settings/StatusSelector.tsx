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

interface StatusSelectorProps {
  currentStatus: UserStatus;
  onStatusChange: (status: UserStatus) => void;
}

const StatusSelector = ({ currentStatus, onStatusChange }: StatusSelectorProps) => {
  const { isDark } = useThemeStore();

  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const hoverBg = isDark ? 'hover:bg-white/5' : 'hover:bg-[#E3E5E8]';

  return (
    <div>
      <label
        className={`text-xs font-semibold block mb-2 ${isDark ? 'text-[#B9BBBE]' : 'text-[#4E5058]'}`}
      >
        상태 설정
      </label>
      <div className="flex flex-col gap-1">
        {Object.entries(statusLabelMap).map(([value, label]) => {
          const status = value as UserStatus;
          const isSelected = currentStatus === status;
          
          return (
            <button
              key={value}
              type="button"
              onClick={() => onStatusChange(status)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-left transition-colors ${
                isSelected
                  ? isDark
                    ? 'bg-white/10 border border-[#5865F2]'
                    : 'bg-[#5865F2]/10 border border-[#5865F2]'
                  : `${borderColor} border ${hoverBg}`
              } ${isDark ? 'text-white' : 'text-[#2E3338]'}`}
            >
              <span className={`w-3 h-3 rounded-full ${statusColorMap[status]} shrink-0`} />
              <span className="flex-1">{label}</span>
              {isSelected && (
                <span className={`text-xs ${isDark ? 'text-[#5865F2]' : 'text-[#5865F2]'}`}>
                  선택됨
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default StatusSelector;


import { useThemeStore } from '../../store/themeStore';
import { Eye, EyeOff } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface AuthInputProps {
  label: string;
  type: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder: string;
  icon?: LucideIcon;
  showPasswordToggle?: boolean;
  showPassword?: boolean;
  onTogglePassword?: () => void;
  required?: boolean;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  autoComplete?: string;
}

const AuthInput = ({
  label,
  type,
  value,
  onChange,
  placeholder,
  icon: Icon,
  showPasswordToggle,
  showPassword,
  onTogglePassword,
  required = false,
  maxLength,
  minLength,
  pattern,
  autoComplete,
}: AuthInputProps) => {
  const { isDark } = useThemeStore();

  return (
    <div>
      <label
        className={`block text-xs font-semibold mb-1.5 transition-colors duration-300 ${
          isDark ? 'text-[#B9BBBE]' : 'text-[#4F5660]'
        }`}
      >
        {label}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            size={18}
            className={`absolute left-3 top-1/2 -translate-y-1/2 transition-colors duration-300 ${
              isDark ? 'text-[#72767D]' : 'text-[#747F8D]'
            }`}
          />
        )}
        <input
          type={type}
          value={value}
          onChange={onChange}
          maxLength={maxLength}
          minLength={minLength}
          pattern={pattern}
          autoComplete={autoComplete}
          className={`w-full ${Icon ? 'pl-10' : 'px-3'} ${showPasswordToggle ? 'pr-10' : 'pr-3'} py-2.5 rounded transition-colors duration-300 ${
            isDark
              ? 'bg-[#202225] text-white border border-[#040405] focus:border-[#5865F2]'
              : 'bg-[#F7F8FA] text-[#060607] border border-[#E3E5E8] focus:border-[#5865F2]'
          } focus:outline-none`}
          placeholder={placeholder}
          required={required}
        />
        {showPasswordToggle && onTogglePassword && (
          <button
            type="button"
            onClick={onTogglePassword}
            className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors duration-300 ${
              isDark ? 'text-[#72767D] hover:text-[#B9BBBE]' : 'text-[#747F8D] hover:text-[#4F5660]'
            }`}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
    </div>
  );
};

export default AuthInput;


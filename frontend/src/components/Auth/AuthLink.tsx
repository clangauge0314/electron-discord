import { useThemeStore } from '../../store/themeStore';

interface AuthLinkProps {
  text: string;
  onClick: () => void;
}

const AuthLink = ({ text, onClick }: AuthLinkProps) => {
  const { isDark } = useThemeStore();

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={onClick}
        className={`text-sm transition-colors duration-300 ${
          isDark
            ? 'text-[#00AFF4] hover:text-[#00B8FF]'
            : 'text-[#00AFF4] hover:text-[#0099E6]'
        }`}
      >
        {text}
      </button>
    </div>
  );
};

export default AuthLink;


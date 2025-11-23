import { useThemeStore } from '../../store/themeStore';

interface AuthHeaderProps {
  title: string;
  description: string;
}

const AuthHeader = ({ title, description }: AuthHeaderProps) => {
  const { isDark } = useThemeStore();

  return (
    <div className="mb-8">
      <h1
        className={`text-2xl font-bold mb-2 transition-colors duration-300 ${
          isDark ? 'text-white' : 'text-[#060607]'
        }`}
      >
        {title}
      </h1>
      <p
        className={`text-sm transition-colors duration-300 ${
          isDark ? 'text-[#B9BBBE]' : 'text-[#747F8D]'
        }`}
      >
        {description}
      </p>
    </div>
  );
};

export default AuthHeader;


import { motion } from 'framer-motion';
import { LogOut } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';

interface LogoutButtonProps {
  onLogout: () => void;
}

const LogoutButton = ({ onLogout }: LogoutButtonProps) => {
  const { isDark } = useThemeStore();

  return (
    <motion.button
      onClick={onLogout}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className={`w-full p-3 rounded-lg flex items-center gap-3 transition-colors duration-300 ${
        isDark
          ? 'hover:bg-[#ED4245]/10 bg-[#ED4245]/10 text-[#ED4245]'
          : 'hover:bg-[#ED4245]/5 bg-[#ED4245]/5 text-[#ED4245]'
      }`}
    >
      <LogOut size={18} />
      <span className="font-semibold">로그아웃</span>
    </motion.button>
  );
};

export default LogoutButton;


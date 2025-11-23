import { motion } from 'framer-motion';
import { useThemeStore } from '../../store/themeStore';
import { Sun, Moon } from 'lucide-react';

const ThemeToggle = () => {
  const { isDark, setIsDark } = useThemeStore();

  return (
    <motion.button
      onClick={() => setIsDark(!isDark)}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className={`fixed bottom-4 right-4 z-50 w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-colors duration-300 cursor-pointer ${
        isDark
          ? 'bg-[#2B2D31] text-[#E8E8E8] hover:bg-[#3C3F44]'
          : 'bg-white text-[#2E3338] hover:bg-[#F0F0F0] border border-[#E3E5E8]'
      }`}
      title={isDark ? '라이트 모드' : '다크 모드'}
    >
      <motion.div
        animate={{ rotate: isDark ? 0 : 180 }}
        transition={{ duration: 0.3 }}
      >
        {isDark ? <Moon size={20} /> : <Sun size={20} />}
      </motion.div>
    </motion.button>
  );
};

export default ThemeToggle;


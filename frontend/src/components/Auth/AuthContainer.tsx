import { motion } from 'framer-motion';
import { useThemeStore } from '../../store/themeStore';

interface AuthContainerProps {
  children: React.ReactNode;
}

const AuthContainer = ({ children }: AuthContainerProps) => {
  const { isDark } = useThemeStore();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className={`flex items-center justify-center min-h-screen transition-colors duration-300 ${
        isDark ? 'bg-[#36393F]' : 'bg-[#F7F8FA]'
      }`}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, type: 'spring', stiffness: 200 }}
        className={`w-full max-w-md p-8 rounded-lg transition-colors duration-300 ${
          isDark
            ? 'bg-[#2F3136] border border-[#202225]'
            : 'bg-white border border-[#E3E5E8]'
        }`}
      >
        {children}
      </motion.div>
    </motion.div>
  );
};

export default AuthContainer;


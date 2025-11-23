import { motion } from 'framer-motion';
import { useThemeStore } from '../../store/themeStore';
import { Minus, Square, X } from 'lucide-react';

const TitleBar = () => {
  const { isDark } = useThemeStore();

  const handleMinimize = () => {
    (window as any).electronAPI?.minimize();
  };

  const handleMaximize = () => {
    (window as any).electronAPI?.maximize();
  };

  const handleClose = () => {
    (window as any).electronAPI?.close();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`h-8 flex items-center justify-between px-2 transition-colors duration-300 ${
        isDark
          ? 'bg-[#1E1F22] border-b border-[#3F4147]'
          : 'bg-[#F2F3F5] border-b border-[#E3E5E8]'
      }`}
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="flex items-center gap-2 px-2"
      >
        <span
          className={`text-xs font-semibold transition-colors duration-300 ${
            isDark ? 'text-[#96989D]' : 'text-[#2E3338]'
          }`}
        >
          Discord
        </span>
      </motion.div>

      <div className="flex items-center" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <motion.button
          whileHover={{ backgroundColor: isDark ? '#2A2A2D' : '#E3E5E8' }}
          whileTap={{ scale: 0.95 }}
          onClick={handleMinimize}
          className={`w-10 h-8 flex items-center justify-center transition-colors duration-300 ${
            isDark ? 'text-[#96989D] hover:text-white' : 'text-[#2E3338] hover:text-[#121214]'
          }`}
        >
          <Minus size={14} />
        </motion.button>

        <motion.button
          whileHover={{ backgroundColor: isDark ? '#2A2A2D' : '#E3E5E8' }}
          whileTap={{ scale: 0.95 }}
          onClick={handleMaximize}
          className={`w-10 h-8 flex items-center justify-center transition-colors duration-300 ${
            isDark ? 'text-[#96989D] hover:text-white' : 'text-[#2E3338] hover:text-[#121214]'
          }`}
        >
          <Square size={12} />
        </motion.button>

        <motion.button
          initial={{ backgroundColor: 'rgba(0, 0, 0, 0)' }}
          whileHover={{ backgroundColor: isDark ? '#ED4245' : '#FF5C5C' }}
          whileTap={{ scale: 0.95 }}
          onClick={handleClose}
          className={`w-10 h-8 flex items-center justify-center transition-colors duration-300 ${
            isDark 
              ? 'text-[#96989D] hover:text-white' 
              : 'text-[#5E6066] hover:text-white'
          }`}
        >
          <X size={14} />
        </motion.button>
      </div>
    </motion.div>
  );
};

export default TitleBar;


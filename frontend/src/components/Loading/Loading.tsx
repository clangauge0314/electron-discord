import { useEffect, useRef } from 'react';
import Lottie from 'lottie-react';
import { motion } from 'framer-motion';
import { useThemeStore } from '../../store/themeStore';
import loadingAnimation from '../../assets/loading.json';

interface LoadingProps {
  showRetryButton?: boolean;
  onRetry?: () => void;
}

const Loading = ({ showRetryButton = false, onRetry }: LoadingProps) => {
  const { isDark } = useThemeStore();
  const lottieRef = useRef<any>(null);

  useEffect(() => {
    if (lottieRef.current) {
      lottieRef.current.setSpeed(1);
    }
  }, []);

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className={`fixed inset-0 flex items-center justify-center transition-colors duration-300 ${
        isDark ? 'bg-[#121214]' : 'bg-white'
      }`}
    >
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, type: 'spring', stiffness: 200 }}
        className="flex flex-col items-center"
      >
        <div className="w-64 h-64">
          <Lottie
            lottieRef={lottieRef}
            animationData={loadingAnimation}
            loop={true}
            autoplay={true}
          />
        </div>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className={`text-2xl font-semibold -mt-2 transition-colors duration-300 ${
            isDark ? 'text-[#E8E8E8]' : 'text-[#2E3338]'
          }`}
        >
          로딩 중...
        </motion.p>
        {showRetryButton && (
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
            onClick={handleRetry}
            className={`mt-6 px-6 py-3 rounded-lg font-medium transition-all duration-300 ${
              isDark
                ? 'bg-[#5865F2] hover:bg-[#4752C4] text-white'
                : 'bg-[#5865F2] hover:bg-[#4752C4] text-white'
            } shadow-lg hover:shadow-xl active:scale-95`}
          >
            재접속 하기
          </motion.button>
        )}
      </motion.div>
    </motion.div>
  );
};

export default Loading;


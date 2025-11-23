import { motion } from 'framer-motion';

interface AuthButtonProps {
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  isLoading?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
}

const AuthButton = ({
  type = 'button',
  disabled = false,
  isLoading = false,
  children,
  onClick,
}: AuthButtonProps) => {
  return (
    <motion.button
      type={type}
      disabled={disabled || isLoading}
      onClick={onClick}
      whileHover={{ scale: isLoading || disabled ? 1 : 0.98 }}
      whileTap={{ scale: isLoading || disabled ? 1 : 0.96 }}
      className={`w-full py-2.5 rounded font-medium transition-all duration-300 ${
        isLoading || disabled
          ? 'bg-[#5865F2] opacity-50 cursor-not-allowed'
          : 'bg-[#5865F2] hover:bg-[#4752C4] active:bg-[#3C45A5]'
      } text-white shadow-lg`}
    >
      {children}
    </motion.button>
  );
};

export default AuthButton;


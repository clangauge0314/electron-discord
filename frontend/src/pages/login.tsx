import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { toast } from 'sonner';
import AuthContainer from '../components/Auth/AuthContainer';
import AuthHeader from '../components/Auth/AuthHeader';
import AuthInput from '../components/Auth/AuthInput';
import AuthButton from '../components/Auth/AuthButton';

const Login = () => {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const { error } = await signIn(email, password);

    if (error) {
      toast.error('로그인 실패', {
        description: error.message || '오류가 발생했습니다.',
      });
      setIsLoading(false);
      return;
    }

    toast.success('로그인 성공', {
      description: '환영합니다!',
    });

    await new Promise((resolve) => setTimeout(resolve, 100));

    navigate('/');
  };

  return (
    <AuthContainer>
      <AuthHeader
        title="다시 오신 것을 환영합니다!"
        description="저희가 그리웠어요!"
      />
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthInput
          label="이메일"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="이메일"
          icon={Mail}
          required
          autoComplete="email"
        />
        <AuthInput
          label="비밀번호"
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="비밀번호"
          icon={Lock}
          showPasswordToggle
          showPassword={showPassword}
          onTogglePassword={() => setShowPassword(!showPassword)}
          required
          autoComplete="current-password"
        />
        <AuthButton type="submit" isLoading={isLoading}>
          {isLoading ? '처리 중...' : '로그인'}
        </AuthButton>
      </form>
      <div className="mt-4 space-y-2">
        <div>
          <Link
            to="/forgot-password"
            className={`text-sm transition-colors duration-300 ${
              'text-[#00AFF4] hover:text-[#00B8FF]'
            }`}
          >
            비밀번호를 잊으셨나요?
          </Link>
        </div>
        <div>
          <Link
            to="/signup"
            className={`text-sm transition-colors duration-300 ${
              'text-[#00AFF4] hover:text-[#00B8FF]'
            }`}
          >
            계정이 필요하신가요?
          </Link>
        </div>
      </div>
    </AuthContainer>
  );
};

export default Login;

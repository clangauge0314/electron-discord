import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, User } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { toast } from 'sonner';
import AuthContainer from '../components/Auth/AuthContainer';
import AuthHeader from '../components/Auth/AuthHeader';
import AuthInput from '../components/Auth/AuthInput';
import AuthButton from '../components/Auth/AuthButton';

const SignUp = () => {
  const navigate = useNavigate();
  const { signUp } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const trimmedUsername = username.trim();

    if (trimmedUsername.length < 2 || trimmedUsername.length > 32) {
      toast.error('유효하지 않은 사용자 이름', {
        description: '사용자 이름은 2자 이상 32자 이하로 입력해주세요.',
      });
      setIsLoading(false);
      return;
    }

    const { data, error } = await signUp(email, password, trimmedUsername);

    if (error) {
      toast.error('회원가입 실패', {
        description: error.message || '오류가 발생했습니다.',
      });
      setIsLoading(false);
      return;
    }

    if (data?.user) {
      toast.success('회원가입 성공', {
        description: '이메일을 확인해주세요.',
      });
      navigate('/login');
    }
  };

  return (
    <AuthContainer>
      <AuthHeader
        title="계정 만들기"
        description="Discord를 시작하려면 아래 정보를 입력하세요."
      />
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthInput
          label="사용자 이름"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="사용자 이름"
          icon={User}
          required
          maxLength={32}
          minLength={2}
          autoComplete="username"
        />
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
          autoComplete="new-password"
        />
        <AuthButton type="submit" isLoading={isLoading}>
          {isLoading ? '처리 중...' : '가입하기'}
        </AuthButton>
      </form>
      <div className="mt-4">
        <Link
          to="/login"
          className={`text-sm transition-colors duration-300 ${
            'text-[#00AFF4] hover:text-[#00B8FF]'
          }`}
        >
          이미 계정이 있으신가요?
        </Link>
      </div>
    </AuthContainer>
  );
};

export default SignUp;

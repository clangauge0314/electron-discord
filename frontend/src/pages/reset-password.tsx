import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { toast } from 'sonner';
import AuthContainer from '../components/Auth/AuthContainer';
import AuthHeader from '../components/Auth/AuthHeader';
import AuthInput from '../components/Auth/AuthInput';
import AuthButton from '../components/Auth/AuthButton';

const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const accessToken = searchParams.get('access_token');
    const type = searchParams.get('type');

    if (!accessToken || type !== 'recovery') {
      toast.error('유효하지 않은 링크', {
        description: '비밀번호 재설정 링크가 유효하지 않습니다.',
      });
      navigate('/login');
    }
  }, [searchParams, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error('비밀번호 불일치', {
        description: '비밀번호가 일치하지 않습니다.',
      });
      return;
    }

    if (password.length < 6) {
      toast.error('비밀번호 길이 부족', {
        description: '비밀번호는 최소 6자 이상이어야 합니다.',
      });
      return;
    }

    setIsLoading(true);

    const { error } = await updatePassword(password);

    if (error) {
      toast.error('비밀번호 변경 실패', {
        description: error.message || '오류가 발생했습니다.',
      });
      setIsLoading(false);
      return;
    }

    toast.success('비밀번호 변경 성공', {
      description: '비밀번호가 성공적으로 변경되었습니다.',
    });

    navigate('/login');
  };

  return (
    <AuthContainer>
      <AuthHeader
        title="새 비밀번호 설정"
        description="새로운 비밀번호를 입력해주세요."
      />
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthInput
          label="새 비밀번호"
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="새 비밀번호"
          icon={Lock}
          showPasswordToggle
          showPassword={showPassword}
          onTogglePassword={() => setShowPassword(!showPassword)}
          required
        />
        <AuthInput
          label="비밀번호 확인"
          type={showConfirmPassword ? 'text' : 'password'}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="비밀번호 확인"
          icon={Lock}
          showPasswordToggle
          showPassword={showConfirmPassword}
          onTogglePassword={() => setShowConfirmPassword(!showConfirmPassword)}
          required
        />
        <AuthButton type="submit" isLoading={isLoading}>
          {isLoading ? '변경 중...' : '비밀번호 변경'}
        </AuthButton>
      </form>
    </AuthContainer>
  );
};

export default ResetPassword;


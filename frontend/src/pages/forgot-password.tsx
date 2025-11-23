import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { toast } from 'sonner';
import AuthContainer from '../components/Auth/AuthContainer';
import AuthHeader from '../components/Auth/AuthHeader';
import AuthInput from '../components/Auth/AuthInput';
import AuthButton from '../components/Auth/AuthButton';

const ForgotPassword = () => {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const { error } = await resetPassword(email);

    if (error) {
      toast.error('이메일 전송 실패', {
        description: error.message || '오류가 발생했습니다.',
      });
      setIsLoading(false);
      return;
    }

    toast.success('이메일 전송 성공', {
      description: '비밀번호 재설정 링크를 이메일로 보냈습니다.',
    });

    setIsSent(true);
    setIsLoading(false);
  };

  if (isSent) {
    return (
      <AuthContainer>
        <AuthHeader
          title="이메일을 확인하세요"
          description="비밀번호 재설정 링크를 이메일로 보냈습니다."
        />
        <div className="space-y-4">
          <p className={`text-sm text-center transition-colors duration-300 ${
            'text-[#B9BBBE]'
          }`}>
            이메일을 확인하고 링크를 클릭하여 비밀번호를 재설정하세요.
          </p>
          <Link to="/login">
            <AuthButton>로그인으로 돌아가기</AuthButton>
          </Link>
        </div>
      </AuthContainer>
    );
  }

  return (
    <AuthContainer>
      <AuthHeader
        title="비밀번호 재설정"
        description="이메일 주소를 입력하시면 비밀번호 재설정 링크를 보내드립니다."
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
        />
        <AuthButton type="submit" isLoading={isLoading}>
          {isLoading ? '전송 중...' : '재설정 링크 보내기'}
        </AuthButton>
      </form>
      <div className="mt-4">
        <Link
          to="/login"
          className={`text-sm transition-colors duration-300 ${
            'text-[#00AFF4] hover:text-[#00B8FF]'
          }`}
        >
          로그인으로 돌아가기
        </Link>
      </div>
    </AuthContainer>
  );
};

export default ForgotPassword;


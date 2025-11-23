import { useEffect, useRef } from 'react';
import { useAuth } from './useAuth';
import { usePresenceStore, type UserStatus } from '../store/presenceStore';

const HEARTBEAT_INTERVAL = 30000; // 30초마다 상태 체크
const IDLE_THRESHOLD = 5 * 60 * 1000; // 5분 동안 활동 없으면 idle
const activityEvents = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];

export const usePresence = () => {
  const { user } = useAuth();
  const { connect, updateStatus, disconnect, currentStatus, isConnected } = usePresenceStore();
  const lastActivityRef = useRef(Date.now());
  const manualStatusRef = useRef<UserStatus | null>(null);

  // 초기 연결
  useEffect(() => {
    if (!user) return;

    const username = user.user_metadata?.display_name || user.email || 'Unknown';
    connect(user.id, username);

    return () => {
      disconnect();
    };
  }, [user, connect, disconnect]);

  // 사용자 활동 감지
  useEffect(() => {
    if (!user || !isConnected) return;

    const handleActivity = () => {
      lastActivityRef.current = Date.now();
      
      // 수동으로 설정한 상태가 없고, 현재 idle 상태라면 online으로 변경
      if (manualStatusRef.current === null && currentStatus === 'idle') {
        updateStatus('online');
      }
    };

    activityEvents.forEach((event) =>
      window.addEventListener(event, handleActivity, { passive: true })
    );

    return () => {
      activityEvents.forEach((event) =>
        window.removeEventListener(event, handleActivity)
      );
    };
  }, [user, isConnected, currentStatus, updateStatus]);

  // 탭 가시성 변경 감지
  useEffect(() => {
    if (!user || !isConnected) return;

    const handleVisibility = () => {
      if (document.hidden) {
        // 탭이 숨겨지면 idle로 변경 (수동 상태가 아닌 경우)
        if (manualStatusRef.current === null && currentStatus !== 'idle') {
          updateStatus('idle');
        }
      } else {
        // 탭이 다시 보이면 활동 시간 업데이트
        lastActivityRef.current = Date.now();
        if (manualStatusRef.current === null && currentStatus !== 'online') {
          updateStatus('online');
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, isConnected, currentStatus, updateStatus]);

  // 페이지 종료 시 오프라인 처리
  useEffect(() => {
    if (!user || !isConnected) return;

    const handleBeforeUnload = () => {
      updateStatus('offline');
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [user, isConnected, updateStatus]);

  // 수동 상태 추적 (DND 등)
  useEffect(() => {
    if (!user || !isConnected) return;

    if (currentStatus === 'dnd') {
      manualStatusRef.current = currentStatus;
    } else {
      manualStatusRef.current = null;
    }
  }, [user, isConnected, currentStatus]);

  // 주기적인 상태 체크 및 자동 idle 전환
  useEffect(() => {
    if (!user || !isConnected) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const inactiveFor = now - lastActivityRef.current;

      let nextStatus: UserStatus = 'online';

      if (manualStatusRef.current) {
        // 수동으로 설정한 상태 유지
        nextStatus = manualStatusRef.current;
      } else if (inactiveFor >= IDLE_THRESHOLD) {
        // 일정 시간 활동 없으면 idle
        nextStatus = 'idle';
      }

      // 현재 상태와 다를 때만 업데이트
      if (currentStatus !== nextStatus) {
        updateStatus(nextStatus);
      }
    }, HEARTBEAT_INTERVAL);

    return () => {
      clearInterval(interval);
    };
  }, [user, isConnected, currentStatus, updateStatus]);
};

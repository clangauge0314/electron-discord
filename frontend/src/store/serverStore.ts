import { create } from 'zustand';
import { supabase } from '../utils/supabase';

export interface Server {
  id: string;
  name: string;
  icon_url: string | null;
  owner_id: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

interface ServerState {
  servers: Server[];
  isLoading: boolean;
  error: Error | null;
}

export interface ServerInvite {
  id: string;
  server_id: string;
  code: string;
  created_by: string;
  expires_at: string | null;
  max_uses: number | null;
  uses: number;
  created_at: string;
}

interface ServerActions {
  fetchServers: () => Promise<void>;
  createServer: (name: string, description?: string) => Promise<{ data: Server | null; error: unknown }>;
  createInvite: (
    serverId: string,
    expiresInDays?: number | null,
    maxUses?: number | null
  ) => Promise<{ data: ServerInvite | null; error: unknown }>;
  fetchInvites: (serverId: string) => Promise<{ data: ServerInvite[] | null; error: unknown }>;
  deleteInvite: (inviteId: string) => Promise<{ data: boolean | null; error: unknown }>;
  joinServerByInvite: (inviteCode: string) => Promise<{ data: Server | null; error: unknown }>;
  leaveServer: (serverId: string) => Promise<{ data: boolean | null; error: unknown }>;
  deleteServer: (serverId: string) => Promise<{ data: boolean | null; error: unknown }>;
  reset: () => void;
}

export const useServerStore = create<ServerState & ServerActions>((set, get) => ({
  servers: [],
  isLoading: false,
  error: null,

  reset: () => {
    set({ servers: [], isLoading: false, error: null });
  },

  fetchServers: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        set({ servers: [], isLoading: false });
        return;
      }

      // 무한 재귀 방지: 직접 servers 테이블에서 조회하되, 사용자가 멤버인 서버만 가져오기
      const { data: memberData, error: memberError } = await supabase
        .from('server_members')
        .select('server_id')
        .eq('user_id', user.id);

      if (memberError) throw memberError;

      if (!memberData || memberData.length === 0) {
        set({ servers: [], isLoading: false, error: null });
        return;
      }

      const serverIds = memberData.map((m) => m.server_id);

      const { data: serversData, error: serversError } = await supabase
        .from('servers')
        .select('*')
        .in('id', serverIds)
        .order('created_at', { ascending: true });

      if (serversError) throw serversError;

      set({ servers: (serversData || []) as Server[], isLoading: false, error: null });
    } catch (error) {
      console.error('Failed to fetch servers:', error);
      set({ error: error as Error, isLoading: false });
    }
  },

  createServer: async (name: string, description?: string) => {
    try {
      // 현재 로그인한 사용자 확인 (RLS 정책이 auth.uid()를 사용하므로 반드시 필요)
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError || !user || !user.id) {
        return { 
          data: null, 
          error: new Error('로그인이 필요합니다. 다시 로그인해주세요.') 
        };
      }

      // 세션 확인 (추가 검증)
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        return { 
          data: null, 
          error: new Error('로그인 세션이 만료되었습니다. 다시 로그인해주세요.') 
        };
      }

      const trimmedName = name.trim();
      if (trimmedName.length < 1 || trimmedName.length > 100) {
        return { 
          data: null, 
          error: new Error('서버 이름은 1자 이상 100자 이하로 입력해주세요.') 
        };
      }


      const serverInsertData = {
        name: trimmedName,
        owner_id: user.id, // 반드시 현재 로그인한 사용자 ID로 설정
        description: description?.trim() || null,
      };

      // 1. 서버 생성 (RLS 정책이 auth.uid()와 owner_id가 일치하는지 확인)
      const { data: serverData, error: serverError } = await supabase
        .from('servers')
        .insert(serverInsertData)
        .select('*')
        .single();

      if (serverError) {
        console.error('Server creation error:', serverError);
        return { data: null, error: serverError };
      }

      if (!serverData || !serverData.id) {
        return { data: null, error: new Error('서버 생성에 실패했습니다.') };
      }

      // 2. 서버 소유자를 멤버로 추가
      // RLS 정책: Server owners can add members
      const { error: memberError } = await supabase
        .from('server_members')
        .insert({
          server_id: serverData.id,
          user_id: user.id,
          role: 'owner',
        });

      if (memberError) {
        console.error('Server member creation error:', memberError);
        // 서버는 생성되었지만 멤버 추가 실패 - 서버 삭제 시도
        try {
          await supabase
            .from('servers')
            .delete()
            .eq('id', serverData.id)
            .eq('owner_id', user.id);
        } catch (deleteError) {
          console.error('Failed to rollback server creation:', deleteError);
        }
        return { data: null, error: memberError };
      }

      // 3. 기본 텍스트 채널 생성
      const { error: channelError } = await supabase
        .from('channels')
        .insert({
          server_id: serverData.id,
          name: '일반',
          type: 'text',
          position: 0,
        });

      if (channelError) {
        console.error('Default channel creation error:', channelError);
        // 채널 생성 실패는 치명적이지 않으므로 로그만 남기고 계속 진행
        // (사용자가 나중에 수동으로 채널을 만들 수 있음)
      }

      // 4. 서버 목록 새로고침
      await get().fetchServers();

      return { data: serverData as Server, error: null };
    } catch (error) {
      console.error('Failed to create server:', error);
      return { 
        data: null, 
        error: error instanceof Error ? error : new Error('서버 생성 중 오류가 발생했습니다.') 
      };
    }
  },

  createInvite: async (
    serverId: string,
    expiresInDays?: number | null,
    maxUses?: number | null
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      // 서버 소유자 또는 관리자인지 확인
      const { data: memberData } = await supabase
        .from('server_members')
        .select('role')
        .eq('server_id', serverId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (!memberData || (memberData.role !== 'owner' && memberData.role !== 'admin')) {
        return { data: null, error: new Error('초대 코드를 생성할 권한이 없습니다.') };
      }

      // 고유한 초대 코드 생성 (8자리 랜덤 문자열, 대문자와 숫자만 사용)
      const generateCode = () => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let code = '';
        for (let i = 0; i < 8; i++) {
          code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
      };

      // 중복되지 않는 코드 생성
      let code = generateCode();
      let attempts = 0;
      while (attempts < 10) {
        const { data: existing, error: checkError } = await supabase
          .from('server_invites')
          .select('id')
          .eq('code', code)
          .maybeSingle();

        // 테이블이 없거나 에러가 발생하면 중복 체크 없이 진행
        if (checkError) {
          if (checkError.code === 'PGRST116' || checkError.code === '42P01') {
            break;
          }
        }
        
        if (!existing) {
          break;
        }
        
        code = generateCode();
        attempts++;
      }

      // 만료일 계산
      let expiresAt: string | null = null;
      if (expiresInDays && expiresInDays > 0) {
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + expiresInDays);
        expiresAt = expiryDate.toISOString();
      }

      const insertData = {
        server_id: serverId,
        code,
        created_by: user.id,
        expires_at: expiresAt,
        max_uses: maxUses || null,
        uses: 0,
      };
      
      const { data: inviteData, error: inviteError } = await supabase
        .from('server_invites')
        .insert(insertData)
        .select('*')
        .single();

      if (inviteError) {
        // 테이블이 존재하지 않는 경우 더 명확한 에러 메시지
        if (inviteError.code === 'PGRST116' || inviteError.code === '42P01' ||
            inviteError.message?.includes('relation') || inviteError.message?.includes('does not exist')) {
          return { 
            data: null, 
            error: new Error('server_invites 테이블이 존재하지 않습니다. 데이터베이스에 테이블을 생성해주세요.') 
          };
        }
        return { data: null, error: inviteError };
      }

      return { data: inviteData as ServerInvite, error: null };
    } catch (error) {
      console.error('Failed to create invite:', error);
      return { data: null, error };
    }
  },

  fetchInvites: async (serverId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      // 서버 소유자 또는 관리자인지 확인
      const { data: memberData } = await supabase
        .from('server_members')
        .select('role')
        .eq('server_id', serverId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (!memberData || (memberData.role !== 'owner' && memberData.role !== 'admin')) {
        return { data: null, error: new Error('초대 코드를 조회할 권한이 없습니다.') };
      }

      const { data: invitesData, error: invitesError } = await supabase
        .from('server_invites')
        .select('*')
        .eq('server_id', serverId)
        .order('created_at', { ascending: false });

      if (invitesError) {
        if (invitesError.code === 'PGRST116' || invitesError.code === '42P01') {
          return { data: [], error: null };
        }
        return { data: null, error: invitesError };
      }

      return { data: (invitesData || []) as ServerInvite[], error: null };
    } catch (error) {
      console.error('Failed to fetch invites:', error);
      return { data: null, error };
    }
  },

  deleteInvite: async (inviteId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      // 초대 코드 정보 가져오기
      const { data: inviteData, error: inviteError } = await supabase
        .from('server_invites')
        .select('server_id')
        .eq('id', inviteId)
        .single();

      if (inviteError || !inviteData) {
        return { data: null, error: new Error('초대 코드를 찾을 수 없습니다.') };
      }

      // 서버 소유자 또는 관리자인지 확인
      const { data: memberData } = await supabase
        .from('server_members')
        .select('role')
        .eq('server_id', inviteData.server_id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (!memberData || (memberData.role !== 'owner' && memberData.role !== 'admin')) {
        return { data: null, error: new Error('초대 코드를 삭제할 권한이 없습니다.') };
      }

      const { error: deleteError } = await supabase
        .from('server_invites')
        .delete()
        .eq('id', inviteId);

      if (deleteError) {
        return { data: null, error: deleteError };
      }

      return { data: true, error: null };
    } catch (error) {
      console.error('Failed to delete invite:', error);
      return { data: null, error };
    }
  },

  joinServerByInvite: async (inviteCode: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      const trimmedCode = inviteCode.trim().toUpperCase();
      if (trimmedCode.length !== 8) {
        return { data: null, error: new Error('초대 코드 형식이 올바르지 않습니다.') };
      }

      // 초대 코드 조회 (대소문자 구분 없이)
      const { data: inviteData, error: inviteError } = await supabase
        .from('server_invites')
        .select('*')
        .ilike('code', trimmedCode)
        .maybeSingle();

      if (inviteError) {
        // 테이블이 존재하지 않는 경우
        if (inviteError.code === 'PGRST116' || inviteError.code === '42P01' || 
            inviteError.message?.includes('relation') || inviteError.message?.includes('does not exist')) {
          return { 
            data: null, 
            error: new Error('server_invites 테이블이 존재하지 않습니다. 데이터베이스에 테이블을 생성해주세요.') 
          };
        }
        // 406 에러는 RLS 정책 문제일 가능성이 높음
        if (inviteError.code === 'PGRST301' || inviteError.code === '42501' || inviteError.code === 'PGRST202') {
          return { 
            data: null, 
            error: new Error('초대 코드를 조회할 권한이 없습니다. RLS 정책을 확인해주세요.') 
          };
        }
        return { 
          data: null, 
          error: new Error(`초대 코드 조회 실패: ${inviteError.message || '알 수 없는 오류'}`) 
        };
      }

      if (!inviteData) {
        return { data: null, error: new Error('유효하지 않은 초대 코드입니다.') };
      }

      // 만료 확인
      if (inviteData.expires_at) {
        const expiresAt = new Date(inviteData.expires_at);
        if (expiresAt < new Date()) {
          return { data: null, error: new Error('만료된 초대 코드입니다.') };
        }
      }

      // 사용 횟수 확인
      if (inviteData.max_uses !== null && inviteData.uses >= inviteData.max_uses) {
        return { data: null, error: new Error('사용 횟수를 초과한 초대 코드입니다.') };
      }

      // 이미 멤버인지 확인
      const { data: existingMember } = await supabase
        .from('server_members')
        .select('id')
        .eq('server_id', inviteData.server_id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existingMember) {
        // 이미 멤버인 경우 서버 정보만 반환
        const { data: serverData } = await supabase
          .from('servers')
          .select('*')
          .eq('id', inviteData.server_id)
          .single();

        if (serverData) {
          await get().fetchServers();
          return { data: serverData as Server, error: null };
        }
      }

      // 서버 멤버로 추가
      const { error: memberError } = await supabase
        .from('server_members')
        .insert({
          server_id: inviteData.server_id,
          user_id: user.id,
          role: 'member',
        })
        .select('*')
        .single();

      if (memberError) {
        return { data: null, error: memberError };
      }

      // 초대 코드 사용 횟수 증가
      const { data: updatedInvite, error: updateError } = await supabase
        .from('server_invites')
        .update({ uses: inviteData.uses + 1 })
        .eq('id', inviteData.id)
        .select('uses')
        .single();

      if (updateError) {
        console.error('Failed to update invite uses:', updateError);
      } else if (updatedInvite) {
        console.log('Invite uses updated:', updatedInvite.uses);
      }

      // 서버 정보 가져오기
      const { data: serverData, error: serverError } = await supabase
        .from('servers')
        .select('*')
        .eq('id', inviteData.server_id)
        .single();

      if (serverError) {
        return { data: null, error: serverError };
      }

      // 서버 목록 새로고침
      await get().fetchServers();

      return { data: serverData as Server, error: null };
    } catch (error) {
      console.error('Failed to join server by invite:', error);
      return { data: null, error };
    }
  },

  leaveServer: async (serverId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      // 서버 정보 확인
      const { data: serverData, error: serverError } = await supabase
        .from('servers')
        .select('owner_id')
        .eq('id', serverId)
        .single();

      if (serverError) {
        return { data: null, error: new Error('서버를 찾을 수 없습니다.') };
      }

      // 서버 소유자는 탈퇴할 수 없음
      if (serverData.owner_id === user.id) {
        return { data: null, error: new Error('서버 소유자는 서버를 탈퇴할 수 없습니다. 서버를 삭제하거나 다른 사용자에게 소유권을 이전해주세요.') };
      }

      // server_members에서 사용자 제거
      const { error: deleteError } = await supabase
        .from('server_members')
        .delete()
        .eq('server_id', serverId)
        .eq('user_id', user.id);

      if (deleteError) {
        return { data: null, error: deleteError };
      }

      // 서버 목록 새로고침
      await get().fetchServers();

      return { data: true, error: null };
    } catch (error) {
      console.error('Failed to leave server:', error);
      return { data: null, error };
    }
  },

  deleteServer: async (serverId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: null, error: new Error('로그인이 필요합니다.') };
      }

      // 서버 정보 확인
      const { data: serverData, error: serverError } = await supabase
        .from('servers')
        .select('owner_id')
        .eq('id', serverId)
        .single();

      if (serverError) {
        return { data: null, error: new Error('서버를 찾을 수 없습니다.') };
      }

      // 서버 소유자만 삭제 가능
      if (serverData.owner_id !== user.id) {
        return { data: null, error: new Error('서버 소유자만 서버를 삭제할 수 있습니다.') };
      }

      // 서버 삭제 (CASCADE로 인해 관련 데이터도 자동 삭제됨)
      const { error: deleteError } = await supabase
        .from('servers')
        .delete()
        .eq('id', serverId)
        .eq('owner_id', user.id);

      if (deleteError) {
        return { data: null, error: deleteError };
      }

      // 서버 목록 새로고침
      await get().fetchServers();

      return { data: true, error: null };
    } catch (error) {
      console.error('Failed to delete server:', error);
      return { data: null, error };
    }
  },
}));


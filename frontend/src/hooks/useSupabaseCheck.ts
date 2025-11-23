import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@supabase/supabase-js";
import axios from "axios";

export const useSupabaseCheck = () => {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const checkConnection = async () => {
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

        if (!supabaseUrl || !supabaseAnonKey) {
          throw new Error("Supabase 환경 변수가 설정되지 않았습니다.");
        }

        let client;
        try {
          client = createClient(supabaseUrl, supabaseAnonKey);
        } catch (clientError) {
          throw new Error(
            clientError instanceof Error
              ? clientError.message
              : "Supabase 클라이언트 생성에 실패했습니다."
          );
        }

        try {
          const response = await axios.get(`${supabaseUrl}/rest/v1/`, {
            headers: {
              apikey: supabaseAnonKey,
              Authorization: `Bearer ${supabaseAnonKey}`,
            },
            timeout: 5000,
          });

          if (response.status !== 200 && response.status !== 404) {
            throw new Error(`Supabase 서버 응답 오류: ${response.status}`);
          }
        } catch (axiosError) {
          if (axios.isAxiosError(axiosError)) {
            if (
              axiosError.code === "ECONNABORTED" ||
              axiosError.message.includes("timeout")
            ) {
              throw new Error("네트워크 연결 시간 초과");
            }
            if (
              axiosError.code === "ERR_NETWORK" ||
              axiosError.message.includes("Network Error") ||
              axiosError.message.includes("Failed to fetch")
            ) {
              throw new Error(
                "네트워크 연결에 실패했습니다. 인터넷 연결을 확인해주세요."
              );
            }
            if (axiosError.response) {
              throw new Error(
                `Supabase 서버 응답 오류: ${axiosError.response.status}`
              );
            }
            throw new Error(
              axiosError.message || "네트워크 연결에 실패했습니다."
            );
          }
          throw new Error("네트워크 연결에 실패했습니다.");
        }

        setIsConnected(true);
        setError(null);

        toast.success("Supabase 연결 성공", {
          description: "데이터베이스에 성공적으로 연결되었습니다.",
        });
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Supabase 연결에 실패했습니다.";
        setIsConnected(false);
        setError(errorMessage);

        toast.error("Supabase 연결 실패", {
          description: errorMessage,
          duration: 3000,
        });
      }
    };

    checkConnection();
  }, []);

  return { isConnected, error };
};

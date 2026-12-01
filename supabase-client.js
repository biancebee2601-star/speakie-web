/**
 * SPEAKIE - SUPABASE CLIENT & REALTIME SYNC
 * Sử dụng Supabase JS v2 qua CDN để kết nối Realtime Database & Auth
 */

const SUPABASE_CONFIG = {
  url: (typeof window !== 'undefined' && window.__ENV__?.SUPABASE_URL) || 
       (typeof localStorage !== 'undefined' && localStorage.getItem('speaKie_supabase_url')) || 
       "https://kfgxftlzyviiicvkgqaw.supabase.co",
  anonKey: (typeof window !== 'undefined' && window.__ENV__?.SUPABASE_ANON_KEY) || 
           (typeof localStorage !== 'undefined' && localStorage.getItem('speaKie_supabase_anon_key')) || 
           "sb_publishable_ezXqnM22gzgC-1rMpIKHpg_WNY6jbA4"
};

let supabaseClient = null;

function initSupabase() {
  if (supabaseClient) return supabaseClient;
  if (typeof window !== 'undefined' && typeof window.supabase !== 'undefined') {
    try {
      supabaseClient = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: 'pkce'
        }
      });
      console.log("Supabase Client initialized successfully with project:", SUPABASE_CONFIG.url);
      return supabaseClient;
    } catch (e) {
      console.error("Supabase initialization error:", e);
    }
  }
  return null;
}

// Khởi tạo ngay lập tức khi file script vừa tải xong
if (typeof window !== 'undefined') {
  initSupabase();
}

/**
 * Lắng nghe cập nhật thời gian thực (Realtime)
 */
function listenToAIFeedbackRealtime(userId, onFeedbackReceived) {
  if (!supabaseClient) supabaseClient = initSupabase();
  if (!supabaseClient) return null;

  const channel = supabaseClient
    .channel('realtime_ai_feedback')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'ai_practice_submissions',
        filter: `user_id=eq.${userId}`
      },
      (payload) => {
        console.log('Realtime AI Feedback received:', payload.new);
        if (onFeedbackReceived) onFeedbackReceived(payload.new);
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'ai_practice_submissions',
        filter: `user_id=eq.${userId}`
      },
      (payload) => {
        console.log('Realtime AI Feedback updated:', payload.new);
        if (onFeedbackReceived) onFeedbackReceived(payload.new);
      }
    )
    .subscribe();

  return channel;
}

/**
 * Tìm kiếm người dùng theo Nickname qua Supabase (Nền tảng kết bạn)
 */
async function findUserByNicknameSupabase(nickname) {
  if (!supabaseClient) supabaseClient = initSupabase();
  if (!supabaseClient) return { found: false, message: "Supabase client not initialized." };

  const cleanName = nickname.trim().toLowerCase();
  const { data, error } = await supabaseClient
    .from('profiles')
    .select('id, email, nickname, avatar_url, full_name')
    .eq('nickname_lower', cleanName)
    .maybeSingle();

  if (error || !data) {
    return { found: false, message: "User not found with this nickname." };
  }

  return { found: true, user: data };
}

/**
 * SPEAKIE - SUPABASE & APP KEEP-ALIVE HEARTBEAT MODULE (alive.js)
 * Đảm bảo kết nối Supabase luôn được kích hoạt (tránh chế độ ngủ đông / pause sau 7 ngày trên gói Free),
 * tự động ping định kỳ nhẹ nhàng và bảo toàn dữ liệu phiên học tập.
 */
(function () {
  if (typeof window === 'undefined' || window.speaKieKeepAlive) return;

  const FALLBACK_URL = 'https://kfgxftlzyviiicvkgqaw.supabase.co';
  const FALLBACK_KEY = 'sb_publishable_ezXqnM22gzgC-1rMpIKHpg_WNY6jbA4';
  const LAST_PING_KEY = 'speaKie_last_supabase_ping_ts';
  const MIN_INTERVAL_MS = 5 * 60 * 1000;   // Tối thiểu 5 phút giữa các lần ping toàn cục
  const HEARTBEAT_MS = 10 * 60 * 1000;     // Nhịp ping nền mỗi 10 phút khi tab đang mở

  const state = {
    lastPingAt: Number(localStorage.getItem(LAST_PING_KEY) || 0),
    lastStatus: 'idle',
    lastError: null,
    pingCount: 0
  };

  function getSupabaseCreds() {
    const url =
      (typeof SUPABASE_CONFIG !== 'undefined' && SUPABASE_CONFIG.url) ||
      (window.__ENV__ && window.__ENV__.SUPABASE_URL) ||
      localStorage.getItem('speaKie_supabase_url') ||
      FALLBACK_URL;
    const key =
      (typeof SUPABASE_CONFIG !== 'undefined' && SUPABASE_CONFIG.anonKey) ||
      (window.__ENV__ && window.__ENV__.SUPABASE_ANON_KEY) ||
      localStorage.getItem('speaKie_supabase_anon_key') ||
      FALLBACK_KEY;
    return { url: url.replace(/\/+$/, ''), key };
  }

  async function pingSupabase(force = false) {
    const now = Date.now();
    const lastGlobal = Number(localStorage.getItem(LAST_PING_KEY) || 0);
    if (!force && lastGlobal && (now - lastGlobal) < MIN_INTERVAL_MS) {
      state.lastPingAt = lastGlobal;
      state.lastStatus = 'alive_cached';
      return { ok: true, cached: true, lastPingAt: lastGlobal };
    }

    const { url, key } = getSupabaseCreds();
    try {
      // 1. Ping bảng keep_alive trên Supabase REST API
      let res = await fetch(`${url}/rest/v1/keep_alive?select=id,ping_time&limit=1`, {
        method: 'GET',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`
        }
      });

      // Fallback sang bảng profiles nếu keep_alive chưa có quyền đọc
      if (!res.ok) {
        res = await fetch(`${url}/rest/v1/profiles?select=id&limit=1`, {
          method: 'GET',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`
          }
        });
      }

      if (res.ok) {
        const ts = Date.now();
        localStorage.setItem(LAST_PING_KEY, String(ts));
        state.lastPingAt = ts;
        state.lastStatus = 'alive';
        state.lastError = null;
        state.pingCount += 1;
        console.log(`[SpeaKie Alive] Supabase active & healthy (${new Date(ts).toLocaleTimeString()})`);
        return { ok: true, cached: false, lastPingAt: ts, status: res.status };
      } else {
        state.lastStatus = 'degraded';
        state.lastError = `HTTP ${res.status}`;
        return { ok: false, status: res.status };
      }
    } catch (err) {
      state.lastStatus = 'offline';
      state.lastError = err?.message || 'Network error';
      return { ok: false, error: state.lastError };
    }
  }

  // Khởi chạy ping ngay sau khi trang tải xong (trễ 1.5s để không ảnh hưởng tốc độ hiển thị)
  function startHeartbeat() {
    setTimeout(() => {
      pingSupabase(false);
    }, 1500);

    // Ping định kỳ mỗi 10 phút khi tab đang mở và có kết nối mạng
    setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        pingSupabase(false);
      }
    }, HEARTBEAT_MS);

    // Khi người dùng quay lại tab sau thời gian dài, tự động kiểm tra và đánh thức Supabase
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        pingSupabase(false);
      }
    });
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', startHeartbeat, { once: true });
  } else {
    startHeartbeat();
  }

  window.speaKieKeepAlive = {
    pingNow: () => pingSupabase(true),
    getStatus: () => ({ ...state })
  };
})();

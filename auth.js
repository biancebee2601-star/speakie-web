/**
 * SPEAKIE - SUPABASE GITHUB AUTH & NICKNAME MANAGEMENT MODULE
 * Quản lý đăng nhập bằng GitHub qua Supabase Auth,
 * Kiểm tra tính khả dụng của nickname theo thời gian thực (Debounce),
 * Đảm bảo tính duy nhất ở bảng 'profiles' trên Supabase,
 * và nền tảng dữ liệu kết bạn.
 */

// Danh sách từ cấm / nhạy cảm / hệ thống không cho phép dùng làm nickname
const BANNED_NICKNAMES = [
  'admin', 'administrator', 'root', 'moderator', 'mod', 'system', 'sysadmin',
  'speakie', 'speakly', 'support', 'help', 'helpdesk', 'official', 'staff',
  'anonymous', 'null', 'undefined', 'test', 'tester', 'security', 'bot',
  'fuck', 'shit', 'bitch', 'asshole', 'dick', 'pussy', 'dm', 'cl', 'dcm'
];

// Danh sách tên thành viên mẫu / cộng đồng đã được bảo lưu (không cho phép người khác đặt trùng)
const RESERVED_COMMUNITY_NICKNAMES = [
  'lan_anh_ielts', 'lan_anh', 'lananh', 'lan_anh (ielts 7.5 target)',
  'minh_tri_speak', 'minh_tri', 'minhtri',
  'sarah_ng', 'sarah_nguyen', 'sarahnguyen'
];

/**
 * 1. KIỂM TRA ĐỊNH DẠNG NICKNAME (Client-side validation)
 */
function validateNicknameFormat(nickname) {
  if (!nickname || typeof nickname !== 'string') {
    return { valid: false, message: "Please enter your name/nickname." };
  }
  const trimmed = nickname.trim();
  if (trimmed.length < 3 || trimmed.length > 20) {
    return { valid: false, message: "Nickname must be between 3 and 20 characters." };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, message: "Nickname cannot contain spaces." };
  }
  const validCharsRegex = /^[a-zA-Z0-9_-]+$/;
  if (!validCharsRegex.test(trimmed)) {
    return { valid: false, message: "Nickname can only contain letters, numbers, underscores (_), or hyphens (-)." };
  }
  const lower = trimmed.toLowerCase();
  if (BANNED_NICKNAMES.includes(lower)) {
    return { valid: false, message: "This name is reserved or restricted. Please choose another." };
  }
  if (RESERVED_COMMUNITY_NICKNAMES.includes(lower)) {
    return { valid: false, message: "This nickname is already registered. Nicknames must be unique!" };
  }
  return { valid: true, nickname: trimmed, nicknameLower: lower };
}

/**
 * 2. KIỂM TRA TRÙNG TÊN THEO THỜI GIAN THỰC (Real-time Uniqueness Check)
 * Đảm bảo tên người dùng tuyệt đối không được trùng nhau trên toàn hệ thống.
 */
async function checkNicknameAvailability(nickname, currentUid = null) {
  const formatCheck = validateNicknameFormat(nickname);
  if (!formatCheck.valid) {
    return { available: false, message: formatCheck.message, status: 'invalid' };
  }

  const { nicknameLower, nickname: cleanName } = formatCheck;

  // 1. Kiểm tra danh sách bảo lưu cộng đồng
  if (RESERVED_COMMUNITY_NICKNAMES.includes(nicknameLower)) {
    return { available: false, message: "This nickname is already registered. Nicknames must be unique!", status: 'taken' };
  }

  // 2. Kiểm tra bộ nhớ cục bộ (Local Storage Registered Users / Mock)
  const mockNicknames = JSON.parse(localStorage.getItem('mock_nicknames') || '{}');
  const existingMockUid = mockNicknames[nicknameLower];
  if (existingMockUid && existingMockUid !== currentUid) {
    return { available: false, message: "This nickname is already registered. Nicknames must be unique!", status: 'taken' };
  }

  // Kiểm tra danh sách người dùng đã lưu
  const registeredUsers = JSON.parse(localStorage.getItem('speaKie_registered_users') || '[]');
  const foundUser = registeredUsers.find(u => 
    (u.nickname?.toLowerCase() === nicknameLower || u.displayName?.toLowerCase() === nicknameLower) &&
    (u.id !== currentUid && u.uid !== currentUid)
  );
  if (foundUser) {
    return { available: false, message: "This nickname is already registered. Nicknames must be unique!", status: 'taken' };
  }

  // 3. Khởi tạo Supabase client nếu có
  if (typeof initSupabase === 'function' && !supabaseClient) {
    supabaseClient = initSupabase();
  }

  if (!supabaseClient) {
    return { available: true, message: "Great! This nickname is unique and available to use.", status: 'available' };
  }

  try {
    // Kiểm tra trên Supabase cả nickname_lower và full_name (không phân biệt chữ hoa, chữ thường)
    const { data: matchedProfiles, error } = await supabaseClient
      .from('profiles')
      .select('id, nickname, nickname_lower, full_name')
      .or(`nickname_lower.eq.${nicknameLower},full_name.ilike.${cleanName}`);

    if (error && error.code !== 'PGRST116') {
      console.warn("Supabase username uniqueness check error:", error);
    }

    if (matchedProfiles && matchedProfiles.length > 0) {
      const conflict = matchedProfiles.find(p => p.id !== currentUid);
      if (conflict) {
        return { available: false, message: "This nickname is already registered. Nicknames must be unique!", status: 'taken' };
      }
      return { available: true, message: "This is your current nickname.", status: 'own' };
    }

    return { available: true, message: "Great! This nickname is unique and available to use.", status: 'available' };
  } catch (err) {
    console.error("Error checking nickname availability:", err);
    return { available: false, message: "Unable to verify at this time: " + err.message, status: 'error' };
  }
}

/**
 * 3. ĐĂNG KÝ / ĐẶT NICKNAME TRÊN SUPABASE (Với kiểm tra chặn trùng nghiêm ngặt)
 */
async function claimNickname(nickname, user) {
  if (!user || (!user.id && !user.uid)) {
    throw new Error("User is not authenticated.");
  }
  const userId = user.id || user.uid;

  // Kiểm tra trùng nghiêm ngặt trước khi lưu
  const check = await checkNicknameAvailability(nickname, userId);
  if (!check.available && check.status !== 'own') {
    throw new Error(check.message || "Tên người dùng này đã có người đăng ký. Tên người dùng không được trùng với nhau!");
  }

  const formatCheck = validateNicknameFormat(nickname);
  const { nickname: cleanName, nicknameLower } = formatCheck;

  if (typeof initSupabase === 'function' && !supabaseClient) {
    supabaseClient = initSupabase();
  }

  // Cập nhật danh sách cục bộ để luôn đảm bảo không bị trùng
  const mockNicknames = JSON.parse(localStorage.getItem('mock_nicknames') || '{}');
  if (mockNicknames[nicknameLower] && mockNicknames[nicknameLower] !== userId) {
    throw new Error("Tên người dùng này đã có người đăng ký. Tên người dùng không được trùng với nhau!");
  }
  mockNicknames[nicknameLower] = userId;
  localStorage.setItem('mock_nicknames', JSON.stringify(mockNicknames));

  // Cập nhật danh sách speaKie_registered_users
  const registeredUsers = JSON.parse(localStorage.getItem('speaKie_registered_users') || '[]');
  const existingIdx = registeredUsers.findIndex(u => (u.id === userId || u.uid === userId));
  const userRecord = {
    id: userId,
    uid: userId,
    email: user.email || '',
    nickname: cleanName,
    nicknameLower: nicknameLower,
    displayName: cleanName,
    updatedAt: new Date().toISOString()
  };
  if (existingIdx >= 0) {
    registeredUsers[existingIdx] = { ...registeredUsers[existingIdx], ...userRecord };
  } else {
    registeredUsers.push(userRecord);
  }
  localStorage.setItem('speaKie_registered_users', JSON.stringify(registeredUsers));

  const updatedUser = {
    id: userId,
    uid: userId,
    email: user.email,
    displayName: user.displayName || user.user_metadata?.full_name || cleanName,
    photoURL: user.photoURL || user.user_metadata?.avatar_url || '',
    nickname: cleanName,
    nicknameLower: nicknameLower,
    updatedAt: new Date().toISOString()
  };

  if (!supabaseClient) {
    localStorage.setItem('speaKie_user', JSON.stringify(updatedUser));
    return updatedUser;
  }

  // Kiểm tra lần cuối trên DB
  const { data: existing } = await supabaseClient
    .from('profiles')
    .select('id')
    .eq('nickname_lower', nicknameLower)
    .maybeSingle();

  if (existing && existing.id !== userId) {
    throw new Error("Tên người dùng này đã có người đăng ký. Tên người dùng không được trùng với nhau!");
  }

  const profilePayload = {
    id: userId,
    email: user.email || '',
    nickname: cleanName,
    nickname_lower: nicknameLower,
    avatar_url: user.photoURL || user.user_metadata?.avatar_url || '',
    full_name: updatedUser.displayName,
    updated_at: new Date().toISOString()
  };

  const { error: upsertErr } = await supabaseClient
    .from('profiles')
    .upsert(profilePayload);

  if (upsertErr) {
    console.error("Error updating profile:", upsertErr);
    if (upsertErr.message?.includes('duplicate key') || upsertErr.code === '23505' || upsertErr.message?.includes('unique constraint')) {
      throw new Error("Tên người dùng này đã có người đăng ký. Tên người dùng không được trùng với nhau!");
    }
    if (upsertErr.message?.includes('permission denied') || upsertErr.code === '42501') {
      console.warn("⚠️ Bảng profiles trên Supabase chưa cấp quyền SQL (permission denied). Đang sử dụng cơ chế cứu hộ lưu trữ cục bộ.");
    } else {
      throw new Error(upsertErr.message || "Failed to save username to database.");
    }
  }

  // Lưu tên vào Supabase Auth User Metadata
  try {
    await supabaseClient.auth.updateUser({
      data: {
        nickname: cleanName,
        nickname_lower: nicknameLower
      }
    });
  } catch (authMetaErr) {
    console.warn("Không thể ghi Auth metadata (offline mode):", authMetaErr);
  }

  const cachedUser = {
    id: userId,
    uid: userId,
    email: user.email,
    displayName: profilePayload.full_name,
    photoURL: profilePayload.avatar_url,
    nickname: cleanName,
    nicknameLower: nicknameLower
  };

  // Lưu trữ bền vững đa tầng chống mất dữ liệu khi reload
  localStorage.setItem(`speaKie_nick_${userId}`, cleanName);
  localStorage.setItem('speaKie_current_nickname', cleanName);
  localStorage.setItem('speaKie_user', JSON.stringify(cachedUser));
  return cachedUser;
}

/**
 * 4. ĐĂNG NHẬP BẰNG GITHUB (Supabase Auth OAuth — luôn hỏi chọn/xác nhận lại tài khoản)
 */
async function signInWithGitHub(opts = {}) {
  if (typeof initSupabase === 'function' && !supabaseClient) {
    supabaseClient = initSupabase();
  }

  if (!supabaseClient) {
    return handleMockGitHubSignIn();
  }

  try {
    // Xóa phiên cục bộ cũ (nếu có) để tránh tự động bỏ qua bước xác thực lại
    try {
      await supabaseClient.auth.signOut({ scope: 'local' });
    } catch (e) {}

    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const returnUrl = isLocal
      ? (window.location.origin + '/index.html')
      : (window.location.origin + '/');

    const queryParams = {
      prompt: 'select_account',
      allow_signup: 'true'
    };
    if (opts && typeof opts.login === 'string' && opts.login.trim() !== '') {
      queryParams.login = opts.login.trim();
    }

    const { data, error } = await supabaseClient.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: returnUrl,
        queryParams: queryParams
      }
    });

    if (error) throw error;
    return { success: true, redirecting: true };

  } catch (error) {
    console.warn("GitHub login error:", error);
    if (error.message?.includes('provider is not enabled') || error.message?.includes('configuration')) {
      if (typeof speaKieNotify === 'function') {
        speaKieNotify("Tính năng GitHub OAuth cần bật trong Supabase Dashboard (Authentication -> Providers -> GitHub). Đang bật chế độ kiểm thử nhanh cho bạn!", "warning");
      }
      return await handleMockGitHubSignIn();
    }
    return {
      success: false,
      message: error.message || "GitHub login failed. Please try again."
    };
  }
}

/**
 * 4b. ĐĂNG NHẬP TÀI KHOẢN TESTER (Supabase Email/Password Auth + Đồng bộ profiles)
 * Cho phép nhập tên đăng nhập ngắn (vd: "examiner" -> "examiner.speakie@gmail.com") hoặc email đầy đủ.
 */
async function signInAsTester(username, password) {
  const cleanUser = String(username || '').trim().toLowerCase();
  const cleanPass = String(password || '');
  if (!cleanUser || !cleanPass) {
    return { success: false, message: 'Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.' };
  }

  if (typeof initSupabase === 'function' && !supabaseClient) {
    supabaseClient = initSupabase();
  }
  if (!supabaseClient) {
    return { success: false, message: 'Không thể kết nối máy chủ Supabase. Vui lòng thử lại.' };
  }

  // Ánh xạ tên đăng nhập tester (vd: "examiner") sang email Supabase Auth tương ứng
  const email = cleanUser.includes('@') ? cleanUser : `${cleanUser}.speakie@gmail.com`;

  try {
    // Xóa phiên cục bộ cũ nếu có
    try { await supabaseClient.auth.signOut({ scope: 'local' }); } catch (e) {}

    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: email,
      password: cleanPass
    });

    if (error || !data?.user) {
      const msg = (error?.message || '').toLowerCase();
      if (msg.includes('email not confirmed')) {
        return { success: false, message: 'Tài khoản Tester chưa được xác nhận trên Supabase Auth.' };
      }
      return { success: false, message: 'Sai tên đăng nhập hoặc mật khẩu Tester. Vui lòng kiểm tra lại!' };
    }

    const supaUser = data.user;
    const nick = (supaUser.user_metadata?.nickname || cleanUser.split('@')[0] || 'examiner').trim();
    const nickLower = nick.toLowerCase();
    const displayName = supaUser.user_metadata?.full_name || `${nick.charAt(0).toUpperCase() + nick.slice(1)} (Tester)`;

    // Đồng bộ hồ sơ vào bảng public.profiles trên Supabase
    try {
      await supabaseClient.from('profiles').upsert({
        id: supaUser.id,
        nickname: nick,
        nickname_lower: nickLower,
        full_name: displayName,
        email: supaUser.email,
        avatar_url: supaUser.user_metadata?.avatar_url || null,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
    } catch (profErr) {
      console.warn('Tester profile upsert warning:', profErr);
    }

    const cachedUser = {
      id: supaUser.id,
      uid: supaUser.id,
      email: supaUser.email,
      displayName: displayName,
      photoURL: supaUser.user_metadata?.avatar_url || null,
      nickname: nick,
      nicknameLower: nickLower,
      role: 'tester',
      user_metadata: supaUser.user_metadata || { nickname: nick, full_name: displayName }
    };

    localStorage.setItem(`speaKie_nick_${supaUser.id}`, nick);
    localStorage.setItem('speaKie_current_nickname', nick);
    localStorage.setItem('speaKie_user', JSON.stringify(cachedUser));

    return {
      success: true,
      user: cachedUser,
      needsNickname: false
    };
  } catch (err) {
    console.error('Tester login exception:', err);
    return { success: false, message: err.message || 'Đăng nhập Tester thất bại. Vui lòng thử lại.' };
  }
}
window.signInAsTester = signInAsTester;

/**
 * Chế độ kiểm thử GitHub Auth nhanh (Mock mode khi chưa bật GitHub OAuth trên Supabase)
 */
async function handleMockGitHubSignIn() {
  const username = typeof speaKiePrompt === 'function'
    ? await speaKiePrompt({
        title: "GitHub Username",
        message: "Enter your personal GitHub username to log in:",
        placeholder: "e.g. your_github_name",
        confirmText: "Continue",
        cancelText: "Cancel"
      })
    : null;
  if (!username) {
    return { success: false, error: 'CANCELLED', message: "Login was cancelled." };
  }
  const cleanUser = username.trim().toLowerCase();
  const mockId = 'gh_' + btoa(cleanUser).replace(/=/g, '');

  const userData = {
    id: mockId,
    uid: mockId,
    email: `${cleanUser}@users.noreply.github.com`,
    displayName: username,
    photoURL: `https://github.com/${cleanUser}.png`,
    nickname: cleanUser,
    nicknameLower: cleanUser,
    user_metadata: {
      user_name: cleanUser,
      full_name: username,
      avatar_url: `https://github.com/${cleanUser}.png`
    }
  };

  localStorage.setItem('speaKie_user', JSON.stringify(userData));
  localStorage.setItem(`speaKie_nick_${mockId}`, cleanUser);
  localStorage.setItem('speaKie_current_nickname', cleanUser);
  return {
    success: true,
    user: userData,
    needsNickname: false
  };
}

/**
 * 5. TỰ ĐỘNG ĐỒNG BỘ PHIÊN ĐĂNG NHẬP SUPABASE KHI TẢI TRANG (Hỗ trợ PKCE Code Exchange & Session)
 */
async function syncSupabaseAuthSession() {
  if (typeof initSupabase === 'function' && !supabaseClient) {
    supabaseClient = initSupabase();
  }
  if (!supabaseClient) return getCurrentUserSession();

  try {
    // 1. Kiểm tra nếu URL trả về có lỗi OAuth
    const urlParams = new URLSearchParams(window.location.search);
    const errorDesc = urlParams.get('error_description') || urlParams.get('error');
    if (errorDesc) {
      console.error("OAuth Error from URL:", errorDesc);
      if (typeof showToast === 'function') {
        showToast("Login error: " + decodeURIComponent(errorDesc), "error", 6000);
      }
      window.history.replaceState({}, document.title, window.location.pathname);
      return null;
    }

    // 2. Trao đổi mã PKCE 'code' để lấy Session nếu có trong URL
    const code = urlParams.get('code');
    if (code) {
      console.log("Phát hiện PKCE code trong URL, đang kích hoạt exchangeCodeForSession...");
      try {
        const { data: exData, error: exErr } = await supabaseClient.auth.exchangeCodeForSession(code);
        if (exErr) console.warn("exchangeCodeForSession error:", exErr);
      } catch (e) {
        console.warn("Exception in exchangeCodeForSession:", e);
      }
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    // 3. Đọc Session từ Supabase Client
    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (error || !session || !session.user) {
      return getCurrentUserSession();
    }

    const sbUser = session.user;

    // 4. Lấy Profile từ bảng profiles (nếu có)
    let profile = null;
    try {
      const { data } = await supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', sbUser.id)
        .maybeSingle();
      profile = data;
    } catch (e) {
      console.warn("Error reading profiles table:", e);
    }

    // 5. Khôi phục thông tin tài khoản: ƯU TIÊN 100% TÀI KHOẢN GITHUB CỦA CHÍNH NGƯỜI ĐĂNG NHẬP
    // Tuyệt đối không dùng lại nickname của người dùng khác lưu trước đó trong trình duyệt
    const githubUsername = sbUser.user_metadata?.user_name || 
                           sbUser.user_metadata?.preferred_username || 
                           (sbUser.email ? sbUser.email.split('@')[0] : null);

    const storedNickForThisUser = localStorage.getItem(`speaKie_nick_${sbUser.id}`);

    let resolvedNickname = profile?.nickname || 
                           sbUser.user_metadata?.nickname || 
                           storedNickForThisUser || 
                           githubUsername;

    // Kiểm tra tính khả dụng của nickname trên hệ thống
    if (resolvedNickname && resolvedNickname === githubUsername && !profile?.nickname) {
      const check = await checkNicknameAvailability(resolvedNickname, sbUser.id);
      if (!check.available && check.status !== 'own') {
        // Tên này đã có người đăng ký -> Yêu cầu người dùng đặt nickname độc nhất của riêng họ
        resolvedNickname = null;
      }
    }

    const resolvedNicknameLower = resolvedNickname ? resolvedNickname.toLowerCase() : null;
    const storedLocalAvatar = localStorage.getItem(`speaKie_avatar_${sbUser.id}`);
    const resolvedAvatar = profile?.avatar_url ||
                           sbUser.user_metadata?.custom_avatar_url ||
                           storedLocalAvatar ||
                           sbUser.user_metadata?.avatar_url ||
                           `https://api.dicebear.com/7.x/bottts/svg?seed=${sbUser.id}`;

    const sessionData = {
      id: sbUser.id,
      uid: sbUser.id,
      email: sbUser.email,
      displayName: profile?.full_name || sbUser.user_metadata?.full_name || sbUser.user_metadata?.user_name || (resolvedNickname ? `@${resolvedNickname}` : 'SpeaKie Learner'),
      photoURL: resolvedAvatar,
      nickname: resolvedNickname,
      nicknameLower: resolvedNicknameLower,
      user_metadata: sbUser.user_metadata
    };

    if (resolvedAvatar) {
      localStorage.setItem(`speaKie_avatar_${sbUser.id}`, resolvedAvatar);
    }

    if (resolvedNickname) {
      localStorage.setItem(`speaKie_nick_${sbUser.id}`, resolvedNickname);
      localStorage.setItem('speaKie_current_nickname', resolvedNickname);

      // Đồng bộ ngầm vào Supabase Auth Metadata để lần đăng nhập sau trên bất kỳ máy nào cũng không bị hỏi lại
      if (!sbUser.user_metadata?.nickname) {
        supabaseClient.auth.updateUser({
          data: {
            nickname: resolvedNickname,
            nickname_lower: resolvedNicknameLower
          }
        }).catch(() => {});
      }

      // Luôn đồng bộ vào bảng profiles trên Supabase (giữ nguyên avatar tùy chỉnh của người dùng!)
      supabaseClient.from('profiles').upsert({
        id: sbUser.id,
        email: sbUser.email || '',
        nickname: resolvedNickname,
        nickname_lower: resolvedNicknameLower,
        avatar_url: resolvedAvatar,
        full_name: sessionData.displayName,
        updated_at: new Date().toISOString()
      }).then(() => {}).catch(() => {});

      registerUserInDirectory(sessionData);
    }
    localStorage.setItem('speaKie_user', JSON.stringify(sessionData));
    return sessionData;

  } catch (err) {
    console.warn("Error syncing Supabase session:", err);
    return getCurrentUserSession();
  }
}

/**
 * 6. LẤY THÔNG TIN PHIÊN ĐĂNG NHẬP HIỆN TẠI
 * Chỉ trả về thông tin khi người dùng đã thực sự đăng nhập (hoặc đã lưu phiên)
 * Không tự ý sinh tài khoản giả lập nếu chưa có sự đồng ý của người dùng
 */
function getCurrentUserSession() {
  const stored = localStorage.getItem('speaKie_user');
  if (!stored) {
    return null;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return null;
  }
}

/**
 * Lưu tài khoản vào danh bạ người dùng SpeaKie để mọi tài khoản đều có thể tìm và kết bạn với nhau
 */
function registerUserInDirectory(userObj) {
  if (!userObj || !userObj.nickname) return;
  try {
    const cleanNick = String(userObj.nickname).trim().replace(/^@/, '');
    if (!cleanNick) return;
    const nickLower = cleanNick.toLowerCase();
    const uid = userObj.id || userObj.uid || ('usr_' + nickLower);
    const list = JSON.parse(localStorage.getItem('speaKie_registered_users') || '[]');
    const record = {
      id: uid,
      uid: uid,
      email: userObj.email || `${nickLower}@learner.speakie.app`,
      nickname: cleanNick,
      nicknameLower: nickLower,
      nickname_lower: nickLower,
      displayName: userObj.displayName || userObj.full_name || cleanNick,
      full_name: userObj.full_name || userObj.displayName || cleanNick,
      avatar_url: userObj.photoURL || userObj.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanNick}`,
      isGuest: Boolean(userObj.isGuest),
      updatedAt: new Date().toISOString()
    };
    const idx = list.findIndex(u =>
      (u.id && u.id === uid) ||
      (u.nicknameLower && u.nicknameLower === nickLower) ||
      (u.nickname && u.nickname.toLowerCase() === nickLower)
    );
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...record };
    } else {
      list.unshift(record);
    }
    localStorage.setItem('speaKie_registered_users', JSON.stringify(list));

    // Đồng bộ trực tiếp lên bảng community_directory trên Supabase Cloud để mọi máy khác đều tìm thấy người thật
    if (typeof initSupabase === 'function' && (typeof supabaseClient === 'undefined' || !supabaseClient)) {
      supabaseClient = initSupabase();
    }
    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
      supabaseClient.from('community_directory').upsert({
        nickname_lower: nickLower,
        user_id: String(uid),
        nickname: cleanNick,
        full_name: record.full_name,
        avatar_url: record.avatar_url,
        account_type: userObj.isGuest ? 'guest' : (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(uid)) ? 'github' : 'nickname'),
        updated_at: new Date().toISOString()
      }, { onConflict: 'nickname_lower' }).then(() => {}).catch(() => {});
    }
  } catch (e) {
    console.warn("Could not register user in local directory:", e);
  }
}

/**
 * Đăng nhập với vai trò Khách (Guest Learner)
 */
function signInAsGuest(customNickname = null) {
  // Xóa token Supabase cũ (nếu có) để không ghi đè phiên Guest
  Object.keys(localStorage).forEach(k => {
    if (k.startsWith('sb-')) localStorage.removeItem(k);
  });
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  const nick = customNickname ? customNickname.trim().replace(/^@/, '') : `guest_${randomSuffix}`;
  const guestId = 'guest_' + Math.random().toString(36).substring(2, 9);
  const guestUser = {
    uid: guestId,
    id: guestId,
    displayName: nick,
    email: `${nick}@guest.speakie.app`,
    nickname: nick,
    nicknameLower: nick.toLowerCase(),
    photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${nick}`,
    isGuest: true
  };
  localStorage.setItem('speaKie_user', JSON.stringify(guestUser));
  localStorage.setItem('speaKie_current_nickname', nick);
  registerUserInDirectory(guestUser);
  return guestUser;
}

/**
 * Đăng nhập / Đổi tài khoản nhanh bằng Nickname
 */
async function signInWithNickname(rawNickname) {
  const check = validateNicknameFormat(rawNickname);
  if (!check.valid) {
    throw new Error(check.message);
  }
  // Xóa token Supabase cũ (nếu có) để không ghi đè phiên Nickname
  Object.keys(localStorage).forEach(k => {
    if (k.startsWith('sb-')) localStorage.removeItem(k);
  });
  const cleanNick = check.nickname;
  const mockId = 'usr_' + btoa(cleanNick.toLowerCase()).replace(/=/g, '').substring(0, 16);
  
  const userRecord = {
    uid: mockId,
    id: mockId,
    displayName: cleanNick,
    email: `${cleanNick.toLowerCase()}@learner.speakie.app`,
    nickname: cleanNick,
    nicknameLower: cleanNick.toLowerCase(),
    photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanNick}`,
    isGuest: false
  };

  localStorage.setItem('speaKie_user', JSON.stringify(userRecord));
  localStorage.setItem(`speaKie_nick_${mockId}`, cleanNick);
  localStorage.setItem('speaKie_current_nickname', cleanNick);
  registerUserInDirectory(userRecord);
  return userRecord;
}

/**
 * 7. ĐĂNG XUẤT
 */
async function signOutUser() {
  if (typeof initSupabase === 'function' && !supabaseClient) {
    supabaseClient = initSupabase();
  }
  try {
    if (supabaseClient) {
      await supabaseClient.auth.signOut();
    }
  } catch (e) {
    console.warn("Error logging out of Supabase:", e);
  }
  // Xóa sạch toàn bộ session và token của người dùng hiện tại
  localStorage.removeItem('speaKie_user');
  localStorage.removeItem('speaKie_current_nickname');
  Object.keys(localStorage).forEach(k => {
    if (k.startsWith('sb-') || k.startsWith('speaKie_avatar_')) {
      localStorage.removeItem(k);
    }
  });
  sessionStorage.clear();
  window.location.href = 'landing.html';
}

/**
 * 8. ROUTE GUARD (Bảo vệ các trang chính như index.html)
 */
async function enforceRouteGuard() {
  const user = await syncSupabaseAuthSession();

  if (!user || (!user.id && !user.uid)) {
    window.location.replace('landing.html');
    return false;
  }

  if (!user.nickname || user.nickname.trim() === '') {
    if (typeof openRequiredNicknameModal === 'function') {
      openRequiredNicknameModal(user, false);
    }
    return false;
  }

  if (typeof updateUserProfileUI === 'function') {
    updateUserProfileUI(user);
  }
  return true;
}

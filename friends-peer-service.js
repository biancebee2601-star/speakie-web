/**
 * SPEAKIE - REAL-USER FRIENDS & PEER REVIEW SERVICE
 * 100% người thật, việc thật:
 * - Tìm kiếm trực tiếp mọi tài khoản thật từ Supabase Cloud (`community_directory` & `profiles`)
 *   và danh bạ tài khoản cục bộ (`speaKie_registered_users`), KHÔNG hiển thị tài khoản mẫu giả lập.
 * - Gửi / nhận / chấp nhận / từ chối lời mời kết bạn 2 chiều đồng bộ trực tiếp lên Supabase (`community_friendships`).
 */

const DEFAULT_COMMUNITY_USERS = [];

class FriendsPeerService {
  constructor() {
    this.initStorage();
  }

  getActiveUser(passedUser = null) {
    if (passedUser && (passedUser.nickname || passedUser.id || passedUser.uid)) return passedUser;
    try {
      return JSON.parse(localStorage.getItem('speaKie_user') || 'null');
    } catch (e) {
      return null;
    }
  }

  getActiveNickLower(passedUser = null) {
    const u = this.getActiveUser(passedUser);
    return (u?.nickname || u?.nicknameLower || '').trim().toLowerCase();
  }

  getSupabase() {
    if (typeof initSupabase === 'function' && (typeof supabaseClient === 'undefined' || !supabaseClient)) {
      supabaseClient = initSupabase();
    }
    return (typeof supabaseClient !== 'undefined' && supabaseClient) ? supabaseClient : null;
  }

  initStorage() {
    if (!localStorage.getItem('speaKie_global_friendships')) {
      localStorage.setItem('speaKie_global_friendships', JSON.stringify([]));
    }
    if (!localStorage.getItem('speaKie_peer_reviews')) {
      localStorage.setItem('speaKie_peer_reviews', JSON.stringify([]));
    }
  }

  getGlobalFriendships() {
    try {
      return JSON.parse(localStorage.getItem('speaKie_global_friendships') || '[]');
    } catch (e) {
      return [];
    }
  }

  saveGlobalFriendships(list) {
    localStorage.setItem('speaKie_global_friendships', JSON.stringify(list || []));
  }

  /**
   * CẬP NHẬT AVATAR MỚI TRONG TOÀN BỘ QUAN HỆ BẠN BÈ CỤC BỘ
   */
  updateUserAvatarEverywhere(nickname, newAvatarUrl) {
    const key = (nickname || '').trim().toLowerCase();
    if (!key || !newAvatarUrl) return;
    const globalList = this.getGlobalFriendships();
    let changed = false;
    globalList.forEach(rel => {
      if ((rel.senderNickname || '').toLowerCase() === key) {
        rel.senderAvatar = newAvatarUrl;
        changed = true;
      }
      if ((rel.receiverNickname || '').toLowerCase() === key) {
        rel.receiverAvatar = newAvatarUrl;
        changed = true;
      }
    });
    if (changed) this.saveGlobalFriendships(globalList);
  }

  /**
   * ĐỒNG BỘ BẠN BÈ, LỜI MỜI KẾT BẠN & AVATAR MỚI NHẤT TỪ SUPABASE CLOUD (SONG SONG + CHỐNG TRÙNG LẶP)
   */
  async syncFromSupabase(currentUser = null, options = {}) {
    const myNick = this.getActiveNickLower(currentUser);
    const sb = this.getSupabase();
    if (!myNick || !sb) return;

    const force = Boolean(options && options.force);
    const now = Date.now();
    if (!force && this._lastSyncAt && (now - this._lastSyncAt < 2000) && this._lastSyncNick === myNick) {
      return;
    }
    if (this._inFlightSync) {
      return this._inFlightSync;
    }

    this._inFlightSync = (async () => {
      try {
        // Chạy SONG SONG cả 2 truy vấn friendships & peer_reviews để giảm 50% thời gian chờ
        const [friendRes, peerRes] = await Promise.all([
          sb.from('community_friendships')
            .select('*')
            .or(`sender_nickname.ilike.${myNick},receiver_nickname.ilike.${myNick}`)
            .order('updated_at', { ascending: false }),
          sb.from('community_peer_reviews')
            .select('*')
            .or(`sender_nickname.ilike.${myNick},receiver_nickname.ilike.${myNick}`)
            .order('submitted_at', { ascending: false })
            .limit(50)
        ]);

        // 1. Xử lý Friendships
        if (!friendRes.error && Array.isArray(friendRes.data)) {
          const rows = friendRes.data;
          const allNicks = Array.from(new Set(
            rows.flatMap(r => [
              (r.sender_nickname || '').toLowerCase(),
              (r.receiver_nickname || '').toLowerCase()
            ]).filter(Boolean)
          ));

          // Cache avatar trong bộ nhớ 30 giây để tránh gọi thêm 1 round-trip thừa mỗi lần sync
          this._avatarMapCache = this._avatarMapCache || {};
          const needAvatarRefresh = allNicks.length > 0 && (
            !this._lastAvatarFetchAt ||
            (Date.now() - this._lastAvatarFetchAt > 30000) ||
            allNicks.some(n => !this._avatarMapCache[n])
          );

          if (needAvatarRefresh) {
            try {
              const { data: dirRows } = await sb
                .from('community_directory')
                .select('nickname_lower, avatar_url, full_name')
                .in('nickname_lower', allNicks);
              (dirRows || []).forEach(d => {
                if (d.nickname_lower) {
                  this._avatarMapCache[d.nickname_lower] = {
                    avatar_url: d.avatar_url,
                    full_name: d.full_name
                  };
                }
              });
              this._lastAvatarFetchAt = Date.now();
            } catch (e) {}
          }

          const latestAvatarMap = this._avatarMapCache;
          const prevGlobalList = this.getGlobalFriendships();
          const otherUsersRecords = prevGlobalList.filter(g => {
            const sKey = (g.senderNickname || '').toLowerCase();
            const rKey = (g.receiverNickname || '').toLowerCase();
            return sKey !== myNick && rKey !== myNick;
          });

          const syncedMine = rows.map(r => {
            const sKey = (r.sender_nickname || '').toLowerCase();
            const rKey = (r.receiver_nickname || '').toLowerCase();
            const sDir = latestAvatarMap[sKey];
            const rDir = latestAvatarMap[rKey];

            return {
              id: r.id,
              senderNickname: r.sender_nickname,
              senderName: sDir?.full_name || r.sender_name || r.sender_nickname,
              senderAvatar: sDir?.avatar_url || r.sender_avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${r.sender_nickname}`,
              receiverNickname: r.receiver_nickname,
              receiverName: rDir?.full_name || r.receiver_name || r.receiver_nickname,
              receiverAvatar: rDir?.avatar_url || r.receiver_avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${r.receiver_nickname}`,
              status: r.status,
              createdAt: r.created_at,
              updatedAt: r.updated_at
            };
          });

          this.saveGlobalFriendships([...syncedMine, ...otherUsersRecords]);
        }

        // 2. Xử lý Peer Reviews
        if (!peerRes.error && Array.isArray(peerRes.data)) {
          const syncedReviews = peerRes.data.map(r => ({
            id: r.id,
            senderNickname: r.sender_nickname,
            senderName: r.sender_name || r.sender_nickname,
            senderAvatar: r.sender_avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${r.sender_nickname}`,
            receiverNickname: r.receiver_nickname,
            targetSound: r.target_sound || '/z/',
            topic: r.topic || 'Travel & Tourism',
            level: r.level || 'Practice',
            text: r.text || '',
            transcript: r.transcript || null,
            audioUrl: r.audio_url || null,
            notes: r.notes || '',
            submittedAt: r.submitted_at,
            status: r.status || 'pending_review',
            feedback: r.feedback || null
          }));
          localStorage.setItem('speaKie_peer_reviews', JSON.stringify(syncedReviews));

          // Tự động lưu vào Personal Notebook của CHÍNH NGƯỜI HỌC (sender) khi bạn bè chấm "Needs More Practice"
          try {
            const rawNb = localStorage.getItem('speaKie_notebook');
            const nbList = rawNb ? JSON.parse(rawNb) : [];
            let nbChanged = false;
            syncedReviews.forEach(r => {
              const sNick = (r.senderNickname || '').trim().toLowerCase();
              const revNick = (r.feedback?.reviewerNickname || '').trim().toLowerCase();
              const isMine = (sNick === myNick);
              const isNeedsPractice = (r.status === 'reviewed' || Boolean(r.feedback)) &&
                (!revNick || revNick !== myNick) &&
                (r.feedback?.rating === 'needs_practice' || r.feedback?.rating === 'needs_review' || (r.feedback?.score && r.feedback.score < 80));
              if (!isMine || !isNeedsPractice) return;

              const nbId = 'nb_peer_' + r.id;
              if (!nbList.some(e => e.id === nbId)) {
                const cleanSound = (r.targetSound || 'z').replace(/\//g, '').trim();
                nbList.unshift({
                  id: nbId,
                  sound: cleanSound || 'z',
                  source: 'pair',
                  word: r.text || `Sound /${cleanSound}/ practice`,
                  ipa: `/${cleanSound}/`,
                  meaning: `Flagged by @${r.feedback?.reviewerNickname || r.receiverNickname || 'Partner'} (Needs Practice)`,
                  level: r.level || 'B1',
                  status: 'active',
                  note: `[Feedback from @${r.feedback?.reviewerNickname || r.receiverNickname || 'Partner'}]: ${r.feedback?.comments || 'Needs more practice on crisp final consonant release.'}`,
                  date: r.feedback?.reviewedAt ? new Date(r.feedback.reviewedAt).toLocaleDateString('vi-VN') : new Date().toLocaleDateString('vi-VN')
                });
                nbChanged = true;
              }
            });
            if (nbChanged) {
              localStorage.setItem('speaKie_notebook', JSON.stringify(nbList));
              if (typeof window.reloadNotebookFromStorage === 'function') {
                window.reloadNotebookFromStorage();
              } else {
                if (typeof window.updateNotebookStats === 'function') window.updateNotebookStats();
                if (typeof window.renderNotebookList === 'function') window.renderNotebookList();
              }
              if (typeof window.speaKieNotify === 'function') {
                window.speaKieNotify('📌 New Peer Check feedback ("Needs More Practice") was automatically saved to your Personal Notebook!', 'info', 4500);
              }
            }
          } catch (nbErr) {
            console.warn("Auto-sync peer feedback to Personal Notebook error:", nbErr);
          }
        }

        this._lastSyncAt = Date.now();
        this._lastSyncNick = myNick;
      } catch (e) {
        console.warn("Supabase parallel sync error:", e);
      } finally {
        this._inFlightSync = null;
      }
    })();

    return this._inFlightSync;
  }

  /**
   * ĐĂNG KÝ SUPABASE REALTIME ĐỂ NHẬN CẬP NHẬT TỨC THÌ (< 500ms)
   */
  subscribeRealtime(currentUser = null, onUpdate = null) {
    const sb = this.getSupabase();
    const myNick = this.getActiveNickLower(currentUser);
    if (!sb || !myNick || typeof sb.channel !== 'function') return;
    if (this._realtimeSubscribedNick === myNick) return;

    try {
      if (this._realtimeChannel) {
        sb.removeChannel(this._realtimeChannel);
      }
      this._realtimeSubscribedNick = myNick;
      let debounceTimer = null;
      const triggerRefresh = () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          this.syncFromSupabase(currentUser, { force: true }).then(() => {
            if (typeof onUpdate === 'function') onUpdate();
          }).catch(() => {});
        }, 250);
      };

      this._realtimeChannel = sb
        .channel(`speakie_live_${myNick}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'community_friendships' }, triggerRefresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'community_peer_reviews' }, triggerRefresh)
        .subscribe();
    } catch (e) {
      console.warn("Supabase realtime subscribe skipped:", e);
    }
  }

  /**
   * LẤY DANH SÁCH BẠN BÈ THẬT CỦA NGƯỜI DÙNG HIỆN TẠI (100% NGƯỜI THẬT)
   */
  getFriends(currentUser = null) {
    const myNick = this.getActiveNickLower(currentUser);
    if (!myNick) return [];
    const friendsMap = new Map();

    const globalList = this.getGlobalFriendships();
    globalList.forEach(rel => {
      if (rel.status !== 'accepted') return;
      const sNick = (rel.senderNickname || '').toLowerCase();
      const rNick = (rel.receiverNickname || '').toLowerCase();
      if (sNick === myNick && rNick && rNick !== myNick) {
        friendsMap.set(rNick, {
          id: rel.receiverId || ('usr_' + rNick),
          nickname: rel.receiverNickname,
          full_name: rel.receiverName || rel.receiverNickname,
          avatar_url: rel.receiverAvatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${rel.receiverNickname}`,
          status: 'friends',
          since: rel.updatedAt || rel.createdAt || new Date().toISOString()
        });
      } else if (rNick === myNick && sNick && sNick !== myNick) {
        friendsMap.set(sNick, {
          id: rel.senderId || ('usr_' + sNick),
          nickname: rel.senderNickname,
          full_name: rel.senderName || rel.senderNickname,
          avatar_url: rel.senderAvatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${rel.senderNickname}`,
          status: 'friends',
          since: rel.updatedAt || rel.createdAt || new Date().toISOString()
        });
      }
    });

    return Array.from(friendsMap.values());
  }

  /**
   * LẤY LỜI MỜI KẾT BẠN THẬT ĐANG CHỜ GỬI TỚI NGƯỜI DÙNG HIỆN TẠI
   */
  getPendingRequests(currentUser = null) {
    const myNick = this.getActiveNickLower(currentUser);
    if (!myNick) return [];
    const reqsMap = new Map();

    const globalList = this.getGlobalFriendships();
    globalList.forEach(rel => {
      if (rel.status !== 'pending') return;
      const rNick = (rel.receiverNickname || '').toLowerCase();
      const sNick = (rel.senderNickname || '').toLowerCase();
      if (rNick === myNick && sNick && sNick !== myNick) {
        reqsMap.set(sNick, {
          id: rel.id,
          senderId: rel.senderId || ('usr_' + sNick),
          senderNickname: rel.senderNickname,
          senderName: rel.senderName || rel.senderNickname,
          senderAvatar: rel.senderAvatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${rel.senderNickname}`,
          status: 'pending',
          sentAt: rel.createdAt
        });
      }
    });

    return Array.from(reqsMap.values());
  }

  getPeerReviews() {
    return JSON.parse(localStorage.getItem('speaKie_peer_reviews') || '[]');
  }

  /**
   * TÌM KIẾM 100% NGƯỜI DÙNG THẬT ĐÃ TẠO TÀI KHOẢN TRÊN SPEAKIE (SIÊU NHANH - CACHE + SONG SONG)
   */
  async searchUsers(query = '', currentNickname = '') {
    const clean = (query || '').trim().toLowerCase().replace(/^@/, '');
    const myNickLower = (currentNickname || this.getActiveNickLower() || '').toLowerCase();
    const sb = this.getSupabase();

    const userMap = new Map();
    const cacheValid = this._dirCache && this._dirCacheAt && (Date.now() - this._dirCacheAt < 20000);

    if (cacheValid && !clean) {
      this._dirCache.forEach(u => {
        const key = (u.nickname || '').toLowerCase();
        if (key && key !== myNickLower) userMap.set(key, u);
      });
    } else if (cacheValid && clean) {
      this._dirCache.forEach(u => {
        const key = (u.nickname || '').toLowerCase();
        const nameLower = (u.full_name || '').toLowerCase();
        if (key && key !== myNickLower && (key.includes(clean) || nameLower.includes(clean))) {
          userMap.set(key, u);
        }
      });
    } else if (sb) {
      // Chạy SONG SONG syncFromSupabase + community_directory + profiles trong 1 round-trip duy nhất!
      try {
        const [, dirRes, profRes] = await Promise.all([
          this.syncFromSupabase(),
          sb.from('community_directory')
            .select('user_id, nickname, nickname_lower, full_name, avatar_url, account_type')
            .order('updated_at', { ascending: false })
            .limit(50),
          sb.from('profiles')
            .select('id, nickname, nickname_lower, full_name, avatar_url')
            .order('updated_at', { ascending: false })
            .limit(50)
        ]);

        const allCloudMap = new Map();
        if (!dirRes.error && Array.isArray(dirRes.data)) {
          dirRes.data.forEach(u => {
            const nick = (u.nickname || '').trim();
            if (!nick) return;
            const key = nick.toLowerCase();
            allCloudMap.set(key, {
              id: u.user_id || ('usr_' + key),
              nickname: nick,
              full_name: u.full_name || nick,
              avatar_url: u.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${nick}`,
              account_type: u.account_type || 'github',
              source: 'cloud'
            });
          });
        }
        if (!profRes.error && Array.isArray(profRes.data)) {
          profRes.data.forEach(u => {
            const nick = (u.nickname || '').trim();
            if (!nick) return;
            const key = nick.toLowerCase();
            if (!allCloudMap.has(key)) {
              allCloudMap.set(key, {
                id: u.id,
                nickname: nick,
                full_name: u.full_name || nick,
                avatar_url: u.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${nick}`,
                account_type: 'github',
                source: 'cloud'
              });
            }
          });
        }

        this._dirCache = Array.from(allCloudMap.values());
        this._dirCacheAt = Date.now();

        this._dirCache.forEach(u => {
          const key = u.nickname.toLowerCase();
          if (key === myNickLower) return;
          if (!clean || key.includes(clean) || (u.full_name || '').toLowerCase().includes(clean)) {
            userMap.set(key, u);
          }
        });
      } catch (e) {
        console.warn("Supabase parallel search error:", e);
      }
    }

    // 3. Bổ sung tài khoản thật đã tạo cục bộ trên trình duyệt này (khi offline)
    try {
      const localUsers = JSON.parse(localStorage.getItem('speaKie_registered_users') || '[]');
      localUsers.forEach(u => {
        const nick = (u.nickname || '').trim();
        if (!nick) return;
        const key = nick.toLowerCase();
        if (key === myNickLower) return;
        const fullName = (u.full_name || u.displayName || nick);
        const matches = !clean || key.includes(clean) || fullName.toLowerCase().includes(clean);
        if (matches && !userMap.has(key)) {
          userMap.set(key, {
            id: u.id || u.uid || ('usr_' + key),
            nickname: nick,
            full_name: fullName,
            avatar_url: u.avatar_url || u.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${nick}`,
            source: 'local'
          });
        }
      });
    } catch (e) {}

    const results = Array.from(userMap.values());

    // Bổ sung trạng thái quan hệ bạn bè theo đúng tài khoản đang đăng nhập
    const friends = this.getFriends();
    const pendingReceived = this.getPendingRequests();
    const globalList = this.getGlobalFriendships();

    return results.map(u => {
      const uKey = u.nickname.toLowerCase();
      let relationship = 'none';
      let pendingRequestId = null;

      if (friends.some(f => (f.nickname || '').toLowerCase() === uKey)) {
        relationship = 'friends';
      } else {
        const incoming = pendingReceived.find(r => (r.senderNickname || '').toLowerCase() === uKey);
        if (incoming) {
          relationship = 'pending_received';
          pendingRequestId = incoming.id;
        } else {
          const outgoing = globalList.find(g =>
            g.status === 'pending' &&
            (g.senderNickname || '').toLowerCase() === myNickLower &&
            (g.receiverNickname || '').toLowerCase() === uKey
          );
          if (outgoing) {
            relationship = 'pending_sent';
          }
        }
      }
      return { ...u, relationship, pendingRequestId };
    });
  }

  /**
   * GỬI LỜI MỜI KẾT BẠN THẬT (2 CHIỀU + LƯU TRỰC TIẾP LÊN SUPABASE CLOUD)
   */
  async sendFriendRequest(targetUser, currentUser = null) {
    const me = this.getActiveUser(currentUser);
    if (!me || !me.nickname) {
      return { success: false, message: 'Please log in to send friend requests.' };
    }
    const myNick = me.nickname.trim();
    const myNickLower = myNick.toLowerCase();
    const targetNick = (targetUser?.nickname || '').trim();
    const targetNickLower = targetNick.toLowerCase();

    if (!targetNickLower || targetNickLower === myNickLower) {
      return { success: false, message: 'Invalid target user.' };
    }

    const globalList = this.getGlobalFriendships();

    // Nếu đối phương đã gửi lời mời cho mình -> Tự động chấp nhận kết bạn luôn!
    const existingIncoming = globalList.find(g =>
      g.status === 'pending' &&
      (g.senderNickname || '').toLowerCase() === targetNickLower &&
      (g.receiverNickname || '').toLowerCase() === myNickLower
    );
    if (existingIncoming) {
      return await this.acceptFriendRequest(existingIncoming.id);
    }

    const nowIso = new Date().toISOString();
    const reqId = `fr_${myNickLower}__${targetNickLower}`;
    const existingIdx = globalList.findIndex(g =>
      g.id === reqId ||
      ((g.senderNickname || '').toLowerCase() === myNickLower && (g.receiverNickname || '').toLowerCase() === targetNickLower)
    );

    if (existingIdx >= 0 && globalList[existingIdx].status === 'accepted') {
      return { success: true, message: `You and @${targetNick} are already friends!` };
    }

    const reqRecord = {
      id: reqId,
      senderId: me.id || me.uid || ('usr_' + myNickLower),
      senderNickname: myNick,
      senderName: me.displayName || me.full_name || myNick,
      senderAvatar: me.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${myNick}`,
      receiverId: targetUser.id || ('usr_' + targetNickLower),
      receiverNickname: targetNick,
      receiverName: targetUser.full_name || targetNick,
      receiverAvatar: targetUser.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${targetNick}`,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso
    };

    if (existingIdx >= 0) {
      globalList[existingIdx] = reqRecord;
    } else {
      globalList.unshift(reqRecord);
    }
    this.saveGlobalFriendships(globalList);

    // Ghi trực tiếp lên Supabase `community_friendships` để người bạn trên máy khác nhận được ngay
    const sb = this.getSupabase();
    if (sb) {
      try {
        await sb.from('community_friendships').upsert({
          id: reqId,
          sender_nickname: myNick,
          sender_name: reqRecord.senderName,
          sender_avatar: reqRecord.senderAvatar,
          receiver_nickname: targetNick,
          receiver_name: reqRecord.receiverName,
          receiver_avatar: reqRecord.receiverAvatar,
          status: 'pending',
          created_at: nowIso,
          updated_at: nowIso
        }, { onConflict: 'id' });
      } catch (e) {
        console.warn("Supabase community_friendships upsert error:", e);
      }
    }

    return { success: true, message: `Friend request sent to @${targetNick}!` };
  }

  /**
   * CHẤP NHẬN LỜI MỜI KẾT BẠN (ĐỒNG BỘ 2 CHIỀU LÊN SUPABASE)
   */
  async acceptFriendRequest(requestId) {
    const globalList = this.getGlobalFriendships();
    const globalReq = globalList.find(r => r.id === requestId);
    if (!globalReq) return { success: false, message: 'Friend request not found.' };

    const nowIso = new Date().toISOString();
    globalReq.status = 'accepted';
    globalReq.updatedAt = nowIso;
    this.saveGlobalFriendships(globalList);

    const sb = this.getSupabase();
    if (sb) {
      try {
        await sb
          .from('community_friendships')
          .update({ status: 'accepted', updated_at: nowIso })
          .eq('id', requestId);
      } catch (e) {
        console.warn("Supabase acceptFriendRequest error:", e);
      }
    }

    return { success: true, message: `You and @${globalReq.senderNickname} are now friends on SpeaKie!` };
  }

  /**
   * TỪ CHỐI LỜI MỜI KẾT BẠN
   */
  async declineFriendRequest(requestId) {
    const globalList = this.getGlobalFriendships();
    const globalReq = globalList.find(r => r.id === requestId);
    if (!globalReq) return { success: false, message: 'Friend request not found.' };

    const nowIso = new Date().toISOString();
    globalReq.status = 'declined';
    globalReq.updatedAt = nowIso;
    this.saveGlobalFriendships(globalList);

    const sb = this.getSupabase();
    if (sb) {
      try {
        await sb
          .from('community_friendships')
          .update({ status: 'declined', updated_at: nowIso })
          .eq('id', requestId);
      } catch (e) {
        console.warn("Supabase declineFriendRequest error:", e);
      }
    }
    return { success: true, message: 'Friend request removed.' };
  }

  /**
   * HUỶ KẾT BẠN (UNFRIEND) - ĐỒNG BỘ 2 CHIỀU LÊN SUPABASE (CẢ 2 BÊN ĐỀU MẤT KẾT BẠN)
   */
  async unfriend(friendNickname, currentUser = null) {
    const myNickLower = this.getActiveNickLower(currentUser);
    const targetNick = (friendNickname || '').trim();
    const targetNickLower = targetNick.toLowerCase();
    if (!myNickLower || !targetNickLower) {
      return { success: false, message: 'Invalid user.' };
    }

    const nowIso = new Date().toISOString();
    const globalList = this.getGlobalFriendships();
    const matchedIds = [];

    globalList.forEach(g => {
      const s = (g.senderNickname || '').toLowerCase();
      const r = (g.receiverNickname || '').toLowerCase();
      if ((s === myNickLower && r === targetNickLower) || (s === targetNickLower && r === myNickLower)) {
        g.status = 'declined';
        g.updatedAt = nowIso;
        if (g.id) matchedIds.push(g.id);
      }
    });
    this.saveGlobalFriendships(globalList);

    const sb = this.getSupabase();
    if (sb) {
      try {
        // Cập nhật status='declined' theo CẢ 2 CHIỀU (sender->receiver VÀ receiver->sender)
        // để bất kể ai gửi lời mời trước hay id dòng là gì thì CẢ 2 BÊN đều mất kết bạn trên Supabase!
        await Promise.all([
          sb.from('community_friendships')
            .update({ status: 'declined', updated_at: nowIso })
            .ilike('sender_nickname', myNickLower)
            .ilike('receiver_nickname', targetNickLower),
          sb.from('community_friendships')
            .update({ status: 'declined', updated_at: nowIso })
            .ilike('sender_nickname', targetNickLower)
            .ilike('receiver_nickname', myNickLower),
          matchedIds.length > 0
            ? sb.from('community_friendships')
                .update({ status: 'declined', updated_at: nowIso })
                .in('id', matchedIds)
            : Promise.resolve()
        ]);
      } catch (e) {
        console.warn("Supabase unfriend error:", e);
      }
    }

    return { success: true, message: `Removed @${targetNick} from your friends list.` };
  }

  /**
   * GỬI FILE GHI ÂM CHO BẠN BÈ ĐỂ PEER REVIEW (ĐỒNG BỘ TRỰC TIẾP LÊN SUPABASE CLOUD)
   */
  sendRecordingForReview({ friendNickname, targetSound, topic, level, text, transcript, notes, audioUrl, currentUser }) {
    const me = this.getActiveUser(currentUser) || {};
    const senderNick = me.nickname || 'study_partner';
    const senderName = me.displayName || me.full_name || senderNick;
    const senderAvatar = me.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${senderNick}`;
    const nowIso = new Date().toISOString();

    const reviews = this.getPeerReviews();
    const newReview = {
      id: 'pr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      senderNickname: senderNick,
      senderName: senderName,
      senderAvatar: senderAvatar,
      receiverNickname: friendNickname,
      targetSound: targetSound || '/z/',
      topic: topic || 'Travel & Tourism',
      level: level || 'Practice',
      text: text,
      transcript: transcript || null,
      audioUrl: audioUrl || null,
      notes: notes || '',
      submittedAt: nowIso,
      status: 'pending_review',
      feedback: null
    };

    reviews.unshift(newReview);
    localStorage.setItem('speaKie_peer_reviews', JSON.stringify(reviews));

    // Đồng bộ trực tiếp lên Supabase `community_peer_reviews` để bạn bè ở máy khác nghe và chấm bài ngay
    const sb = this.getSupabase();
    if (sb) {
      sb.from('community_peer_reviews').upsert({
        id: newReview.id,
        sender_nickname: newReview.senderNickname,
        sender_name: newReview.senderName,
        sender_avatar: newReview.senderAvatar,
        receiver_nickname: newReview.receiverNickname,
        target_sound: newReview.targetSound,
        topic: newReview.topic,
        level: newReview.level,
        text: newReview.text,
        transcript: newReview.transcript,
        audio_url: newReview.audioUrl,
        notes: newReview.notes,
        status: 'pending_review',
        feedback: null,
        submitted_at: nowIso,
        updated_at: nowIso
      }, { onConflict: 'id' }).then(() => {}).catch(err => console.warn("Supabase peer review upload:", err));
    }

    return { success: true, review: newReview };
  }

  /**
   * GỬI NHẬN XÉT PEER REVIEW DỰA TRÊN 4 TIÊU CHÍ FINAL SOUND (ĐỒNG BỘ SUPABASE)
   */
  submitPeerReviewFeedback(reviewId, feedbackData, reviewerUser) {
    const reviews = this.getPeerReviews();
    const review = reviews.find(r => r.id === reviewId);
    if (!review) return { success: false, message: 'Submission not found.' };

    const nowIso = new Date().toISOString();
    review.status = 'reviewed';
    review.feedback = {
      reviewerNickname: reviewerUser.nickname || 'study_partner',
      reviewedAt: nowIso,
      rating: feedbackData.rating || (feedbackData.score >= 80 ? 'completed' : 'needs_practice'),
      score: feedbackData.score || (feedbackData.rating === 'completed' ? 95 : 75),
      comments: feedbackData.comments || '',
      mistakeWords: feedbackData.mistakeWords || []
    };

    localStorage.setItem('speaKie_peer_reviews', JSON.stringify(reviews));

    const sb = this.getSupabase();
    if (sb) {
      sb.from('community_peer_reviews')
        .update({
          status: 'reviewed',
          feedback: review.feedback,
          updated_at: nowIso
        })
        .eq('id', reviewId)
        .then(() => {}).catch(err => console.warn("Supabase peer feedback update:", err));
    }

    // KHÔNG ghi vào Personal Notebook của người chấm (reviewer).
    // Khi người học (sender) đồng bộ từ Supabase trong syncFromSupabase(), hệ thống sẽ TỰ ĐỘNG lưu vào Personal Notebook của chính bạn đó!
    return {
      success: true,
      message: (review.feedback.rating === 'needs_practice')
        ? `Feedback sent to @${review.senderNickname}! Automatically saved to @${review.senderNickname}'s Personal Notebook.`
        : `Peer Review feedback sent to @${review.senderNickname}!`
    };
  }
}

window.friendsPeerService = new FriendsPeerService();

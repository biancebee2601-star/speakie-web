/**
 * SPEAKIE - IN-APP NOTIFICATION, CONFIRM & PROMPT UI SYSTEM
 * Thay thế hoàn toàn các hộp thoại mặc định của trình duyệt (alert, confirm, prompt)
 * bằng giao diện thông báo đồng bộ theo phong cách đại dương của SpeaKie.
 */
(function () {
  if (typeof window === 'undefined' || window.__speaKieNotifyInitialized) return;
  window.__speaKieNotifyInitialized = true;

  function injectStyles() {
    if (document.getElementById('speaKieNotifyStyles')) return;
    const style = document.createElement('style');
    style.id = 'speaKieNotifyStyles';
    style.textContent = `
      #speaKieToastStack {
        position: fixed;
        top: 1.25rem;
        right: 1.25rem;
        z-index: 2147483000;
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
        max-width: min(420px, calc(100vw - 2rem));
        pointer-events: none;
      }
      .sk-toast {
        pointer-events: auto;
        display: flex;
        align-items: flex-start;
        gap: 0.7rem;
        padding: 0.9rem 1.05rem;
        border-radius: 16px;
        background: rgba(255, 255, 255, 0.97);
        border: 1.5px solid #bfdbfe;
        box-shadow: 0 14px 32px rgba(30, 58, 138, 0.16), 0 4px 10px rgba(37, 99, 235, 0.08);
        color: #1e293b;
        font-family: 'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 0.92rem;
        font-weight: 700;
        line-height: 1.45;
        backdrop-filter: blur(12px);
        animation: skToastIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      html.dark .sk-toast {
        background: rgba(15, 23, 42, 0.96);
        border-color: #1e40af;
        color: #e0f2fe;
        box-shadow: 0 14px 32px rgba(0, 0, 0, 0.55);
      }
      .sk-toast.sk-toast-success { border-color: #86efac; background: rgba(240, 253, 244, 0.98); color: #14532d; }
      .sk-toast.sk-toast-warning { border-color: #fde047; background: rgba(254, 252, 232, 0.98); color: #713f12; }
      .sk-toast.sk-toast-error   { border-color: #fca5a5; background: rgba(254, 242, 242, 0.98); color: #7f1d1d; }
      html.dark .sk-toast.sk-toast-success { border-color: #16a34a; background: rgba(6, 78, 59, 0.96); color: #dcfce7; }
      html.dark .sk-toast.sk-toast-warning { border-color: #ca8a04; background: rgba(66, 32, 6, 0.96); color: #fef9c3; }
      html.dark .sk-toast.sk-toast-error   { border-color: #dc2626; background: rgba(69, 10, 10, 0.96); color: #fee2e2; }
      .sk-toast-icon {
        font-size: 1.15rem;
        line-height: 1.25;
        flex-shrink: 0;
      }
      .sk-toast-msg {
        flex: 1;
        word-break: break-word;
        white-space: pre-line;
      }
      .sk-toast-close {
        background: transparent;
        border: none;
        color: inherit;
        opacity: 0.55;
        cursor: pointer;
        font-size: 1rem;
        line-height: 1;
        padding: 0.15rem 0.25rem;
        border-radius: 6px;
        flex-shrink: 0;
      }
      .sk-toast-close:hover { opacity: 1; background: rgba(0, 0, 0, 0.06); }
      .sk-toast.sk-toast-out {
        animation: skToastOut 0.22s ease forwards;
      }
      @keyframes skToastIn {
        from { opacity: 0; transform: translateY(-10px) scale(0.96); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes skToastOut {
        from { opacity: 1; transform: translateY(0) scale(1); }
        to   { opacity: 0; transform: translateY(-8px) scale(0.96); }
      }

      /* In-app Confirm / Prompt Modal */
      #speaKieDialogOverlay {
        position: fixed;
        inset: 0;
        z-index: 2147483100;
        background: rgba(15, 23, 42, 0.48);
        backdrop-filter: blur(6px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 1rem;
        overscroll-behavior: none;
        touch-action: none;
      }
      #speaKieDialogOverlay.open {
        display: flex;
      }
      .sk-dialog-card {
        width: 100%;
        max-width: 420px;
        max-height: 85dvh;
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
        touch-action: pan-y;
        background: #ffffff;
        border: 1.5px solid #bfdbfe;
        border-radius: 22px;
        padding: 1.5rem 1.5rem 1.35rem;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.25);
        font-family: 'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        color: #1e293b;
        animation: skToastIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      .sk-dialog-header {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        margin-bottom: 0.65rem;
      }
      .sk-dialog-badge {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.25rem;
        background: #eff6ff;
        color: #2563eb;
        flex-shrink: 0;
      }
      .sk-dialog-badge.danger {
        background: #fef2f2;
        color: #ef4444;
      }
      .sk-dialog-title {
        margin: 0;
        font-size: 1.12rem;
        font-weight: 900;
        color: inherit;
      }
      .sk-dialog-msg {
        margin: 0 0 1.15rem;
        font-size: 0.94rem;
        font-weight: 600;
        color: #475569;
        line-height: 1.5;
        white-space: pre-line;
      }
      html.dark .sk-dialog-msg {
        color: #bae6fd;
      }
      .sk-dialog-input {
        width: 100%;
        padding: 0.72rem 0.9rem;
        border-radius: 12px;
        border: 1.5px solid #cbd5e1;
        font-family: inherit;
        font-size: 0.95rem;
        font-weight: 700;
        color: #1e293b;
        background: #f8fafc;
        outline: none;
        margin-bottom: 1.15rem;
        box-sizing: border-box;
      }
      .sk-dialog-input:focus {
        border-color: #2563eb;
        background: #ffffff;
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
      }
      html.dark .sk-dialog-input {
        background: #1e293b;
        border-color: #334155;
        color: #f8fafc;
      }
      .sk-dialog-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.65rem;
      }
      .sk-dialog-btn {
        padding: 0.65rem 1.2rem;
        border-radius: 12px;
        font-family: inherit;
        font-size: 0.9rem;
        font-weight: 800;
        cursor: pointer;
        border: 1.5px solid transparent;
        transition: all 0.18s ease;
      }
      .sk-dialog-btn-cancel {
        background: #f1f5f9;
        color: #475569;
        border-color: #e2e8f0;
      }
      .sk-dialog-btn-cancel:hover {
        background: #e2e8f0;
      }
      html.dark .sk-dialog-btn-cancel {
        background: #1e293b;
        color: #cbd5e1;
        border-color: #334155;
      }
      .sk-dialog-btn-confirm {
        background: linear-gradient(135deg, #2563eb 0%, #3b82f6 100%);
        color: #ffffff;
        box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
      }
      .sk-dialog-btn-confirm:hover {
        transform: translateY(-1px);
        box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35);
      }
      .sk-dialog-btn-confirm.danger {
        background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
        box-shadow: 0 4px 12px rgba(239, 68, 68, 0.25);
      }
    `;
    document.head.appendChild(style);
  }

  function ensureToastStack() {
    injectStyles();
    let stack = document.getElementById('speaKieToastStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'speaKieToastStack';
      document.body.appendChild(stack);
    }
    return stack;
  }

  function inferType(msg, explicitType) {
    if (explicitType) return explicitType;
    const s = String(msg || '').toLowerCase();
    if (s.includes('success') || s.includes('saved') || s.includes('copied') || s.includes('🎉') || s.includes('✅')) {
      return 'success';
    }
    if (s.includes('error') || s.includes('cannot') || s.includes('unable') || s.includes('failed') || s.includes('invalid')) {
      return 'error';
    }
    if (s.includes('please') || s.includes('empty') || s.includes('no ') || s.includes("haven't") || s.includes('already') || s.includes('needs microphone')) {
      return 'warning';
    }
    return 'info';
  }

  function speaKieNotify(message, type = null, duration = 4200) {
    if (!document.body) {
      window.addEventListener('DOMContentLoaded', () => speaKieNotify(message, type, duration), { once: true });
      return;
    }
    const stack = ensureToastStack();
    const resolvedType = inferType(message, type);
    const icons = { success: '✅', warning: '⚠️', error: '❌', info: '🦭' };

    const toast = document.createElement('div');
    toast.className = `sk-toast sk-toast-${resolvedType}`;
    toast.setAttribute('role', 'status');

    const iconEl = document.createElement('span');
    iconEl.className = 'sk-toast-icon';
    iconEl.textContent = icons[resolvedType] || '🦭';

    const msgEl = document.createElement('div');
    msgEl.className = 'sk-toast-msg';
    msgEl.textContent = String(message ?? '');

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sk-toast-close';
    closeBtn.setAttribute('aria-label', 'Close notification');
    closeBtn.textContent = '✕';

    let closed = false;
    const dismiss = () => {
      if (closed) return;
      closed = true;
      toast.classList.add('sk-toast-out');
      setTimeout(() => toast.remove(), 220);
    };
    closeBtn.onclick = dismiss;

    toast.appendChild(iconEl);
    toast.appendChild(msgEl);
    toast.appendChild(closeBtn);
    stack.appendChild(toast);

    if (duration > 0) {
      setTimeout(dismiss, duration);
    }
  }

  function ensureDialogOverlay() {
    injectStyles();
    let overlay = document.getElementById('speaKieDialogOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'speaKieDialogOverlay';
      document.body.appendChild(overlay);
    }
    return overlay;
  }

  function speaKieConfirm(optionsOrMessage) {
    return new Promise((resolve) => {
      const opts = typeof optionsOrMessage === 'string'
        ? { message: optionsOrMessage }
        : (optionsOrMessage || {});
      const title = opts.title || 'SpeaKie Confirmation';
      const message = opts.message || '';
      const confirmText = opts.confirmText || 'Confirm';
      const cancelText = opts.cancelText || 'Cancel';
      const danger = Boolean(opts.danger);

      const overlay = ensureDialogOverlay();
      overlay.innerHTML = '';

      const card = document.createElement('div');
      card.className = 'sk-dialog-card';
      card.innerHTML = `
        <div class="sk-dialog-header">
          <div class="sk-dialog-badge ${danger ? 'danger' : ''}">${danger ? '⚠️' : '🦭'}</div>
          <h4 class="sk-dialog-title"></h4>
        </div>
        <p class="sk-dialog-msg"></p>
        <div class="sk-dialog-actions">
          <button type="button" class="sk-dialog-btn sk-dialog-btn-cancel"></button>
          <button type="button" class="sk-dialog-btn sk-dialog-btn-confirm ${danger ? 'danger' : ''}"></button>
        </div>
      `;
      card.querySelector('.sk-dialog-title').textContent = title;
      card.querySelector('.sk-dialog-msg').textContent = message;
      const btnCancel = card.querySelector('.sk-dialog-btn-cancel');
      const btnConfirm = card.querySelector('.sk-dialog-btn-confirm');
      btnCancel.textContent = cancelText;
      btnConfirm.textContent = confirmText;

      const cleanup = (result) => {
        document.removeEventListener('keydown', onKey);
        overlay.classList.remove('open');
        overlay.innerHTML = '';
        resolve(result);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') cleanup(false);
        if (e.key === 'Enter') cleanup(true);
      };

      btnCancel.onclick = () => cleanup(false);
      btnConfirm.onclick = () => cleanup(true);
      overlay.onclick = (e) => { if (e.target === overlay) cleanup(false); };
      document.addEventListener('keydown', onKey);

      overlay.appendChild(card);
      overlay.classList.add('open');
      setTimeout(() => btnConfirm.focus(), 40);
    });
  }

  function speaKiePrompt(optionsOrMessage) {
    return new Promise((resolve) => {
      const opts = typeof optionsOrMessage === 'string'
        ? { message: optionsOrMessage }
        : (optionsOrMessage || {});
      const title = opts.title || 'SpeaKie Input';
      const message = opts.message || '';
      const placeholder = opts.placeholder || '';
      const defaultValue = opts.defaultValue || '';
      const confirmText = opts.confirmText || 'Continue';
      const cancelText = opts.cancelText || 'Cancel';

      const overlay = ensureDialogOverlay();
      overlay.innerHTML = '';

      const card = document.createElement('div');
      card.className = 'sk-dialog-card';
      card.innerHTML = `
        <div class="sk-dialog-header">
          <div class="sk-dialog-badge">🦭</div>
          <h4 class="sk-dialog-title"></h4>
        </div>
        <p class="sk-dialog-msg"></p>
        <input type="text" class="sk-dialog-input" autocomplete="off" />
        <div class="sk-dialog-actions">
          <button type="button" class="sk-dialog-btn sk-dialog-btn-cancel"></button>
          <button type="button" class="sk-dialog-btn sk-dialog-btn-confirm"></button>
        </div>
      `;
      card.querySelector('.sk-dialog-title').textContent = title;
      card.querySelector('.sk-dialog-msg').textContent = message;
      const input = card.querySelector('.sk-dialog-input');
      input.placeholder = placeholder;
      input.value = defaultValue;
      const btnCancel = card.querySelector('.sk-dialog-btn-cancel');
      const btnConfirm = card.querySelector('.sk-dialog-btn-confirm');
      btnCancel.textContent = cancelText;
      btnConfirm.textContent = confirmText;

      const cleanup = (val) => {
        document.removeEventListener('keydown', onKey);
        overlay.classList.remove('open');
        overlay.innerHTML = '';
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') cleanup(null);
        if (e.key === 'Enter') cleanup(input.value);
      };

      btnCancel.onclick = () => cleanup(null);
      btnConfirm.onclick = () => cleanup(input.value);
      overlay.onclick = (e) => { if (e.target === overlay) cleanup(null); };
      document.addEventListener('keydown', onKey);

      overlay.appendChild(card);
      overlay.classList.add('open');
      setTimeout(() => input.focus(), 40);
    });
  }

  window.speaKieNotify = speaKieNotify;
  window.speaKieConfirm = speaKieConfirm;
  window.speaKiePrompt = speaKiePrompt;

  // Chặn hoàn toàn hộp thoại alert() mặc định của trình duyệt trên toàn website
  window.alert = function (msg) {
    speaKieNotify(msg);
  };

  // ==========================================================
  // GLOBAL ANTI-OVERLAP AUDIO GUARD (CHỐNG CHỒNG ÂM THANH & SPAM CLICK)
  // Đảm bảo tại mọi thời điểm chỉ có DUY NHẤT 1 âm thanh phát ra trên toàn web
  // và chặn người học bấm liên tục gây chồng chéo âm thanh.
  // ==========================================================
  let activeAudioEl = null;
  let lastAudioPlayTs = 0;
  const AUDIO_CLICK_COOLDOWN_MS = 500;

  function stopAllSpeaKieAudio(exceptEl = null) {
    try {
      if (activeAudioEl && activeAudioEl !== exceptEl) {
        activeAudioEl.pause();
        try { activeAudioEl.currentTime = 0; } catch (e) {}
        activeAudioEl = null;
      }
      document.querySelectorAll('audio').forEach(a => {
        if (a !== exceptEl && !a.paused) {
          a.pause();
          try { a.currentTime = 0; } catch (e) {}
        }
      });
      if (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
        window.speechSynthesis.cancel();
      }
    } catch (e) {}
  }

  // 1. Bảo vệ toàn bộ HTMLAudioElement (new Audio / <audio>)
  if (typeof HTMLMediaElement !== 'undefined' && HTMLMediaElement.prototype && HTMLMediaElement.prototype.play) {
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      // Chỉ áp dụng cho Audio (không can thiệp video khẩu hình miệng đang tắt tiếng)
      if (this instanceof HTMLAudioElement || this.tagName === 'AUDIO') {
        const now = Date.now();
        // Chặn spam click liên tục trong 500ms khi âm thanh vừa mới bắt đầu phát
        if (activeAudioEl && !activeAudioEl.paused && (now - lastAudioPlayTs) < AUDIO_CLICK_COOLDOWN_MS) {
          return Promise.resolve();
        }
        // Dừng toàn bộ âm thanh khác trước khi phát file mới -> Tuyệt đối không overlap
        stopAllSpeaKieAudio(this);
        activeAudioEl = this;
        lastAudioPlayTs = now;
        const clearActive = () => {
          if (activeAudioEl === this) activeAudioEl = null;
        };
        this.addEventListener('ended', clearActive, { once: true });
        this.addEventListener('error', clearActive, { once: true });
      }
      return origPlay.apply(this, args);
    };
  }

  // 2. Bảo vệ toàn bộ SpeechSynthesis (TTS dự phòng)
  if (typeof window.speechSynthesis !== 'undefined' && typeof window.speechSynthesis.speak === 'function') {
    const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = function (utterance) {
      const now = Date.now();
      if ((window.speechSynthesis.speaking || (activeAudioEl && !activeAudioEl.paused)) && (now - lastAudioPlayTs) < AUDIO_CLICK_COOLDOWN_MS) {
        return;
      }
      stopAllSpeaKieAudio(null);
      lastAudioPlayTs = now;
      return origSpeak(utterance);
    };
  }

  // 3. Khóa click tạm thời (550ms) trên nút loa khi người học bấm để chống click liên tục
  document.addEventListener('click', function (e) {
    const btn = e.target && e.target.closest ? e.target.closest('button, .sound-card, .btn-audio') : null;
    if (!btn) return;
    const onclickAttr = (btn.getAttribute('onclick') || '').toLowerCase();
    const idAttr = (btn.id || '').toLowerCase();
    const isAudioBtn =
      onclickAttr.includes('play') ||
      onclickAttr.includes('audio') ||
      onclickAttr.includes('speak') ||
      idAttr.includes('play') ||
      btn.classList.contains('btn-audio');

    if (isAudioBtn) {
      if (btn.dataset.skAudioLock === '1') {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      btn.dataset.skAudioLock = '1';
      btn.style.opacity = '0.72';
      setTimeout(() => {
        delete btn.dataset.skAudioLock;
        btn.style.opacity = '';
      }, 550);
    }
  }, true);

  window.stopAllSpeaKieAudio = stopAllSpeaKieAudio;

  // ==========================================================
  // SAFARI BROWSER BLOCKER (CHẶN MỞ WEB TRÊN SAFARI)
  // Chỉ cho phép truy cập trên các trình duyệt hỗ trợ đầy đủ Web Speech API & MediaRecorder
  // ==========================================================
  function isSafariBrowser() {
    const ua = navigator.userAgent || '';
    return /^((?!chrome|android|crios|fxios|edg|edgios|opr|opera|brave|vivaldi|duckduckgo|coc_coc).)*safari/i.test(ua);
  }

  function mountSafariBlocker() {
    if (!isSafariBrowser()) return;
    if (document.getElementById('speaKieSafariBlocker')) return;

    document.documentElement.style.overflow = 'hidden';
    if (document.body) document.body.style.overflow = 'hidden';

    const blocker = document.createElement('div');
    blocker.id = 'speaKieSafariBlocker';
    blocker.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:2147483647',
      'background:linear-gradient(160deg, #dbeafe 0%, #eff6ff 50%, #bae6fd 100%)',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'padding:1.5rem',
      'font-family:"Nunito",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'box-sizing:border-box'
    ].join(';');

    const currentUrl = window.location.href;
    blocker.innerHTML = `
      <div style="width:100%; max-width:520px; background:#ffffff; border:2px solid #93c5fd; border-radius:26px; padding:2.2rem 2rem; text-align:center; box-shadow:0 24px 60px rgba(30,58,138,0.18);">
        <img src="logo.png?v=4" alt="SpeaKie" style="width:86px; height:86px; object-fit:contain; margin:0 auto 0.85rem; display:block;" onerror="this.style.display='none'">
        <div style="display:inline-flex; align-items:center; gap:0.4rem; background:#fef2f2; color:#dc2626; border:1.5px solid #fecaca; padding:0.3rem 0.85rem; border-radius:999px; font-size:0.82rem; font-weight:900; margin-bottom:0.85rem;">
          🚫 Browser Not Supported
        </div>
        <h2 style="margin:0 0 0.65rem; font-size:1.5rem; font-weight:900; color:#1e3a8a; line-height:1.25;">
          Safari is not supported on SpeaKie
        </h2>
        <p style="margin:0 0 1.25rem; font-size:0.98rem; font-weight:600; color:#475569; line-height:1.6;">
          To make sure microphone recording, AI speech recognition, and native pronunciation audio work accurately without errors, please open SpeaKie in a supported browser below:
        </p>

        <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:0.55rem; margin-bottom:1.45rem;">
          <span style="background:#eff6ff; color:#1d4ed8; border:1.5px solid #bfdbfe; padding:0.45rem 0.9rem; border-radius:12px; font-weight:800; font-size:0.88rem;">🌐 Google Chrome (Recommended)</span>
          <span style="background:#f0f9ff; color:#0369a1; border:1.5px solid #bae6fd; padding:0.45rem 0.9rem; border-radius:12px; font-weight:800; font-size:0.88rem;">🔷 Microsoft Edge</span>
          <span style="background:#fff7ed; color:#c2410c; border:1.5px solid #fed7aa; padding:0.45rem 0.9rem; border-radius:12px; font-weight:800; font-size:0.88rem;">🦁 Brave / Cốc Cốc</span>
        </div>

        <div style="display:flex; flex-direction:column; gap:0.7rem;">
          <button type="button" id="btnCopyUrlForChrome" style="width:100%; padding:0.85rem 1.25rem; background:linear-gradient(135deg, #2563eb 0%, #3b82f6 100%); color:#ffffff; border:none; border-radius:14px; font-family:inherit; font-size:0.98rem; font-weight:900; cursor:pointer; box-shadow:0 6px 18px rgba(37,99,235,0.28);">
            📋 Copy Website Link to Open in Chrome
          </button>
          <a href="https://www.google.com/chrome/" target="_blank" rel="noopener noreferrer" style="display:block; width:100%; padding:0.75rem 1.25rem; background:#f8fafc; color:#1e3a8a; border:1.5px solid #cbd5e1; border-radius:14px; font-size:0.92rem; font-weight:800; text-decoration:none; box-sizing:border-box;">
            ⬇️ Download Google Chrome
          </a>
        </div>
        <div id="safariCopyFeedback" style="margin-top:0.75rem; font-size:0.85rem; font-weight:800; color:#15803d; min-height:1.25rem;"></div>
      </div>
    `;

    document.body.appendChild(blocker);
    const copyBtn = document.getElementById('btnCopyUrlForChrome');
    const feedback = document.getElementById('safariCopyFeedback');
    if (copyBtn) {
      copyBtn.onclick = () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(currentUrl).then(() => {
            if (feedback) feedback.textContent = '✅ Link copied! Paste it into Google Chrome or Microsoft Edge.';
          }).catch(() => {
            if (feedback) feedback.textContent = currentUrl;
          });
        } else {
          if (feedback) feedback.textContent = currentUrl;
        }
      };
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountSafariBlocker, { once: true });
  } else {
    mountSafariBlocker();
  }
})();

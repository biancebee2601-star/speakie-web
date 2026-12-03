/**
 * SpeaKie Universal Scroll Lock & Scroll-Chaining Prevention Engine
 * Optimized for Google Chrome (Desktop & Mobile — 85dvh, overscroll-behavior: contain/none)
 *
 * Automatically locks background scrolling on <html>, <body>, and #mainWorkspace whenever
 * ANY modal, popup, dialog, or overlay is open — including stacked modals (unlocks only
 * when the last overlay closes) and prevents scroll chaining on dropdowns.
 */
(function () {
  if (window.SpeaKieScrollLock) return;

  const OVERLAY_SELECTOR = '.cute-modal-backdrop, .auth-modal-overlay, #speaKieDialogOverlay, [data-scroll-lock-overlay]';
  const CONTENT_SELECTOR = '.cute-modal-window, .cute-modal-card, .auth-modal-card, .sk-dialog-card, [data-scroll-contain]';

  let isLocked = false;
  let savedPaddingRight = '';

  function injectGlobalScrollLockCSS() {
    if (document.getElementById('speaKieScrollLockStyles')) return;
    const style = document.createElement('style');
    style.id = 'speaKieScrollLockStyles';
    style.textContent = `
      /* 1. Background Scroll Lock (zero jump, zero scroll chaining) */
      html.speaKie-scroll-locked,
      body.speaKie-scroll-locked {
        overflow: hidden !important;
        overscroll-behavior: none !important;
      }
      html.speaKie-scroll-locked #mainWorkspace {
        overflow-y: hidden !important;
        overscroll-behavior: none !important;
      }

      /* 2. Overlay Backdrops: block touch drag & overscroll to background */
      .cute-modal-backdrop,
      .auth-modal-overlay,
      #speaKieDialogOverlay,
      #petAdoptionModal {
        overscroll-behavior: none !important;
        touch-action: none;
      }

      /* 3. Modal / Popup / Dialog Content Containers: 85dvh + smooth inner scroll + contain */
      .cute-modal-window:not(.modal-flex-shell),
      .cute-modal-card:not(.modal-flex-shell),
      .auth-modal-card:not(.modal-flex-shell),
      .sk-dialog-card {
        max-height: 85vh !important;
        max-height: 85dvh !important;
        overflow-y: auto !important;
        overscroll-behavior: contain !important;
        -webkit-overflow-scrolling: touch;
        touch-action: pan-y;
      }

      /* 3b. 3-Part Flexbox Modals (Fixed Header + Scrollable Middle Body + Fixed Footer) */
      .modal-flex-shell {
        display: flex !important;
        flex-direction: column !important;
        max-height: 85vh !important;
        max-height: 85dvh !important;
        overflow: hidden !important;
        overscroll-behavior: none !important;
      }
      .modal-flex-header,
      .modal-flex-footer {
        flex-shrink: 0 !important;
      }
      .modal-flex-body {
        flex: 1 1 0% !important;
        min-height: 0 !important;
        overflow-y: auto !important;
        overscroll-behavior: contain !important;
        -webkit-overflow-scrolling: touch;
        touch-action: pan-y;
      }
      /* Prevent flex children inside scrollable column bodies from ever squishing & clipping */
      .modal-flex-body > *,
      #learningHistoryContainer > *,
      #achFeedbackHistoryList > *,
      #selectPeerFriendsList > * {
        flex-shrink: 0 !important;
      }

      /* 4. Nested Scrollable Regions inside Flex Modals & Expandable Dropdowns */
      #learningHistoryContainer,
      #achievementsModal [style*="overflow-y:auto"],
      #achievementsModal [style*="overflow-y: auto"],
      #selectPeerFriendsList,
      .fb-search-dropdown-menu,
      [data-scroll-contain] {
        min-height: 0;
        overscroll-behavior: contain !important;
        -webkit-overflow-scrolling: touch;
        touch-action: pan-y;
      }
      .fb-search-dropdown-menu {
        max-height: min(60dvh, 420px) !important;
        overflow-y: auto !important;
      }
    `;
    document.head.appendChild(style);
  }

  function isOverlayOpen(el) {
    if (!el || !el.isConnected) return false;
    if (el.id === 'speaKieDialogOverlay') {
      return el.classList.contains('open');
    }
    if (el.classList.contains('cute-modal-backdrop')) {
      return el.classList.contains('show') && el.style.display !== 'none';
    }
    if (el.classList.contains('auth-modal-overlay')) {
      if (el.style.display === 'none') return false;
      const cs = window.getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
    }
    const cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
  }

  function getOpenOverlayCount() {
    const nodes = document.querySelectorAll(OVERLAY_SELECTOR);
    let count = 0;
    for (let i = 0; i < nodes.length; i++) {
      if (isOverlayOpen(nodes[i])) count++;
    }
    return count;
  }

  function applyLock() {
    if (isLocked) return;
    isLocked = true;
    const html = document.documentElement;
    const body = document.body;
    const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);
    savedPaddingRight = body.style.paddingRight || '';
    if (scrollbarWidth > 0) {
      const currentPad = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = (currentPad + scrollbarWidth) + 'px';
    }
    html.classList.add('speaKie-scroll-locked');
    body.classList.add('speaKie-scroll-locked');
  }

  function releaseLock() {
    if (!isLocked) return;
    isLocked = false;
    const html = document.documentElement;
    const body = document.body;
    html.classList.remove('speaKie-scroll-locked');
    body.classList.remove('speaKie-scroll-locked');
    body.style.paddingRight = savedPaddingRight;
  }

  function sync() {
    const openCount = getOpenOverlayCount();
    if (openCount > 0) {
      applyLock();
    } else {
      releaseLock();
    }
    return openCount;
  }

  // Prevent touchmove scroll chaining on overlay backdrops (outside scrollable card content)
  function onTouchMoveGuard(e) {
    if (!isLocked) return;
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    const insideCard = target.closest(CONTENT_SELECTOR);
    if (!insideCard) {
      // Touching directly on the dimmed backdrop -> block background scroll
      e.preventDefault();
    }
  }

  function init() {
    injectGlobalScrollLockCSS();
    sync();

    const observer = new MutationObserver(() => {
      sync();
    });
    if (document.body) {
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['class', 'style']
      });
    }

    document.addEventListener('touchmove', onTouchMoveGuard, { passive: false });
  }

  window.SpeaKieScrollLock = {
    sync,
    getOpenOverlayCount,
    isLocked: () => isLocked
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

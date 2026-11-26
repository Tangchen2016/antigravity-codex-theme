/**
 * Part 10: TanStack Router Settings Deadlock Healer & Cross-Platform Zoom Shortcuts
 */
  window.__ag_settings_click_fn = (e) => {
    if (MODULES.deadlockHealer === false) return;
    const btn = e.target && e.target.closest && e.target.closest('[data-testid="settings-button"]');
    if (!btn) return;

    const hasDialog = !!document.querySelector('[role="dialog"]');
    const urlHasSettings = window.location.search.includes('settingsOpen=true');

    if (!hasDialog && urlHasSettings) {
      const url = new URL(window.location.href);
      url.searchParams.delete('settingsOpen');
      url.searchParams.delete('settingsScreen');
      window.history.replaceState(window.history.state, '', url.toString());
      window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
    }
  };

  if (!window.__ag_settings_guard_installed) {
    window.__ag_settings_guard_installed = true;
    document.addEventListener(
      'click',
      (e) => {
        if (typeof window.__ag_settings_click_fn === 'function') {
          window.__ag_settings_click_fn(e);
        }
      },
      true
    );
  }

  window.__ag_zoom_keydown_fn = (e) => {
    if (MODULES.zoomShortcuts === false || MODULES.deadlockHealer === false) return;
    if (e.isComposing) return;
    const isMac = detectedOs === 'darwin';
    const modKey = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
    if (!modKey || e.altKey) return;

    const native = window.electronNative;
    if (!native) return;

    if (!e.shiftKey && (e.key === '-' || e.code === 'Minus' || e.code === 'NumpadSubtract')) {
      if (typeof native.zoomOut === 'function') {
        e.preventDefault();
        e.stopPropagation();
        native.zoomOut();
      }
    } else if (e.key === '=' || e.key === '+' || e.code === 'Equal' || e.code === 'NumpadAdd') {
      if (typeof native.zoomIn === 'function') {
        e.preventDefault();
        e.stopPropagation();
        native.zoomIn();
      }
    } else if (!e.shiftKey && (e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0')) {
      const resetFn = typeof native.resetZoom === 'function' ? native.resetZoom : native.zoomReset;
      if (typeof resetFn === 'function') {
        e.preventDefault();
        e.stopPropagation();
        resetFn.call(native);
      }
    }
  };

  if (!window.__ag_zoom_guard_installed) {
    window.__ag_zoom_guard_installed = true;
    window.addEventListener(
      'keydown',
      (e) => {
        if (typeof window.__ag_zoom_keydown_fn === 'function') {
          window.__ag_zoom_keydown_fn(e);
        }
      },
      true
    );
  }

  // Double-Esc to stop running generation
  (() => {
    if (MODULES.deadlockHealer === false || IS_SWARM_PLUGIN_FRAME || typeof document === 'undefined') {
      window.__ag_double_esc_keydown_fn = null;
      window.__ag_double_esc_disarm_fn = null;
      document.getElementById('ag-double-esc-hint')?.remove();
      return;
    }

    const DOUBLE_ESC_WINDOW_MS = 900;
    const STOP_BTN_SEL =
      '[data-testid="input-cancel-button"]:not(:disabled), [data-tooltip-id="input-send-button-cancel-tooltip"]:not(:disabled)';
    const OVERLAY_SEL =
      '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], .agy-fastpick, .ag-model-picker, #ag-split-picker-menu:not([hidden]), .ag-rail-popover:not([hidden]), [data-ag-sidebar-peek]';
    const PANE_SEL = '[data-pane-id], [data-testid="side-question-tab-content"], [data-testid="conversation-view"]';

    let lastActivePaneEl = null;
    let armedStopBtn = null;
    let lastEscAt = 0;
    let disarmTimer = null;

    const isVisibleEl = (el) => {
      if (!el || el.hidden) return false;
      if (typeof el.getAttribute === 'function' && el.getAttribute('aria-hidden') === 'true') return false;
      if (typeof el.getBoundingClientRect === 'function') {
        const r = el.getBoundingClientRect();
        if (r && (r.width <= 0 || r.height <= 0)) return false;
      }
      return true;
    };

    const resolvePane = (node) => (node && typeof node.closest === 'function' ? node.closest(PANE_SEL) : null);

    const hideEscHint = () => {
      const hint = document.getElementById('ag-double-esc-hint');
      if (hint) hint.hidden = true;
    };

    const showEscHint = (stopBtn) => {
      if (!document.body || typeof document.body.appendChild !== 'function') return;
      let hint = document.getElementById('ag-double-esc-hint');
      if (!hint) {
        hint = document.createElement('div');
        hint.id = 'ag-double-esc-hint';
        hint.setAttribute('role', 'status');
        hint.textContent = '再按一次 Esc 停止生成';
        hint.hidden = true;
        document.body.appendChild(hint);
      }
      hint.hidden = false;
      try {
        const box = (typeof stopBtn.closest === 'function' && stopBtn.closest(`[id="${SELECTORS.inputBoxId}"]`)) || stopBtn;
        const rect = typeof box.getBoundingClientRect === 'function' ? box.getBoundingClientRect() : null;
        if (!rect) return;
        const vw = window.innerWidth || document.documentElement?.clientWidth || 1280;
        const vh = window.innerHeight || document.documentElement?.clientHeight || 800;
        const hintRect = typeof hint.getBoundingClientRect === 'function' ? hint.getBoundingClientRect() : null;
        const tipW = (hintRect && hintRect.width) || 148;
        const anchorLeft = rect.left + rect.width / 2 - tipW / 2;
        const left = Math.max(12, Math.min(Math.round(anchorLeft), vw - tipW - 12));
        const bottomPx = Math.max(12, Math.round(vh - rect.top + 8));
        hint.style.top = 'auto';
        hint.style.bottom = bottomPx + 'px';
        hint.style.left = left + 'px';
      } catch (e) {}
    };

    const disarmDoubleEsc = () => {
      armedStopBtn = null;
      lastEscAt = 0;
      if (disarmTimer) {
        clearTimeout(disarmTimer);
        disarmTimer = null;
      }
      hideEscHint();
    };

    const hasBlockingOverlay = () => {
      try {
        const overlays = document.querySelectorAll(OVERLAY_SEL);
        for (let i = 0; i < overlays.length; i++) {
          if (isVisibleEl(overlays[i])) return true;
        }
        const active = document.activeElement;
        if (active && typeof active.closest === 'function' && active.closest('[data-ag-has-suggestion]')) {
          return true;
        }
        if (document.querySelector('[data-ag-has-suggestion]')) {
          return true;
        }
      } catch (e) {}
      return false;
    };

    const findTargetStopButton = () => {
      try {
        const candidates = [];
        const list = document.querySelectorAll(STOP_BTN_SEL);
        for (let i = 0; i < list.length; i++) {
          const btn = list[i];
          if (btn.disabled) continue;
          if (typeof btn.closest === 'function' && btn.closest('[data-testid="conversation-row-sidebar"]')) continue;
          if (!isVisibleEl(btn)) continue;
          candidates.push(btn);
        }
        if (candidates.length === 0) return null;
        if (candidates.length === 1) return candidates[0];

        const activePane = resolvePane(document.activeElement);
        if (activePane) {
          const hit = candidates.find((b) => activePane.contains(b));
          if (hit) return hit;
        }
        if (lastActivePaneEl) {
          const hit = candidates.find((b) => lastActivePaneEl.contains(b));
          if (hit) return hit;
        }
        return candidates[0];
      } catch (e) {
        return null;
      }
    };

    window.__ag_double_esc_disarm_fn = disarmDoubleEsc;
    window.__ag_double_esc_pane_fn = (e) => {
      const p = resolvePane(e && e.target);
      if (p) lastActivePaneEl = p;
      if (e && e.type === 'pointerdown') disarmDoubleEsc();
    };

    window.__ag_double_esc_keydown_fn = (e) => {
      if (!e || e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented) {
        return;
      }
      if (e.key !== 'Escape') {
        if (armedStopBtn) disarmDoubleEsc();
        return;
      }
      if (hasBlockingOverlay()) {
        disarmDoubleEsc();
        return;
      }
      const stopBtn = findTargetStopButton();
      if (!stopBtn) {
        disarmDoubleEsc();
        return;
      }
      const now = Date.now();
      if (armedStopBtn === stopBtn && now - lastEscAt <= DOUBLE_ESC_WINDOW_MS) {
        disarmDoubleEsc();
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        if (typeof stopBtn.click === 'function') stopBtn.click();
        return;
      }
      disarmDoubleEsc();
      armedStopBtn = stopBtn;
      lastEscAt = now;
      showEscHint(stopBtn);
      disarmTimer = setTimeout(disarmDoubleEsc, DOUBLE_ESC_WINDOW_MS);
    };

    if (!window.__ag_double_esc_guard_installed) {
      window.__ag_double_esc_guard_installed = true;
      window.addEventListener(
        'keydown',
        (e) => {
          if (typeof window.__ag_double_esc_keydown_fn === 'function') {
            window.__ag_double_esc_keydown_fn(e);
          }
        },
        true
      );
      window.addEventListener(
        'pointerdown',
        (e) => {
          if (typeof window.__ag_double_esc_pane_fn === 'function') {
            window.__ag_double_esc_pane_fn(e);
          }
        },
        true
      );
      window.addEventListener(
        'focusin',
        (e) => {
          if (typeof window.__ag_double_esc_pane_fn === 'function') {
            window.__ag_double_esc_pane_fn(e);
          }
        },
        true
      );
    }

    if (Array.isArray(window.__ag_cleanup_fns)) {
      window.__ag_cleanup_fns.push(() => {
        disarmDoubleEsc();
        document.getElementById('ag-double-esc-hint')?.remove();
        window.__ag_double_esc_keydown_fn = null;
        window.__ag_double_esc_disarm_fn = null;
        window.__ag_double_esc_pane_fn = null;
      });
    }
  })();

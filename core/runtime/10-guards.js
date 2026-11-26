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

  (() => {
    const PENCIL_SVG =
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5Z"/></svg>';
    const CONFIRM_RE = /^(?:Confirm Undo|确认撤销|Undo to Here|撤销到此处|Confirm|确认)$/i;
    let editRaf = 0;
    let editObserver = null;
    let activeEditorWrap = null;
    let activeStepEl = null;

    const closeActiveEditor = () => {
      if (activeStepEl) {
        try { activeStepEl.removeAttribute('data-ag-editing'); } catch {}
        activeStepEl = null;
      }
      if (activeEditorWrap) {
        try { activeEditorWrap.remove(); } catch {}
        activeEditorWrap = null;
      }
    };

    const waitMs = (ms) => new Promise((r) => setTimeout(r, ms));

    const waitForMatch = (finder, timeoutMs) =>
      new Promise((resolve) => {
        const immediate = finder();
        if (immediate) { resolve(immediate); return; }
        if (typeof MutationObserver !== 'function' || !document.body) {
          setTimeout(() => resolve(finder()), timeoutMs);
          return;
        }
        let done = false;
        const finish = (val) => {
          if (done) return;
          done = true;
          clearTimeout(tm);
          try { obs.disconnect(); } catch {}
          resolve(val);
        };
        const obs = new MutationObserver(() => {
          const hit = finder();
          if (hit) finish(hit);
        });
        obs.observe(document.body, { childList: true, subtree: true });
        const tm = setTimeout(() => finish(finder()), timeoutMs);
      });

    const extractStepText = (stepEl) => {
      const contentEl = stepEl.querySelector?.('[data-testid="user-message-content"], .agy-user-bubble');
      return String(contentEl?.innerText ?? contentEl?.textContent ?? '').trim();
    };

    const findPaneRoot = (stepEl) => {
      const pane = stepEl?.closest?.('[data-tiling-pane], [data-pane-id]');
      return pane || document;
    };

    const findComposerEditor = (root) => {
      const scoped =
        root.querySelector?.('[id="antigravity.agentSidePanelInputBox"] [data-lexical-editor="true"], [id="antigravity.agentSidePanelInputBox"] [contenteditable="true"]') ||
        root.querySelector?.('[data-lexical-editor="true"], [contenteditable="true"]');
      if (scoped) return scoped;
      return (
        document.getElementById('antigravity.agentSidePanelInputBox')?.querySelector?.('[data-lexical-editor="true"], [contenteditable="true"]') ||
        document.querySelector?.('[data-lexical-editor="true"]') ||
        null
      );
    };

    const fillComposerAndSend = async (root, nextText) => {
      const editor = findComposerEditor(root);
      if (!editor) return false;
      try { editor.focus?.(); } catch {}
      let inserted = false;
      try {
        if (typeof window.getSelection === 'function' && typeof document.createRange === 'function') {
          const sel = window.getSelection();
          const range = document.createRange();
          range.selectNodeContents(editor);
          sel?.removeAllRanges();
          sel?.addRange(range);
        }
        if (typeof document.execCommand === 'function') {
          document.execCommand('selectAll', false);
          inserted = Boolean(document.execCommand('insertText', false, nextText));
        }
      } catch {}
      if (!inserted) {
        try {
          if (typeof InputEvent === 'function') {
            editor.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', data: nextText, bubbles: true, cancelable: true }));
          }
          editor.textContent = nextText;
          editor.dispatchEvent(new Event('input', { bubbles: true }));
        } catch {}
      }
      await waitMs(60);
      const sendBtn = await waitForMatch(
        () =>
          root.querySelector?.('[data-testid="send-button"]:not(:disabled)') ||
          document.querySelector?.('[data-testid="send-button"]:not(:disabled)') ||
          null,
        300
      );
      if (sendBtn && typeof sendBtn.click === 'function') {
        sendBtn.click();
        return true;
      }
      return false;
    };

    const openInlineEditor = (stepEl) => {
      if (!stepEl) return;
      closeActiveEditor();
      const origText = extractStepText(stepEl);
      const paneRoot = findPaneRoot(stepEl);

      const wrap = document.createElement('div');
      wrap.className = 'ag-msg-inline-editor';

      const textarea = document.createElement('textarea');
      textarea.className = 'ag-msg-edit-textarea';
      textarea.setAttribute('aria-label', '编辑消息内容');
      textarea.value = origText;

      const footer = document.createElement('div');
      footer.className = 'ag-msg-edit-footer';

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'ag-msg-edit-cancel';
      cancelBtn.textContent = '取消';

      const sendBtn = document.createElement('button');
      sendBtn.type = 'button';
      sendBtn.className = 'ag-msg-edit-send';
      sendBtn.textContent = '发送';

      const autoResize = () => {
        if (!textarea.style) return;
        textarea.style.height = 'auto';
        const sh = Number(textarea.scrollHeight) || 44;
        textarea.style.height = `${Math.max(44, Math.min(260, sh))}px`;
        sendBtn.disabled = !String(textarea.value || '').trim();
      };

      let submitting = false;
      const submitEdit = async () => {
        if (submitting) return;
        const nextText = String(textarea.value || '').trim();
        if (!nextText) return;
        submitting = true;
        cancelBtn.disabled = true;
        sendBtn.disabled = true;

        const revertBtn = stepEl.querySelector?.('[data-testid="revert-button"]:not(:disabled)');
        if (revertBtn && typeof revertBtn.click === 'function') {
          revertBtn.click();
          const confirmBtn = await waitForMatch(() => {
            const dialogs = document.querySelectorAll?.('[role="dialog"]') || [];
            for (let i = 0; i < dialogs.length; i++) {
              const btns = dialogs[i].querySelectorAll?.('button') || [];
              for (let j = 0; j < btns.length; j++) {
                const txt = String(btns[j].textContent || '').trim();
                if (CONFIRM_RE.test(txt)) return btns[j];
              }
            }
            return null;
          }, 450);
          if (confirmBtn && typeof confirmBtn.click === 'function') {
            confirmBtn.click();
            await waitMs(220);
          }
        }

        closeActiveEditor();
        await fillComposerAndSend(paneRoot, nextText);
      };

      cancelBtn.addEventListener?.('click', closeActiveEditor);
      sendBtn.addEventListener?.('click', () => { submitEdit(); });
      textarea.addEventListener?.('input', autoResize);
      textarea.addEventListener?.('keydown', (e) => {
        if (!e) return;
        if (e.key === 'Escape') {
          if (typeof e.preventDefault === 'function') e.preventDefault();
          if (typeof e.stopPropagation === 'function') e.stopPropagation();
          closeActiveEditor();
          return;
        }
        if ((e.key === 'Enter' && !e.shiftKey && !e.isComposing) || ((e.metaKey || e.ctrlKey) && e.key === 'Enter')) {
          if (typeof e.preventDefault === 'function') e.preventDefault();
          if (typeof e.stopPropagation === 'function') e.stopPropagation();
          submitEdit();
        }
      });

      footer.appendChild(cancelBtn);
      footer.appendChild(sendBtn);
      wrap.appendChild(textarea);
      wrap.appendChild(footer);

      stepEl.setAttribute('data-ag-editing', 'true');
      stepEl.appendChild(wrap);
      activeStepEl = stepEl;
      activeEditorWrap = wrap;

      autoResize();
      try {
        textarea.focus?.();
        const len = textarea.value.length;
        textarea.setSelectionRange?.(len, len);
      } catch {}
    };

    const syncInlineEditButtons = () => {
      const steps = document.querySelectorAll?.('[class*="group/user-input-step"]') || [];
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        const msgEl = step.querySelector?.('[data-testid="user-message-content"], .agy-user-bubble');
        if (!msgEl) continue;
        const revertBtn = step.querySelector?.('[data-testid="revert-button"]');
        const copyBtn = [...(step.querySelectorAll?.('button') || [])].find((b) => {
          const lbl = `${b.getAttribute?.('aria-label') || ''} ${b.getAttribute?.('data-ag-orig-aria-label') || ''}`;
          return /\bCopy\b|复制/i.test(lbl);
        });
        const actionBar = copyBtn?.parentElement || revertBtn?.parentElement;
        if (!actionBar || actionBar.querySelector?.('.ag-msg-edit-btn')) continue;

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'ag-msg-edit-btn';
        editBtn.setAttribute('aria-label', '编辑消息');
        editBtn.setAttribute('title', '编辑消息');
        editBtn.innerHTML = PENCIL_SVG;
        editBtn.addEventListener?.('click', (e) => {
          if (typeof e?.preventDefault === 'function') e.preventDefault();
          if (typeof e?.stopPropagation === 'function') e.stopPropagation();
          openInlineEditor(step);
        });
        if (revertBtn && revertBtn.parentElement === actionBar) {
          actionBar.insertBefore(editBtn, revertBtn);
        } else {
          actionBar.appendChild(editBtn);
        }
      }
    };

    window.__ag_sync_inline_msg_edits = syncInlineEditButtons;

    const scheduleEditSync = () => {
      if (editRaf) return;
      if (typeof requestAnimationFrame === 'function') {
        editRaf = requestAnimationFrame(() => {
          editRaf = 0;
          syncInlineEditButtons();
        });
      } else {
        syncInlineEditButtons();
      }
    };

    if (typeof MutationObserver === 'function' && document.body) {
      editObserver = new MutationObserver(scheduleEditSync);
      editObserver.observe(document.body, { childList: true, subtree: true });
    }
    syncInlineEditButtons();

    if (Array.isArray(window.__ag_cleanup_fns)) {
      window.__ag_cleanup_fns.push(() => {
        if (editRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(editRaf);
        editRaf = 0;
        try { editObserver?.disconnect(); } catch {}
        editObserver = null;
        closeActiveEditor();
        document.querySelectorAll?.('.ag-msg-edit-btn, .ag-msg-inline-editor')?.forEach?.((el) => el.remove?.());
        try { delete window.__ag_sync_inline_msg_edits; } catch { window.__ag_sync_inline_msg_edits = null; }
      });
    }
  })();

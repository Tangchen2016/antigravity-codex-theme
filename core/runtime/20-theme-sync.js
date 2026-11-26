/**
 * Part 20: Light/Dark Theme Mode Sync (Codex Pure White & Codex Dark)
 */
  const PRESETS = {
    CODEX_PURE_WHITE: 'codex-pure-white',
    CODEX_DARK: 'codex-dark'
  };
  const ALL_CUSTOM_PRESET_NAMES = new Set([...Object.values(PRESETS), 'onyx-dark']);

  if (window.__ag_theme_mode_observer) {
    try { window.__ag_theme_mode_observer.disconnect(); } catch (e) {}
    window.__ag_theme_mode_observer = null;
  }

  function syncThemePreset() {
    if (MODULES.theme === false) {
      document.documentElement.removeAttribute('data-ag-preset');
      document.documentElement.removeAttribute('data-ag-theme-mode');
      return;
    }
    try {
      const storedLight = Storage.prototype.getItem.call(localStorage, 'theme-preset-light');
      if (ALL_CUSTOM_PRESET_NAMES.has(storedLight)) {
        try { Storage.prototype.setItem.call(localStorage, 'theme-preset-light', 'Default Light'); } catch (e) {}
      }
      const storedDark = Storage.prototype.getItem.call(localStorage, 'theme-preset-dark');
      if (ALL_CUSTOM_PRESET_NAMES.has(storedDark)) {
        try { Storage.prototype.setItem.call(localStorage, 'theme-preset-dark', 'Default Dark'); } catch (e) {}
      }

      const bodyEl = document.body;
      const bodyExplicitDark = !!(
        bodyEl &&
        (bodyEl.classList.contains('dark') ||
          bodyEl.classList.contains('theme-dark') ||
          bodyEl.classList.contains('dark-theme'))
      );
      const bodyExplicitLight = !!(
        bodyEl &&
        (bodyEl.classList.contains('theme-light') ||
          bodyEl.classList.contains('light-theme') ||
          bodyEl.classList.contains('light'))
      );
      let storedThemeMode = null;
      try {
        storedThemeMode = Storage.prototype.getItem.call(localStorage, 'theme-mode');
      } catch (e) {}
      let isDark;
      if (IS_SWARM_PLUGIN_FRAME) {
        const hostMode = window.__ag_host_theme_mode;
        if (hostMode === 'dark' || hostMode === 'light') {
          isDark = hostMode === 'dark';
        } else {
          const docTheme = document.documentElement ? document.documentElement.getAttribute('data-theme') : '';
          isDark =
            docTheme === 'dark' ||
            bodyExplicitDark ||
            Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        }
      } else {
        isDark = bodyExplicitDark
          ? true
          : bodyExplicitLight || storedThemeMode === 'light'
          ? false
          : storedThemeMode === 'dark'
          ? true
          : !!(document.documentElement && document.documentElement.style.colorScheme === 'dark');
      }

      const targetMode = isDark ? 'dark' : 'light';
      const targetPreset = isDark ? PRESETS.CODEX_DARK : PRESETS.CODEX_PURE_WHITE;

      const prevPreset = document.documentElement.getAttribute('data-ag-preset');
      if (prevPreset !== targetPreset) {
        document.documentElement.setAttribute('data-ag-preset', targetPreset);
      }
      const prevMode = document.documentElement.getAttribute('data-ag-theme-mode');
      if (prevMode !== targetMode || prevPreset !== targetPreset) {
        document.documentElement.setAttribute('data-ag-theme-mode', targetMode);
        if (IS_SWARM_PLUGIN_FRAME && document.documentElement) {
          document.documentElement.style.colorScheme = targetMode;
        }
        if (!IS_SWARM_PLUGIN_FRAME && typeof window.__agSyncHostThemeMode === 'function') {
          try {
            window.__agSyncHostThemeMode(targetMode);
          } catch (e) {}
        }
        try {
          const cs = getComputedStyle(document.body || document.documentElement);
          const sidebarBg = cs.getPropertyValue('--sidebar').trim() || (isDark ? '#232323' : '#F9F9F9');
          const fgColor = cs.getPropertyValue('--foreground').trim() || (isDark ? '#FFFFFF' : '#0D0D0D');
          window.electronNative?.setTitleBarOverlay?.({
            color: sidebarBg,
            symbolColor: fgColor
          });
        } catch (e) {}
      }
    } catch (e) {}
  }

  window.__ag_sync_preset_fn = syncThemePreset;
  window.__ag_set_host_theme_mode = function (mode) {
    if (mode !== 'dark' && mode !== 'light') return;
    window.__ag_host_theme_mode = mode;
    syncThemePreset();
  };

  function followComposerToolbarOrder(event) {
    if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    const footer = target?.closest?.('.agy-composer-footer');
    if (!footer || target.closest('[role="menu"], [role="listbox"], [role="dialog"]')) return;
    const style = window.getComputedStyle(footer);
    if (style.display !== 'grid') return;

    const controls = [...footer.querySelectorAll('button, a[href], [tabindex]')]
      .filter((control) => control.tabIndex >= 0 && !control.disabled &&
        control.getClientRects().length > 0 && window.getComputedStyle(control).visibility === 'visible');
    const direction = style.direction === 'rtl' ? -1 : 1;
    controls.sort((a, b) => direction * (a.getBoundingClientRect().left - b.getBoundingClientRect().left));
    const index = controls.indexOf(target);
    if (index < 0) return;
    const next = controls[index + (event.shiftKey ? -1 : 1)];
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }

  if (MODULES.theme !== false) {
    document.addEventListener('keydown', followComposerToolbarOrder, true);
    window.__ag_cleanup_fns.push(() => document.removeEventListener('keydown', followComposerToolbarOrder, true));

    if (DEFAULT_PRESET && window.__ag_last_boot_preset !== DEFAULT_PRESET) {
      window.__ag_last_boot_preset = DEFAULT_PRESET;
      try {
        Storage.prototype.setItem.call(localStorage, 'theme-color-flavor', DEFAULT_PRESET);
      } catch (e) {}
    }

    if (!window.__ag_preset_hook_installed) {
      window.__ag_preset_hook_installed = true;
      try {
        const origGetItem = localStorage.getItem.bind(localStorage);
        localStorage.getItem = function (key) {
          const val = origGetItem(key);
          if (key === 'theme-preset-light' && ALL_CUSTOM_PRESET_NAMES.has(val)) return 'Default Light';
          if (key === 'theme-preset-dark' && ALL_CUSTOM_PRESET_NAMES.has(val)) return 'Default Dark';
          return val;
        };

        const origSetItem = localStorage.setItem.bind(localStorage);
        localStorage.setItem = function (key, val) {
          if (key === 'theme-preset-light' && ALL_CUSTOM_PRESET_NAMES.has(val)) val = 'Default Light';
          if (key === 'theme-preset-dark' && ALL_CUSTOM_PRESET_NAMES.has(val)) val = 'Default Dark';
          origSetItem(key, val);
          if (
            key === 'theme-preset-light' ||
            key === 'theme-preset-dark' ||
            key === 'theme-mode' ||
            key === 'theme-color-flavor'
          ) {
            setTimeout(() => {
              if (typeof window.__ag_sync_preset_fn === 'function') window.__ag_sync_preset_fn();
            }, 50);
          }
        };
      } catch (e) {}
    }

    if (typeof MutationObserver !== 'undefined') {
      try {
        const modeObs = new MutationObserver(() => {
          if (typeof window.__ag_sync_preset_fn === 'function') {
            window.__ag_sync_preset_fn();
          }
        });
        if (document.body) modeObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        if (document.documentElement) modeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
        window.__ag_theme_mode_observer = modeObs;
      } catch (e) {}
    }
  }

  function mountCodexModelPicker() {
    if (IS_SWARM_PLUGIN_FRAME || MODULES.theme === false || typeof document === 'undefined' || typeof AbortController === 'undefined') return;
    const TRIGGER_SEL = '[data-testid="model-selector-trigger"]';
    const EFFORT_LABELS = {
      minimal: '极低',
      low: '低',
      medium: '中',
      high: '高',
      'extra high': '超高',
      max: '最高'
    };
    const EFFORT_RE = /\s+(Minimal|Low|Medium|High|Extra High|Max)$/i;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const listeners = new AbortController();
    const opts = { signal: listeners.signal };

    let picker = null;
    let isOpen = false;
    let stage = 'slider'; // 'slider' | 'list'
    let internalClick = false;
    let busy = false;
    let activeTrigger = null;
    let cachedModels = [];
    const effortsByBase = new Map();

    const formatEffortZh = (eff) => {
      if (!eff) return '中';
      return EFFORT_LABELS[eff.trim().toLowerCase()] || eff.trim();
    };

    const syncTriggerEffortLabels = () => {
      for (const trigger of document.querySelectorAll(TRIGGER_SEL)) {
        const outerSpan = trigger.querySelector(':scope > span');
        const effSpan = trigger.querySelector('span.opacity-70');
        const directKey = (effSpan?.textContent || '').trim().toLowerCase();
        const directZh = directKey ? EFFORT_LABELS[directKey] : '';
        if (effSpan && directZh) {
          if (outerSpan?.hasAttribute('data-ag-model-base')) outerSpan.removeAttribute('data-ag-model-base');
          if (outerSpan?.hasAttribute('data-ag-effort-zh')) outerSpan.removeAttribute('data-ag-effort-zh');
          const next = ' ' + directZh;
          if (effSpan.getAttribute('data-ag-effort-zh') !== next) {
            effSpan.setAttribute('data-ag-effort-zh', next);
          }
        } else if (outerSpan) {
          if (effSpan?.hasAttribute('data-ag-effort-zh')) effSpan.removeAttribute('data-ag-effort-zh');
          const { base, effort } = parseTriggerLabel(trigger);
          const zh = EFFORT_LABELS[(effort || '').trim().toLowerCase()];
          if (zh && base) {
            const next = ' ' + zh;
            if (outerSpan.getAttribute('data-ag-model-base') !== base) {
              outerSpan.setAttribute('data-ag-model-base', base);
            }
            if (outerSpan.getAttribute('data-ag-effort-zh') !== next) {
              outerSpan.setAttribute('data-ag-effort-zh', next);
            }
          } else {
            if (outerSpan.hasAttribute('data-ag-model-base')) outerSpan.removeAttribute('data-ag-model-base');
            if (outerSpan.hasAttribute('data-ag-effort-zh')) outerSpan.removeAttribute('data-ag-effort-zh');
          }
        }
      }
    };

    const parseTriggerLabel = (trigger) => {
      const raw = (trigger?.getAttribute('data-model-label') || trigger?.textContent || '').trim().replace(/\s+/g, ' ');
      const m = raw.match(EFFORT_RE);
      if (m) {
        return { base: raw.slice(0, m.index).trim(), effort: m[1].trim(), raw };
      }
      return { base: raw, effort: '', raw };
    };

    const findVisibleMenus = () =>
      [...document.querySelectorAll('[role="menu"]')].filter((m) => m.getBoundingClientRect().width > 0);

    const closeNativeMenus = async () => {
      for (let i = 0; i < 3; i++) {
        if (!findVisibleMenus().length) break;
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
        await wait(60);
      }
    };

    const readMenuModels = (menu) => {
      const items = [...menu.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')];
      const out = [];
      for (const item of items) {
        const rawText = (item.textContent || '').trim().replace(/\s+/g, ' ');
        if (/查看用量|View usage|Usage$/i.test(rawText)) continue;
        const groupEl = item.querySelector('[data-testid="model-selector-effort-group"]');
        if (groupEl) {
          const base = (groupEl.getAttribute('data-model-base') || groupEl.textContent || '').trim();
          if (base) out.push({ base, hasSubmenu: true, testid: item.getAttribute('data-testid') || '' });
          continue;
        }
        const testid = item.getAttribute('data-testid') || '';
        const hasSubmenu = item.getAttribute('aria-haspopup') === 'menu';
        let base = '';
        if (testid === 'model-selector-orchestrator') {
          base = 'Orchestrator';
        } else {
          const firstSpan = item.querySelector('span');
          const txt = (firstSpan?.childNodes?.[0]?.textContent || rawText).trim();
          base = txt.replace(/\s*(New|Leaving Soon|提示|Preview)\s*$/i, '').trim();
        }
        if (base) out.push({ base, hasSubmenu, testid });
      }
      return out;
    };

    const findMenuItemByBase = (menu, base) => {
      const items = [...menu.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')];
      for (const item of items) {
        const groupEl = item.querySelector('[data-testid="model-selector-effort-group"]');
        if (groupEl) {
          const b = (groupEl.getAttribute('data-model-base') || groupEl.textContent || '').trim();
          if (b === base) return item;
        } else if (/^Orchestrator\b/i.test(base) && item.getAttribute('data-testid') === 'model-selector-orchestrator') {
          return item;
        } else {
          const rawText = (item.textContent || '').trim().replace(/\s+/g, ' ');
          if (rawText.startsWith(base)) return item;
        }
      }
      return null;
    };

    async function withProbedMenu(trigger, fn) {
      if (!trigger) return null;
      for (let w = 0; w < 20 && busy; w++) await wait(40);
      if (busy) return null;
      busy = true;
      document.documentElement.setAttribute('data-ag-model-probing', '');
      try {
        await closeNativeMenus();
        internalClick = true;
        trigger.focus();
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true, cancelable: true }));
        internalClick = false;
        let mainMenu = null;
        for (let i = 0; i < 6; i++) {
          await wait(35);
          const menus = findVisibleMenus();
          if (menus.length) { mainMenu = menus[0]; break; }
        }
        if (!mainMenu) {
          internalClick = true;
          trigger.click();
          internalClick = false;
          for (let i = 0; i < 6; i++) {
            await wait(35);
            const menus = findVisibleMenus();
            if (menus.length) { mainMenu = menus[0]; break; }
          }
        }
        if (!mainMenu) return null;
        return await fn(mainMenu);
      } finally {
        internalClick = false;
        await closeNativeMenus();
        document.documentElement.removeAttribute('data-ag-model-probing');
        busy = false;
      }
    }

    async function openSubmenuForItem(item) {
      if (!item) return null;
      const beforeCount = findVisibleMenus().length;
      item.focus();
      item.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true }));
      for (let i = 0; i < 8; i++) {
        await wait(35);
        const menus = findVisibleMenus();
        if (menus.length > beforeCount) return menus[menus.length - 1];
      }
      return null;
    }

    async function resolveEffortMenu(mainMenu, targetBase) {
      const item = findMenuItemByBase(mainMenu, targetBase);
      if (!item || item.getAttribute('aria-haspopup') !== 'menu') {
        return { item, effortMenu: null };
      }
      const sub = await openSubmenuForItem(item);
      if (!sub) return { item, effortMenu: null };
      const orchRows = [...sub.querySelectorAll('[data-testid="orchestrator-picker-row"]')];
      if (orchRows.length) {
        const subModel = targetBase.replace(/^Orchestrator\s*/i, '').trim();
        const row =
          (subModel && orchRows.find((r) => (r.textContent || '').trim().toLowerCase().includes(subModel.toLowerCase()))) ||
          orchRows[0];
        const effortMenu = await openSubmenuForItem(row);
        return { item: row, effortMenu };
      }
      return { item, effortMenu: sub };
    }

    async function probeCurrentCatalog(trigger) {
      const { base } = parseTriggerLabel(trigger);
      await withProbedMenu(trigger, async (mainMenu) => {
        const models = readMenuModels(mainMenu);
        if (models.length) cachedModels = models;
        const { effortMenu } = await resolveEffortMenu(mainMenu, base);
        if (effortMenu) {
          const efforts = [...effortMenu.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')]
            .map((el) => (el.textContent || '').trim())
            .filter(Boolean);
          if (efforts.length) effortsByBase.set(base, efforts);
        }
      });
    }

    async function applyModelSelection(trigger, targetBase, targetEffort) {
      const result = await withProbedMenu(trigger, async (mainMenu) => {
        const models = readMenuModels(mainMenu);
        if (models.length) cachedModels = models;
        const { item, effortMenu } = await resolveEffortMenu(mainMenu, targetBase);
        if (!item) return false;
        if (effortMenu) {
          const subItems = [...effortMenu.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')];
          const efforts = subItems.map((el) => (el.textContent || '').trim()).filter(Boolean);
          if (efforts.length) effortsByBase.set(targetBase, efforts);
          const wanted = (targetEffort || '').toLowerCase();
          const match =
            subItems.find((el) => (el.textContent || '').trim().toLowerCase() === wanted) ||
            subItems.find((el) => /medium/i.test(el.textContent || '')) ||
            subItems[0];
          if (!match) return false;
          match.click();
          await wait(80);
          return true;
        }
        item.click();
        await wait(80);
        return true;
      });
      syncTriggerEffortLabels();
      return result;
    }

    function ensurePicker() {
      if (picker && picker.isConnected) return picker;
      picker = document.createElement('div');
      picker.className = 'ag-model-picker';
      picker.setAttribute('role', 'dialog');
      picker.setAttribute('aria-label', '选择模型与推理强度');
      picker.hidden = true;
      document.body.appendChild(picker);
      return picker;
    }

    function positionPicker() {
      if (!picker || !activeTrigger || picker.hidden) return;
      const rect = activeTrigger.getBoundingClientRect();
      const pw = picker.offsetWidth || 248;
      const left = Math.max(12, Math.min(window.innerWidth - pw - 12, rect.right - pw));
      const bottom = Math.max(12, window.innerHeight - rect.top + 8);
      picker.style.left = left + 'px';
      picker.style.bottom = bottom + 'px';
    }

    function closePicker() {
      isOpen = false;
      if (picker) picker.hidden = true;
    }

    function renderPicker() {
      const el = ensurePicker();
      if (!isOpen || !activeTrigger) {
        el.hidden = true;
        return;
      }
      const { base, effort } = parseTriggerLabel(activeTrigger);
      const modelInfo = cachedModels.find((m) => m.base === base);
      const hasEffort = Boolean(effort || modelInfo?.hasSubmenu);
      const efforts = effortsByBase.get(base) || (hasEffort ? ['Low', 'Medium', 'High', 'Extra High'] : []);

      if (stage === 'slider' && !efforts.length) {
        stage = 'list';
      }

      el.dataset.stage = stage;
      el.hidden = false;

      if (stage === 'slider') {
        const curIdx = Math.max(0, efforts.findIndex((e) => e.toLowerCase() === (effort || 'medium').toLowerCase()));
        const ratio = efforts.length > 1 ? curIdx / (efforts.length - 1) : 1;
        const dotsHtml = efforts
          .map((eff, idx) => {
            const dRatio = efforts.length > 1 ? idx / (efforts.length - 1) : 1;
            return `<button type="button" class="ag-effort-dot" data-idx="${idx}" data-active="${idx <= curIdx}" style="--ag-dot-ratio:${dRatio}" aria-label="${formatEffortZh(eff)}"></button>`;
          })
          .join('');
        el.innerHTML = `<div class="ag-effort-card">
          <div class="ag-effort-top">
            <span class="ag-effort-spacer" aria-hidden="true"></span>
            <div class="ag-effort-center">
              <div class="ag-effort-level">${formatEffortZh(efforts[curIdx] || effort)}</div>
              <button type="button" class="ag-effort-model-btn" data-open-list="1">
                <span></span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            </div>
            <button type="button" class="ag-effort-edge" data-effort-jump="reset" title="恢复默认（中）" aria-label="恢复默认推理强度">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
            </button>
          </div>
          <div class="ag-effort-slider" style="--ag-slider-ratio:${ratio}" role="slider" tabindex="0" aria-label="推理强度" aria-valuemin="0" aria-valuemax="${efforts.length - 1}" aria-valuenow="${curIdx}" aria-valuetext="${formatEffortZh(efforts[curIdx] || effort)}">
            <div class="ag-effort-track">
              <div class="ag-effort-fill"></div>
              <div class="ag-effort-dots">${dotsHtml}</div>
              <div class="ag-effort-thumb"></div>
            </div>
          </div>
        </div>`;
        el.querySelector('.ag-effort-model-btn span').textContent = base || '选择模型';

        const slider = el.querySelector('.ag-effort-slider');
        const levelEl = el.querySelector('.ag-effort-level');
        let dragIdx = curIdx;

        const updateVisual = (idx) => {
          dragIdx = Math.max(0, Math.min(efforts.length - 1, idx));
          const r = efforts.length > 1 ? dragIdx / (efforts.length - 1) : 1;
          slider.style.setProperty('--ag-slider-ratio', String(r));
          slider.setAttribute('aria-valuenow', String(dragIdx));
          const zh = formatEffortZh(efforts[dragIdx]);
          slider.setAttribute('aria-valuetext', zh);
          if (levelEl) levelEl.textContent = zh;
          slider.querySelectorAll('.ag-effort-dot').forEach((d) => {
            d.dataset.active = String(Number(d.dataset.idx) <= dragIdx);
          });
        };

        const idxFromClientX = (clientX) => {
          const rect = slider.getBoundingClientRect();
          const usable = Math.max(1, rect.width - 24);
          const rawRatio = Math.max(0, Math.min(1, (clientX - rect.left - 12) / usable));
          return Math.round(rawRatio * (efforts.length - 1));
        };

        const commitEffort = async (idx) => {
          const chosen = efforts[idx];
          if (!chosen) return;
          updateVisual(idx);
          await applyModelSelection(activeTrigger, base, chosen);
          if (isOpen && stage === 'slider') renderPicker();
        };

        slider.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          slider.setPointerCapture(ev.pointerId);
          updateVisual(idxFromClientX(ev.clientX));
          const onMove = (mEv) => updateVisual(idxFromClientX(mEv.clientX));
          const onUp = (uEv) => {
            slider.removeEventListener('pointermove', onMove);
            slider.removeEventListener('pointerup', onUp);
            slider.removeEventListener('pointercancel', onUp);
            const finalIdx = idxFromClientX(uEv.clientX);
            commitEffort(finalIdx);
          };
          slider.addEventListener('pointermove', onMove);
          slider.addEventListener('pointerup', onUp);
          slider.addEventListener('pointercancel', onUp);
        });

        el.querySelector('[data-effort-jump="reset"]')?.addEventListener('click', () => {
          const medIdx = efforts.findIndex((e) => /medium/i.test(e));
          commitEffort(medIdx >= 0 ? medIdx : Math.min(1, efforts.length - 1));
        });
        el.querySelector('[data-open-list="1"]')?.addEventListener('click', async () => {
          stage = 'list';
          if (!cachedModels.length) {
            renderPicker();
            await probeCurrentCatalog(activeTrigger);
          }
          renderPicker();
        });
      } else {
        const list = cachedModels.length ? cachedModels : (base ? [{ base, hasSubmenu: hasEffort }] : []);
        el.innerHTML = `<div class="ag-model-list-card">
          <div class="ag-model-list-header">选择模型</div>
          <div class="ag-model-list-items"></div>
        </div>`;
        const container = el.querySelector('.ag-model-list-items');
        for (const item of list) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ag-model-list-item';
          const selected = item.base === base;
          if (selected) btn.setAttribute('data-selected', 'true');
          btn.innerHTML = `<span class="ag-model-list-name"></span>${selected ? '<svg class="ag-model-list-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>' : ''}`;
          btn.querySelector('.ag-model-list-name').textContent = item.base;
          btn.addEventListener('click', async () => {
            closePicker();
            await applyModelSelection(activeTrigger, item.base, effort || 'Medium');
          });
          container.appendChild(btn);
        }
      }
      positionPicker();
    }

    const blockNativeTriggerPress = (event) => {
      if (internalClick) return;
      const trigger = event.target?.closest?.(TRIGGER_SEL);
      if (!trigger) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener('pointerdown', blockNativeTriggerPress, { signal: listeners.signal, capture: true });
    window.addEventListener('mousedown', blockNativeTriggerPress, { signal: listeners.signal, capture: true });

    window.addEventListener('click', async (event) => {
      if (internalClick) return;
      const trigger = event.target?.closest?.(TRIGGER_SEL);
      if (!trigger) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (isOpen && activeTrigger === trigger) {
        closePicker();
        return;
      }
      activeTrigger = trigger;
      const { base, effort } = parseTriggerLabel(trigger);
      stage = effort ? 'slider' : 'list';
      isOpen = true;
      renderPicker();
      if (!cachedModels.length || (effort && !effortsByBase.has(base))) {
        await probeCurrentCatalog(trigger);
        if (isOpen && activeTrigger === trigger) renderPicker();
      }
    }, { signal: listeners.signal, capture: true });

    const handleOutside = (event) => {
      if (!isOpen) return;
      if (picker?.contains(event.target) || activeTrigger?.contains(event.target)) return;
      closePicker();
    };
    window.addEventListener('pointerdown', handleOutside, { signal: listeners.signal, capture: true });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen && !busy) {
        event.stopPropagation();
        closePicker();
      }
    }, { signal: listeners.signal, capture: true });
    window.addEventListener('resize', positionPicker, opts);

    let effortRafPending = false;
    const scheduleSyncEffortLabels = () => {
      if (effortRafPending) return;
      effortRafPending = true;
      requestAnimationFrame(() => {
        effortRafPending = false;
        syncTriggerEffortLabels();
      });
    };
    const effortObserver =
      typeof MutationObserver !== 'undefined' && document.body
        ? new MutationObserver(scheduleSyncEffortLabels)
        : null;
    effortObserver?.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-model-label']
    });
    syncTriggerEffortLabels();

    window.__ag_cleanup_fns.push(() => {
      listeners.abort();
      effortObserver?.disconnect();
      for (const el of document.querySelectorAll('[data-ag-effort-zh]')) {
        el.removeAttribute('data-ag-effort-zh');
      }
      for (const el of document.querySelectorAll('[data-ag-model-base]')) {
        el.removeAttribute('data-ag-model-base');
      }
      document.documentElement.removeAttribute('data-ag-model-probing');
      picker?.remove();
      picker = null;
    });
  }

  syncThemePreset();
  window.__ag_patch_version = PATCH_VERSION;

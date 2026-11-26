  // Clean up the old edge-only hover behavior on the first hot reload.
  window.__ag_sidebar_peek_cleanup?.();
  delete window.__ag_sidebar_peek_cleanup;

  function mountSidebarRail() {
    if (IS_SWARM_PLUGIN_FRAME || MODULES.deadlockHealer === false) return;
    const SPLIT = '[data-testid="sidebar-split"]';
    const TOGGLE = '[data-testid="sidebar-toggle"]';
    const NAV = '[data-testid="sidebar-navigation-items"]';
    const SETTINGS = '[data-testid="settings-button"]';
    const SEARCH = '[data-testid="sidebar-search-button"]';
    const SIDEBAR_CONTENT = `${NAV}, [data-testid="new-conversation-button"], [data-testid="conversation-list-sidebar"], ${SETTINGS}`;
    const actions = [
      ['peek', TOGGLE, '对话列表'],
      ['automations', '[data-testid="automations-button"]', '自动化任务'],
      ['skills', 'a[href="/customizations"]', '技能与自定义']
    ];

    const rail = document.createElement('nav');
    rail.className = 'ag-sidebar-rail';
    rail.setAttribute('aria-label', '侧边栏快捷入口');
    rail.innerHTML = `<div class="ag-rail-shortcuts"></div>
      <div class="ag-rail-footer">
        <button type="button" class="ag-rail-button ag-rail-usage" data-action="usage" aria-expanded="false">
          <span class="ag-rail-usage-meter" aria-hidden="true">
            <svg viewBox="2.5 2.5 27 27" fill="none" stroke-width="2" stroke-linecap="round">
              <g class="ag-rail-arc" data-arc="primary">
                <path class="ag-rail-arc-track" d="M6.4244 7.9652 A12.5 12.5 0 0 1 25.5756 7.9652"/>
                <path class="ag-rail-arc-fill" d="M6.4244 7.9652 A12.5 12.5 0 0 1 25.5756 7.9652" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
              </g>
              <g class="ag-rail-arc" data-arc="secondary">
                <path class="ag-rail-arc-track" d="M3.6899 13.8294 A12.5 12.5 0 1 0 28.3101 13.8294"/>
                <path class="ag-rail-arc-fill" d="M3.6899 13.8294 A12.5 12.5 0 1 0 28.3101 13.8294" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
              </g>
            </svg>
            <span class="ag-rail-usage-core">—</span>
          </span>
        </button>
        <button type="button" class="ag-rail-button ag-rail-profile" data-action="profile" aria-expanded="false">我</button>
      </div>
      <section class="ag-rail-popover" hidden></section>
      <span class="ag-rail-tooltip" role="tooltip" hidden></span>`;
    const shortcuts = rail.querySelector('.ag-rail-shortcuts');
    const usage = rail.querySelector('.ag-rail-usage');
    const profile = rail.querySelector('.ag-rail-profile');
    const popover = rail.querySelector('.ag-rail-popover');
    const tooltip = rail.querySelector('.ag-rail-tooltip');
    const buttons = new Map();
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let host = null;
    let toggle = null;
    let shellEl = null;
    let topBarEl = null;
    let hostResizeObserver = null;
    let view = '';
    let showTimer = null;
    let hideTimer = null;
    let peekPinned = false;
    let tooltipTimer = null;
    let stopAccountOpen = null;
    let lastModelPool = '';
    let lastConversationId = '';
    let lastSidebarWidth = -1;
    let lastFullscreen = null;
    let lastDateGroupsSig = '';
    const PRIORITY_STORAGE_KEY = 'ag_codex_show_priority';
    let showPrioritySection = (() => {
      try { return localStorage.getItem(PRIORITY_STORAGE_KEY) !== '0'; } catch { return true; }
    })();
    let isSwitchingView = false;
    let silentSwitchTimer = null;
    const priorityIds = new Set();
    let wasStatusView = null;
    let strictStatusReset = false;
    let mountRaf = 0;
    let resizeRaf = 0;
    let floatingTip = null;
    let floatingTipTimer = null;
    const previewMap = new Map();
    let lastRequestedIdsSig = '';

    const isInsidePortal = (target) =>
      Boolean(target?.closest?.('[role="menu"], [role="listbox"], [role="dialog"], [data-base-ui-portal]'));

    const isSidebarPortalMenuOpen = () => {
      try {
        const menus = document.querySelectorAll('[role="menu"], [role="listbox"]');
        for (let i = 0; i < menus.length; i++) {
          const r = menus[i].getBoundingClientRect();
          if (r && r.width > 0 && r.height > 0) return true;
        }
      } catch {}
      return false;
    };

    const STATUS_GROUP_HEADER_RE = /^(?:进行中|空闲|需要关注|待处理|已归档|运行中|In Progress|Idle|Needs Attention|Archived|Running|Waiting|Active)$/i;

    const isStatusGroupedView = () => {
      if (!host) return false;
      const headers = [...host.querySelectorAll('[data-testid="project-header"]')];
      return headers.length > 0 && headers.some((h) => STATUS_GROUP_HEADER_RE.test((h.textContent || '').trim()));
    };

    const applySidebarPreviews = () => {
      if (!host) return;
      const statusView = isStatusGroupedView();
      host.toggleAttribute('data-ag-status-view', statusView);
      const rows = host.querySelectorAll('.agy-sidebar-row[data-cascade-id]');
      if (!statusView) {
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          row.querySelector('.ag-sidebar-preview')?.remove();
          if (row.hasAttribute('data-ag-has-preview')) {
            row.removeAttribute('data-ag-has-preview');
          }
        }
        return;
      }
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const cid = row.getAttribute('data-cascade-id') || '';
        const text = cid ? (previewMap.get(cid) || '') : '';
        const col = row.querySelector(':scope > div.grow > div.flex-col');
        if (!col) continue;
        const existing = col.querySelector(':scope > .ag-sidebar-preview');
        if (text) {
          let previewEl = existing;
          if (!previewEl) {
            previewEl = document.createElement('div');
            previewEl.className = 'ag-sidebar-preview';
            col.appendChild(previewEl);
          }
          if (previewEl.textContent !== text) {
            previewEl.textContent = text;
          }
          if (row.getAttribute('data-ag-has-preview') !== 'true') {
            row.setAttribute('data-ag-has-preview', 'true');
          }
        } else {
          if (existing) existing.remove();
          if (row.hasAttribute('data-ag-has-preview')) {
            row.removeAttribute('data-ag-has-preview');
          }
        }
      }
    };

    const requestSidebarPreviews = (force = false) => {
      if (!host || (collapsed() && !host.hasAttribute('data-ag-sidebar-peek'))) return;
      if (!isStatusGroupedView()) return;
      if (typeof window.__agRequestConversationPreviews !== 'function') return;
      const rows = host.querySelectorAll('[data-testid="conversation-row-sidebar"][data-cascade-id]');
      const ids = [];
      const seen = new Set();
      for (let i = 0; i < rows.length && ids.length < 50; i++) {
        const cid = String(rows[i].getAttribute('data-cascade-id') || '').trim();
        if (!cid || seen.has(cid)) continue;
        seen.add(cid);
        ids.push(cid);
      }
      if (ids.length === 0) return;
      const sig = ids.join(',');
      if (!force && sig === lastRequestedIdsSig) return;
      lastRequestedIdsSig = sig;
      try {
        window.__agRequestConversationPreviews(JSON.stringify(ids));
      } catch {}
    };

    window.__ag_render_conversation_previews = (map) => {
      if (!map || typeof map !== 'object') return;
      for (const [cid, txt] of Object.entries(map)) {
        if (typeof txt === 'string') previewMap.set(cid, txt);
      }
      applySidebarPreviews();
    };

    function hideFloatingTip() {
      clearTimeout(floatingTipTimer);
      if (floatingTip) floatingTip.hidden = true;
    }

    function bindCodexTooltip(btn, label, shortcut) {
      btn.removeAttribute('title');
      const show = (delay) => {
        hideFloatingTip();
        floatingTipTimer = setTimeout(() => {
          if (!floatingTip) {
            floatingTip = document.createElement('div');
            floatingTip.className = 'ag-floating-tooltip';
            floatingTip.setAttribute('role', 'tooltip');
            floatingTip.hidden = true;
            document.body.appendChild(floatingTip);
          }
          const text = label || btn.getAttribute('aria-label') || '';
          floatingTip.innerHTML = shortcut
            ? `<span>${text}</span><kbd>${shortcut}</kbd>`
            : `<span>${text}</span>`;
          floatingTip.hidden = false;
          const rect = btn.getBoundingClientRect();
          const tipRect = floatingTip.getBoundingClientRect();
          const left = Math.max(8, Math.min(window.innerWidth - tipRect.width - 8, rect.left + rect.width / 2 - tipRect.width / 2));
          floatingTip.style.left = left + 'px';
          floatingTip.style.top = (rect.bottom + 8) + 'px';
        }, delay);
      };
      btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(180); }, options);
      btn.addEventListener('pointerleave', hideFloatingTip, options);
      btn.addEventListener('pointerdown', hideFloatingTip, options);
      btn.addEventListener('focus', () => { if (btn.matches(':focus-visible')) show(0); }, options);
      btn.addEventListener('blur', hideFloatingTip, options);
    }

    const detectActiveModelPool = () => {
      const label = document.querySelector('[data-testid="model-selector-trigger"]')?.textContent || '';
      return /claude|opus|sonnet|haiku|\bgpt\b|gpt-/i.test(label) ? 'claude-gpt' : 'gemini';
    };

    const labelButton = (button, label) => {
      button.setAttribute('aria-label', label);
    };
    const collapsed = () => toggle?.getAttribute('aria-expanded') === 'false';
    const nativeAction = (selector) => selector === TOGGLE ? toggle :
      selector === SEARCH ? document.querySelector(SEARCH) : host?.querySelector(selector);

    function hideTooltip() {
      clearTimeout(tooltipTimer);
      tooltip.hidden = true;
    }

    function showTooltip(button, delay) {
      hideTooltip();
      if (view || !button || button.getAttribute('aria-expanded') === 'true' && button !== buttons.get('peek')) return;
      tooltipTimer = setTimeout(() => {
        const rect = button.getBoundingClientRect();
        const railRect = rail.getBoundingClientRect();
        const text = button.getAttribute('aria-label') || '';
        tooltip.textContent = text;
        tooltip.toggleAttribute('data-multiline', text.includes('\n'));
        tooltip.style.top = (rect.top + rect.height / 2 - railRect.top) + 'px';
        tooltip.hidden = false;
      }, delay);
    }

    function formatResetCountdown(resetAt) {
      if (!Number.isFinite(resetAt)) return '';
      const diffMin = Math.max(1, Math.round((resetAt - Date.now()) / 60000));
      const days = Math.floor(diffMin / 1440);
      const hours = Math.floor((diffMin % 1440) / 60);
      const mins = diffMin % 60;
      if (days > 0) return hours > 0 ? `${days} 天 ${hours} 小时后重置` : `${days} 天后重置`;
      if (hours > 0) return mins > 0 ? `${hours} 小时 ${mins} 分钟后重置` : `${hours} 小时后重置`;
      return `${mins} 分钟后重置`;
    }

    function openSettingsTab(tabName) {
      const settings = nativeAction(SETTINGS);
      if (!settings) return;
      stopAccountOpen?.();
      const selectTab = () => {
        const tab = document.querySelector(`[role="dialog"] [data-testid="settings-nav-item-${tabName}"]`);
        if (!tab) return false;
        tab.click();
        return true;
      };
      settings.click();
      if (!tabName || selectTab()) return;
      const observer = new MutationObserver(() => {
        if (selectTab()) stopAccountOpen?.();
      });
      observer.observe(document.body, { childList: true, subtree: true });
      const timeout = setTimeout(() => stopAccountOpen?.(), 1500);
      stopAccountOpen = () => {
        clearTimeout(timeout);
        observer.disconnect();
        stopAccountOpen = null;
      };
    }

    function triggerSignOut() {
      const settings = nativeAction(SETTINGS);
      if (!settings) return;
      stopAccountOpen?.();
      let tabClicked = false;
      const trySignOut = () => {
        const dlg = document.querySelector('[role="dialog"]');
        if (!dlg) return false;
        if (!tabClicked) {
          const tab = dlg.querySelector('[data-testid="settings-nav-item-Account"]');
          if (tab) {
            tab.click();
            tabClicked = true;
          }
        }
        const btn = [...dlg.querySelectorAll('button')].find((b) => /^(Sign out|退出登录)$/i.test((b.textContent || '').trim()));
        if (!btn) return false;
        btn.click();
        return true;
      };
      settings.click();
      if (trySignOut()) return;
      const observer = new MutationObserver(() => {
        if (trySignOut()) stopAccountOpen?.();
      });
      observer.observe(document.body, { childList: true, subtree: true });
      const timeout = setTimeout(() => stopAccountOpen?.(), 2000);
      stopAccountOpen = () => {
        clearTimeout(timeout);
        observer.disconnect();
        stopAccountOpen = null;
      };
    }

    function renderAccount() {
      const account = accountUsage.current;
      const name = account?.profile?.name;
      const plan = account?.profile?.plan;
      const gemini5h = account?.rows.find((row) => row.label === 'Gemini · 5 小时');
      const geminiWeek = account?.rows.find((row) => row.label === 'Gemini · 每周');
      const cg5h = account?.rows.find((row) => row.label === 'Claude / GPT · 5 小时');
      const cgWeek = account?.rows.find((row) => row.label === 'Claude / GPT · 每周');
      const clampPct = (row) => (row ? Math.max(0, Math.min(100, Number(row.remaining) || 0)) : null);
      const rem5h = clampPct(gemini5h);
      const remWeek = clampPct(geminiWeek);
      const remCg5h = clampPct(cg5h);
      const remCgWeek = clampPct(cgWeek);
      const trimmed = (name ?? '').trim();
      const hasCjk = /[\u4e00-\u9fff]/.test(trimmed);
      const names = trimmed.split(/\s+/).filter(Boolean);
      const cjkChars = [...trimmed.replace(/\s+/g, '')];
      profile.textContent = hasCjk
        ? (cjkChars[cjkChars.length - 1] || '我')
        : names.length > 1
          ? names.slice(0, 2).map((word) => [...word][0]).join('').toUpperCase()
          : ([...(names[0] ?? '')].slice(0, 2).join('').toUpperCase() || '我');
      labelButton(profile, name ? '账号 · ' + name : '账号');
      const activePool = detectActiveModelPool();
      lastModelPool = activePool;
      const lines = [];
      const gemParts = [];
      if (rem5h !== null) gemParts.push(`5小时 ${rem5h}%`);
      if (remWeek !== null) gemParts.push(`每周 ${remWeek}%`);
      if (gemParts.length) lines.push(`${activePool === 'gemini' ? '● ' : '○ '}Gemini · ${gemParts.join(' · ')}`);
      const cgParts = [];
      if (remCg5h !== null) cgParts.push(`5小时 ${remCg5h}%`);
      if (remCgWeek !== null) cgParts.push(`每周 ${remCgWeek}%`);
      if (cgParts.length) lines.push(`${activePool === 'claude-gpt' ? '● ' : '○ '}Claude/GPT · ${cgParts.join(' · ')}`);
      labelButton(usage, lines.length ? lines.join('\n') : '用量');
      const active5h = activePool === 'claude-gpt' ? (remCg5h ?? rem5h) : (rem5h ?? remCg5h);
      const activeWeek = activePool === 'claude-gpt' ? (remCgWeek ?? remWeek) : (remWeek ?? remCgWeek);
      const primaryRem = active5h ?? activeWeek;
      const coreEl = usage.querySelector('.ag-rail-usage-core');
      if (coreEl) coreEl.textContent = primaryRem === null ? '—' : String(primaryRem);
      usage.setAttribute('data-active-pool', activePool);
      usage.toggleAttribute('data-has-usage', active5h !== null || activeWeek !== null);
      const setArc = (key, pct) => {
        const fill = usage.querySelector(`.ag-rail-arc[data-arc="${key}"] .ag-rail-arc-fill`);
        if (!fill) return;
        const val = pct ?? 0;
        fill.setAttribute('stroke-dashoffset', String(100 - val));
        fill.style.opacity = val > 0 ? '1' : '0';
        fill.toggleAttribute('data-low', pct !== null && pct < 15);
      };
      setArc('primary', active5h);
      setArc('secondary', activeWeek);
      if (!view) return;

      popover.setAttribute('aria-label', view === 'usage' ? '账号模型用量' : 'Antigravity 账号');
      if (view === 'profile') {
        if (popover.dataset.view !== 'profile') {
          popover.dataset.view = 'profile';
          popover.innerHTML = `<div class="ag-rail-account-header">
            <span class="ag-rail-account-avatar" aria-hidden="true"></span>
            <div class="ag-rail-account-info"><div class="ag-rail-identity"></div><div class="ag-rail-popover-meta"></div></div>
          </div>
          <div class="ag-rail-section-label">Antigravity</div>
          <div class="ag-rail-account-actions">
            <button type="button" data-account-action="appearance"><span class="ag-rail-action-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg><span>外观界面</span></span></button>
            <button type="button" data-account-action="shortcuts"><span class="ag-rail-action-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M17 10h.01M8 14h8"/></svg><span>快捷键</span></span></button>
            <button type="button" data-account-action="account"><span class="ag-rail-action-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg><span>个人资料</span></span></button>
            <button type="button" data-account-action="settings"><span class="ag-rail-action-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg><span>设置</span></span><kbd>⌘,</kbd></button>
          </div>
          <div class="ag-rail-menu-sep" role="separator"></div>
          <div class="ag-rail-account-actions">
            <button type="button" data-account-action="codex-theme"><span class="ag-rail-action-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" opacity="0.2"/></svg><span>Codex 主题</span></span><kbd>›</kbd></button>
            <button type="button" data-account-action="feedback"><span class="ag-rail-action-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg><span>反馈建议</span></span></button>
          </div>
          <div class="ag-rail-menu-sep" role="separator"></div>
          <div class="ag-rail-account-actions">
            <button type="button" data-account-action="signout"><span class="ag-rail-action-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg><span>退出登录</span></span></button>
          </div>`;
        }
        popover.querySelector('.ag-rail-account-avatar').textContent = profile.textContent;
        popover.querySelector('.ag-rail-identity').textContent = name || (account ? 'Antigravity 账号' : '正在读取账号…');
        const tier = popover.querySelector('.ag-rail-popover-meta');
        tier.textContent = plan || '';
        tier.hidden = !plan;
        return;
      }
      popover.dataset.view = 'usage';
      popover.innerHTML = '<div class="ag-rail-usage-body"><div class="ag-rail-usage-heading">用量</div></div>';
      const body = popover.firstElementChild;
      if (!account?.rows.length) {
        const status = document.createElement('div');
        status.className = 'ag-rail-popover-meta';
        status.textContent = account ? '暂未获取额度' : '正在读取额度…';
        body.appendChild(status);
        return;
      }
      const groupTitle = (raw) => {
        if (raw === 'Gemini') return 'Gemini 模型';
        if (raw === 'Claude / GPT') return 'Claude 与 GPT 模型';
        return raw;
      };
      const periodLabel = (raw) => (raw.endsWith('限额') ? raw : raw + '限额');
      const groups = new Map();
      for (const item of account.rows) {
        const parts = String(item.label || '').split(/\s*·\s*/);
        const gKey = parts.length > 1 ? groupTitle(parts[0]) : '模型用量';
        const pLabel = parts.length > 1 ? periodLabel(parts.slice(1).join(' · ')) : item.label;
        if (!groups.has(gKey)) groups.set(gKey, []);
        groups.get(gKey).push({ ...item, period: pLabel });
      }
      for (const [gName, items] of groups) {
        const section = document.createElement('div');
        section.className = 'ag-rail-usage-group';
        const heading = document.createElement('div');
        heading.className = 'ag-rail-usage-group-title';
        heading.textContent = gName;
        section.appendChild(heading);
        for (const { period, remaining, resetAt } of items) {
          const pct = Math.max(0, Math.min(100, Number(remaining) || 0));
          const tone = pct < 15 ? 'low' : pct < 40 ? 'mid' : 'ok';
          const row = document.createElement('div');
          row.className = 'ag-rail-quota-row';
          row.innerHTML = `<div class="ag-rail-quota-left"><span></span><small></small></div>
            <div class="ag-rail-quota-right"><strong></strong><i class="ag-rail-quota-ring" data-tone="${tone}" style="--ag-q-pct:${pct}%" aria-hidden="true"></i></div>`;
          row.querySelector('.ag-rail-quota-left span').textContent = period;
          const reset = row.querySelector('.ag-rail-quota-left small');
          const countdown = formatResetCountdown(resetAt);
          if (countdown) reset.textContent = countdown;
          else reset.hidden = true;
          row.querySelector('.ag-rail-quota-right strong').textContent = `${pct}% 剩余`;
          section.appendChild(row);
        }
        body.appendChild(section);
      }
    }

    function closePopover() {
      view = '';
      popover.hidden = true;
      usage.setAttribute('aria-expanded', 'false');
      profile.setAttribute('aria-expanded', 'false');
    }

    function openPopover(action, focus) {
      hideTooltip();
      view = action;
      popover.hidden = false;
      (action === 'usage' ? usage : profile).setAttribute('aria-expanded', 'true');
      renderAccount();
      if (focus && action === 'profile') popover.querySelector('button')?.focus();
      accountUsage.request();
    }

    function hidePeek() {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
      showTimer = hideTimer = null;
      peekPinned = false;
      host?.removeAttribute('data-ag-sidebar-peek');
      buttons.get('peek')?.setAttribute('aria-expanded', 'false');
    }

    function showPeek(pinned = false) {
      if (!collapsed() || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      closePopover();
      hideTooltip();
      peekPinned = pinned;
      host?.setAttribute('data-ag-sidebar-peek', '');
      buttons.get('peek')?.setAttribute('aria-expanded', 'true');
      applySidebarPreviews();
      requestSidebarPreviews(true);
    }

    const CODEX_RAIL_ICONS = {
      peek: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="ag-home-fill" d="M3 10.2 12 3l9 7.2V20a1.5 1.5 0 0 1-1.5 1.5H15v-5.75a1.25 1.25 0 0 0-1.25-1.25h-3.5A1.25 1.25 0 0 0 9 15.75v5.75H4.5A1.5 1.5 0 0 1 3 20v-9.8Z"/></svg>',
      automations: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle class="ag-clock-face" cx="12" cy="12" r="9"/><path class="ag-clock-hands" d="M12 7v5l3 2"/></svg>',
      skills: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12c0 2.761 1.119 5.261 2.929 7.071L9 15"/><path d="M14.5 9.5 17 7"/><path d="M9.5 14.5 12 12"/><path class="ag-plug-body" d="m11 7 6 6-2.5 2.5a3.536 3.536 0 0 1-5 0l-1-1a3.536 3.536 0 0 1 0-5L11 7Z"/></svg>'
    };

    function fillShortcuts() {
      for (const [action, selector, label] of actions) {
        const target =
          action === 'peek'
            ? (nativeAction(selector) || host?.querySelector('[data-testid="conversation-list-sidebar"]'))
            : nativeAction(selector);
        const button = buttons.get(action) ?? document.createElement('button');
        if (!target) {
          button.hidden = true;
          continue;
        }
        if (!buttons.has(action)) {
          button.type = 'button';
          button.className = 'ag-rail-button';
          button.dataset.action = action;
          labelButton(button, label);
          if (action === 'peek') button.setAttribute('aria-expanded', 'false');
          if (CODEX_RAIL_ICONS[action]) {
            button.innerHTML = CODEX_RAIL_ICONS[action];
          } else {
            const icon = target.querySelector('svg');
            if (icon) {
              const glyph = icon.cloneNode(true);
              glyph.setAttribute('aria-hidden', 'true');
              button.appendChild(glyph);
            }
          }
          shortcuts.appendChild(button);
          buttons.set(action, button);
        }
        button.hidden = false;
      }
    }

    const findPrimaryToggle = () => {
      const candidates = [...document.querySelectorAll(TOGGLE)];
      if (!candidates.length) return null;
      const isVisible = (el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        const cs = window.getComputedStyle(el);
        return cs.display !== 'none' && cs.visibility !== 'hidden';
      };
      return (
        candidates.find((el) => !el.closest(SPLIT) && isVisible(el)) ||
        candidates.find((el) => !el.closest(SPLIT)) ||
        candidates.find((el) => isVisible(el)) ||
        candidates[0]
      );
    };

    const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

    function parseRelativeAgeMs(text) {
      const s = (text || '').trim().toLowerCase();
      if (!s) return null;
      if (s === 'now' || s === '刚刚') return 0;
      const m = s.match(/^(\d+)\s*(s|m|h|d|w|mo|y)$/);
      if (!m) return null;
      const n = Number(m[1]);
      const unit = m[2];
      const mult = unit === 's' ? 1000 : unit === 'm' ? 60000 : unit === 'h' ? 3600000 : unit === 'd' ? 86400000 : unit === 'w' ? 604800000 : unit === 'mo' ? 2592000000 : 31536000000;
      return n * mult;
    }

    function getDateGroupLabel(ageMs) {
      if (ageMs === null) return null;
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const target = new Date(now.getTime() - ageMs);
      const targetStart = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
      const diffDays = Math.round((todayStart - targetStart) / 86400000);
      if (diffDays <= 0) return '今天';
      if (diffDays === 1) return '昨天';
      if (diffDays <= 6) return WEEKDAYS[target.getDay()];
      if (diffDays <= 30) return '过去 30 天';
      return '更早';
    }

    function collectSectionRows(headerEl) {
      if (!headerEl || !host) return [];
      let anchor = headerEl;
      while (anchor && anchor.parentElement && !anchor.nextElementSibling?.querySelector?.('.agy-sidebar-row')) {
        anchor = anchor.parentElement;
        if (anchor === host) { anchor = null; break; }
      }
      if (!anchor) return [];
      const rows = [];
      let cur = anchor.nextElementSibling;
      while (cur) {
        if (cur.querySelector?.('[data-testid="project-header"]')) break;
        if (cur.matches?.('.agy-sidebar-row')) rows.push(cur);
        else rows.push(...cur.querySelectorAll('.agy-sidebar-row'));
        cur = cur.nextElementSibling;
      }
      return rows;
    }

    function syncSidebarDateGroups() {
      if (!host) return;
      const allRows = host.querySelectorAll('.agy-sidebar-row[data-ag-date-group]');
      const sectionH2 = host.querySelector('.group\\/section-header:has([data-testid="sidebar-add-project-button"]) > h2');
      const statusView = isStatusGroupedView();
      if (!statusView) {
        if (wasStatusView === true) {
          priorityIds.clear();
          strictStatusReset = true;
        }
        wasStatusView = false;
        if (sectionH2?.hasAttribute('data-ag-top-group')) {
          sectionH2.removeAttribute('data-ag-top-group');
        }
        if (lastDateGroupsSig !== 'none') {
          for (const r of allRows) r.removeAttribute('data-ag-date-group');
          lastDateGroupsSig = 'none';
        }
        return;
      }
      if (wasStatusView === false) {
        priorityIds.clear();
        strictStatusReset = true;
        lastDateGroupsSig = '';
      }
      wasStatusView = true;
      const headers = [...host.querySelectorAll('[data-testid="project-header"]')];
      const inProgressHeader = headers.find((h) =>
        h.getAttribute('data-project-label') === 'In Progress' ||
        /^(?:进行中|In Progress)$/i.test((h.textContent || '').trim())
      );
      const idleHeader = headers.find((h) =>
        h.getAttribute('data-project-label') === 'Idle' ||
        /^(?:空闲|Idle)$/i.test((h.textContent || '').trim())
      );
      const inProgressRows = collectSectionRows(inProgressHeader);
      const idleRows = collectSectionRows(idleHeader);
      if (inProgressRows.length > 0) {
        strictStatusReset = false;
        for (const r of inProgressRows) {
          const cid = r.getAttribute('data-cascade-id');
          if (cid) priorityIds.add(cid);
        }
      }
      const hasUnreadBadge = (row) => Boolean(row.querySelector('.agy-row-status > :not([data-screenshot-volatile="true"])'));
      const priorityIdleRows = [];
      let nonPinnedCount = 0;
      for (const row of idleRows) {
        const cid = row.getAttribute('data-cascade-id') || '';
        const isPinned = row.getAttribute('data-pinned') === 'true';
        const isUnread = hasUnreadBadge(row);
        const statusText = row.querySelector('.agy-row-status')?.textContent?.trim();
        const ageMs = parseRelativeAgeMs(statusText);
        const recent = !strictStatusReset && ageMs !== null && ageMs <= 10 * 60 * 1000;
        const qualifies = isPinned || isUnread || (cid && priorityIds.has(cid)) || recent;
        if (!qualifies) break;
        if (!isPinned) {
          if (nonPinnedCount >= 5) break;
          nonPinnedCount += 1;
        }
        priorityIdleRows.push(row);
      }
      const priorityRows = showPrioritySection ? [...inProgressRows, ...priorityIdleRows] : [];
      const dateIdleRows = showPrioritySection ? idleRows.slice(priorityIdleRows.length) : [...inProgressRows, ...idleRows];
      const combinedRows = [...priorityRows, ...dateIdleRows];
      const firstRow = combinedRows[0];
      const lastRow = combinedRows[combinedRows.length - 1];
      const firstIdle = dateIdleRows[0];
      const firstIdleBucket = firstIdle
        ? (getDateGroupLabel(parseRelativeAgeMs(firstIdle.querySelector('.agy-row-status')?.textContent?.trim())) || (inProgressRows.includes(firstIdle) ? '今天' : ''))
        : '';
      const topGroupLabel =
        priorityRows.length > 0
          ? '优先事项'
          : firstIdleBucket;
      const unreadMask = idleRows.slice(0, 6).map((r) => (hasUnreadBadge(r) ? '1' : '0')).join('');
      const dateSig = `${showPrioritySection ? 1 : 0}|${topGroupLabel}|${inProgressRows.length}|${priorityIdleRows.length}|${dateIdleRows.length}|${unreadMask}|${strictStatusReset ? 1 : 0}|${firstRow?.getAttribute('data-cascade-id') || ''}|${firstIdle?.getAttribute('data-cascade-id') || ''}:${firstIdle?.querySelector('.agy-row-status')?.textContent?.trim() || ''}|${lastRow?.getAttribute('data-cascade-id') || ''}:${lastRow?.querySelector('.agy-row-status')?.textContent?.trim() || ''}`;
      if (dateSig === lastDateGroupsSig) return;
      lastDateGroupsSig = dateSig;
      if (sectionH2) {
        if (topGroupLabel) {
          if (sectionH2.getAttribute('data-ag-top-group') !== topGroupLabel) {
            sectionH2.setAttribute('data-ag-top-group', topGroupLabel);
          }
        } else if (sectionH2.hasAttribute('data-ag-top-group')) {
          sectionH2.removeAttribute('data-ag-top-group');
        }
      }
      const seen = new Set(combinedRows);
      for (const r of allRows) {
        if (!seen.has(r)) r.removeAttribute('data-ag-date-group');
      }
      const hasInlineTop = Boolean(sectionH2 && topGroupLabel);
      for (let i = 0; i < priorityRows.length; i++) {
        const row = priorityRows[i];
        if (i === 0 && !hasInlineTop) {
          if (row.getAttribute('data-ag-date-group') !== '优先事项') {
            row.setAttribute('data-ag-date-group', '优先事项');
          }
        } else if (row.hasAttribute('data-ag-date-group')) {
          row.removeAttribute('data-ag-date-group');
        }
      }
      let prevBucket = (priorityRows.length === 0 && hasInlineTop) ? topGroupLabel : null;
      for (const row of dateIdleRows) {
        const statusText = row.querySelector('.agy-row-status')?.textContent?.trim();
        const ageMs = parseRelativeAgeMs(statusText);
        const bucket = getDateGroupLabel(ageMs) || (!showPrioritySection && inProgressRows.includes(row) ? '今天' : null);
        if (bucket && bucket !== prevBucket) {
          if (row.getAttribute('data-ag-date-group') !== bucket) {
            row.setAttribute('data-ag-date-group', bucket);
          }
          prevBucket = bucket;
        } else if (row.hasAttribute('data-ag-date-group')) {
          row.removeAttribute('data-ag-date-group');
        }
      }
      syncViewToggleButton();
    }

    function syncViewToggleButton(forcedInStatus) {
      const btn = host?.querySelector('.ag-sidebar-view-toggle');
      if (!btn) return;
      const inStatus = typeof forcedInStatus === 'boolean' ? forcedInStatus : isStatusGroupedView();
      if (inStatus) btn.setAttribute('data-active', 'true');
      else btn.removeAttribute('data-active');
      btn.setAttribute('aria-pressed', inStatus ? 'true' : 'false');
      btn.setAttribute('aria-label', inStatus ? '切换到项目视图（右键显示选项）' : '切换到状态视图（右键显示选项）');
    }

    const findDisplayOptionsBtn = () => {
      if (!host) return null;
      return [...host.querySelectorAll('button:not(.ag-sidebar-view-toggle)')].find((b) =>
        /^(?:显示选项|Display Options)$/i.test((b.getAttribute('aria-label') || '').trim())
      ) || null;
    };

    const findGroupByController = () => {
      const btn = findDisplayOptionsBtn();
      if (!btn) return null;
      const fk = Object.keys(btn).find((k) => k.startsWith('__reactFiber$'));
      let fiber = fk ? btn[fk] : null;
      for (let i = 0; i < 30 && fiber; i++, fiber = fiber.return) {
        const p = fiber.memoizedProps;
        if (p && typeof p.setGroupBy === 'function' && typeof p.groupBy === 'string') {
          return { groupBy: p.groupBy, setGroupBy: p.setGroupBy };
        }
      }
      return null;
    };

    const waitForElement = (finder, timeoutMs) => new Promise((resolve) => {
      const immediate = finder();
      if (immediate) { resolve(immediate); return; }
      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        obs.disconnect();
        resolve(val);
      };
      const obs = new MutationObserver(() => {
        const hit = finder();
        if (hit) finish(hit);
      });
      obs.observe(document.body, { childList: true, subtree: true });
      const timer = setTimeout(() => finish(finder()), timeoutMs);
    });

    async function switchSidebarGroupingView(targetMode) {
      if (isSwitchingView || !host) return;
      const ctrl = findGroupByController();
      if (ctrl) {
        hideFloatingTip();
        syncViewToggleButton(targetMode === 'status');
        priorityIds.clear();
        strictStatusReset = true;
        lastDateGroupsSig = '';
        ctrl.setGroupBy(targetMode === 'project' ? 'project' : 'status');
        const resync = () => {
          syncSidebarDateGroups();
          applySidebarPreviews();
          syncViewToggleButton();
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(resync);
        else resync();
        setTimeout(() => {
          if (targetMode === 'project' && isStatusGroupedView()) {
            const nextCtrl = findGroupByController();
            nextCtrl?.setGroupBy('workspace');
          }
          resync();
        }, 60);
        return;
      }
      const displayBtn = findDisplayOptionsBtn();
      if (!displayBtn) return;
      isSwitchingView = true;
      hideFloatingTip();
      syncViewToggleButton(targetMode === 'status');
      clearTimeout(silentSwitchTimer);
      document.documentElement.classList.add('ag-silent-menu-switch');
      silentSwitchTimer = setTimeout(() => {
        document.documentElement.classList.remove('ag-silent-menu-switch');
      }, 450);
      try {
        displayBtn.click();
        const groupItem = await waitForElement(() => {
          return [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].find((el) =>
            /分组方式|Group by/i.test(el.textContent || '')
          );
        }, 250);
        if (!groupItem) {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          syncViewToggleButton();
          return;
        }
        const r = groupItem.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        groupItem.dispatchEvent(new PointerEvent('pointerenter', { clientX: cx, clientY: cy, pointerType: 'mouse', bubbles: true }));
        groupItem.dispatchEvent(new PointerEvent('pointermove', { clientX: cx, clientY: cy, pointerType: 'mouse', bubbles: true }));
        groupItem.focus?.();
        groupItem.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
        groupItem.click();
        const targetRe = targetMode === 'project'
          ? /^(?:项目|Project|Workspace)$/i
          : /^(?:状态|Status)$/i;
        const radioItem = await waitForElement(() => {
          const menus = [...document.querySelectorAll('[role="menu"]')];
          for (let i = menus.length - 1; i >= 0; i--) {
            const hit = [...menus[i].querySelectorAll('[role="menuitemradio"]')].find((el) =>
              targetRe.test((el.textContent || '').trim())
            );
            if (hit) return hit;
          }
          return null;
        }, 250);
        if (radioItem) {
          radioItem.click();
        }
        // Close Base UI menu/submenu portals cleanly without firing Escape (which Double-Esc stop listens to)
        for (let i = 0; i < 3 && document.querySelector('[role="menu"]'); i++) {
          const portalBackdrop = document.querySelector('[data-base-ui-portal] > [role="presentation"]');
          (portalBackdrop || document.body).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          await new Promise((res) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(res) : setTimeout(res, 16)));
        }
        try { displayBtn.blur?.(); } catch {}
        priorityIds.clear();
        strictStatusReset = true;
        lastDateGroupsSig = '';
        const resync = () => {
          syncSidebarDateGroups();
          applySidebarPreviews();
          syncViewToggleButton();
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(resync);
        else resync();
        setTimeout(resync, 80);
      } finally {
        const release = () => {
          clearTimeout(silentSwitchTimer);
          document.documentElement.classList.remove('ag-silent-menu-switch');
          isSwitchingView = false;
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(release);
        else setTimeout(release, 16);
      }
    }

    function injectPriorityMenuOption() {
      if (document.documentElement.classList.contains('ag-silent-menu-switch')) return;
      const menus = document.querySelectorAll('[role="menu"]');
      for (let i = 0; i < menus.length; i++) {
        const menu = menus[i];
        const hasGroupItem = [...menu.querySelectorAll('[role="menuitem"]')].some((el) =>
          /分组方式|Group by/i.test(el.textContent || '')
        );
        if (!hasGroupItem) continue;
        const existing = menu.querySelector('.ag-menu-priority-toggle');
        if (existing) {
          existing.setAttribute('data-checked', showPrioritySection ? 'true' : 'false');
          existing.setAttribute('aria-checked', showPrioritySection ? 'true' : 'false');
          continue;
        }
        const divider = document.createElement('div');
        divider.className = 'ag-menu-priority-divider';
        const item = document.createElement('button');
        item.type = 'button';
        item.role = 'menuitemcheckbox';
        item.className = 'ag-menu-priority-toggle';
        item.setAttribute('data-checked', showPrioritySection ? 'true' : 'false');
        item.setAttribute('aria-checked', showPrioritySection ? 'true' : 'false');
        item.innerHTML = '<span>优先事项部分</span><span class="ag-menu-check" aria-hidden="true">✓</span>';
        item.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          showPrioritySection = !showPrioritySection;
          try { localStorage.setItem(PRIORITY_STORAGE_KEY, showPrioritySection ? '1' : '0'); } catch {}
          item.setAttribute('data-checked', showPrioritySection ? 'true' : 'false');
          item.setAttribute('aria-checked', showPrioritySection ? 'true' : 'false');
          lastDateGroupsSig = '';
          syncSidebarDateGroups();
        }, options);
        menu.appendChild(divider);
        menu.appendChild(item);
      }
    }

    function syncSidebarHeaderSearch() {
      const scroller = host?.querySelector('[data-sidebar-scroll-container="true"]');
      if (scroller && !scroller.hasAttribute('data-ag-custom-scrollbar')) {
        scroller.classList.add('scrollbar-none');
        scroller.setAttribute('data-ag-custom-scrollbar', 'true');
      }
      const newChatBtn = nativeAction('[data-testid="new-conversation-button"]');
      const topActionsParent = newChatBtn?.parentElement;
      if (topActionsParent && !topActionsParent.querySelector('.ag-sidebar-brand-bar')) {
        const brandBar = document.createElement('div');
        brandBar.className = 'ag-sidebar-brand-bar';

        const brandTitle = document.createElement('span');
        brandTitle.className = 'ag-sidebar-brand-title';
        brandTitle.textContent = 'Antigravity';

        const actionsWrap = document.createElement('div');
        actionsWrap.className = 'ag-sidebar-top-actions';

        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'ag-sidebar-view-toggle';
        toggleBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>';
        toggleBtn.addEventListener('click', () => {
          switchSidebarGroupingView(isStatusGroupedView() ? 'project' : 'status');
        }, options);
        toggleBtn.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          hideFloatingTip();
          findDisplayOptionsBtn()?.click();
        }, options);
        bindCodexTooltip(toggleBtn, '');

        const searchBtn = document.createElement('button');
        searchBtn.type = 'button';
        searchBtn.className = 'ag-sidebar-inline-search';
        searchBtn.setAttribute('aria-label', '搜索会话');
        searchBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>';
        searchBtn.addEventListener('click', () => {
          hideFloatingTip();
          document.querySelector(SEARCH)?.click();
        }, options);
        bindCodexTooltip(searchBtn, '搜索会话', '⌘K');

        actionsWrap.appendChild(toggleBtn);
        actionsWrap.appendChild(searchBtn);
        brandBar.appendChild(brandTitle);
        brandBar.appendChild(actionsWrap);
        topActionsParent.insertBefore(brandBar, newChatBtn);
        syncViewToggleButton();
      }
      const displayBtn = findDisplayOptionsBtn();
      if (displayBtn && !displayBtn.hasAttribute('data-ag-sliders-btn')) {
        displayBtn.setAttribute('data-ag-sliders-btn', 'true');
        if (!displayBtn.querySelector('.ag-sliders-icon')) {
          displayBtn.insertAdjacentHTML(
            'beforeend',
            '<svg class="ag-sliders-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="8" x2="20" y2="8"/><circle cx="15" cy="8" r="2" fill="var(--sidebar, #FAFAFB)"/><line x1="4" y1="16" x2="20" y2="16"/><circle cx="9" cy="16" r="2" fill="var(--sidebar, #FAFAFB)"/></svg>'
          );
        }
      }
      const iconWrap = newChatBtn?.querySelector('span');
      if (iconWrap && !iconWrap.querySelector('.ag-new-chat-icon')) {
        iconWrap.insertAdjacentHTML(
          'beforeend',
          '<svg class="ag-new-chat-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1.5 1.5 0 0 1 2.121 2.121L12 13.242 8.5 14.5l1.258-3.5 8.617-8.375Z"/></svg>'
        );
      }
      const topBarGroup = toggle?.parentElement;
      if (topBarGroup && !topBarGroup.querySelector('.ag-topbar-new-chat')) {
        const newBtn = document.createElement('button');
        newBtn.type = 'button';
        newBtn.className = 'ag-topbar-new-chat';
        newBtn.setAttribute('data-no-drag', '');
        newBtn.setAttribute('aria-label', '新聊天');
        newBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1.5 1.5 0 0 1 2.121 2.121L12 13.242 8.5 14.5l1.258-3.5 8.617-8.375Z"/></svg>';
        newBtn.addEventListener('click', () => {
          hideFloatingTip();
          nativeAction('[data-testid="new-conversation-button"]')?.click();
        }, options);
        bindCodexTooltip(newBtn, '新聊天', '⌘N');
        topBarGroup.appendChild(newBtn);
      }
    }

    function syncSidebarWidthVar(observedWidth) {
      if (!host) return;
      const targetBar =
        topBarEl && topBarEl.isConnected
          ? topBarEl
          : (topBarEl = shellEl?.querySelector(':scope > div.absolute.left-0.top-0:has([data-testid="sidebar-toggle"])') || null);
      if (targetBar && !targetBar.hasAttribute('data-ag-topbar-nav')) {
        targetBar.setAttribute('data-ag-topbar-nav', '');
      }
      const isFullscreen =
        typeof screen !== 'undefined' &&
        window.outerHeight >= (screen.availHeight || screen.height) - 5 &&
        window.outerWidth >= (screen.availWidth || screen.width) - 5;
      if (targetBar && isFullscreen !== lastFullscreen) {
        targetBar.toggleAttribute('data-ag-fullscreen', isFullscreen);
        lastFullscreen = isFullscreen;
      }
      if (!targetBar) return;
      if (collapsed()) {
        if (lastSidebarWidth !== 0) {
          targetBar.style.removeProperty('--ag-sidebar-width');
          lastSidebarWidth = 0;
        }
        return;
      }
      const w = Math.round(
        typeof observedWidth === 'number' && observedWidth > 0
          ? observedWidth
          : host.getBoundingClientRect().width
      );
      if (w >= 180 && w !== lastSidebarWidth) {
        targetBar.style.setProperty('--ag-sidebar-width', w + 'px');
        lastSidebarWidth = w;
      }
    }

    function syncVisibility() {
      const isCollapsed = collapsed();
      const state = isCollapsed ? 'collapsed' : 'expanded';
      if (host?.getAttribute('data-ag-sidebar-state') !== state) {
        host?.setAttribute('data-ag-sidebar-state', state);
      }
      if (topBarEl?.getAttribute('data-ag-sidebar-state') !== state) {
        topBarEl?.setAttribute('data-ag-sidebar-state', state);
      }
      if (!isCollapsed) {
        hidePeek();
      }
      syncSidebarWidthVar();
      closePopover();
      hideTooltip();
      accountUsage.request();
    }

    const getCurrentRailTab = () => {
      const path = window.location.pathname || '';
      if (path.startsWith('/customizations')) return 'skills';
      if (path.startsWith('/sidecars') || path.startsWith('/automations')) return 'automations';
      const autoBtn = nativeAction('[data-testid="automations-button"]');
      if (
        autoBtn?.getAttribute('aria-current') === 'page' ||
        autoBtn?.getAttribute('data-active') === 'true' ||
        autoBtn?.classList?.contains('bg-sidebar-secondary')
      ) {
        return 'automations';
      }
      const skillsBtn = nativeAction('a[href="/customizations"]');
      if (
        skillsBtn?.getAttribute('aria-current') === 'page' ||
        skillsBtn?.classList?.contains('bg-sidebar-secondary')
      ) {
        return 'skills';
      }
      return 'peek';
    };

    function syncNavigation() {
      const path = window.location.pathname || '';
      if (path.startsWith('/c/')) {
        lastConversationId = path.slice(3).split('/')[0] || lastConversationId;
      }
      const current = getCurrentRailTab();
      for (const action of ['peek', 'automations', 'skills']) {
        const button = buttons.get(action);
        if (action === current) {
          if (button?.getAttribute('aria-current') !== 'page') button?.setAttribute('aria-current', 'page');
        } else if (button?.hasAttribute('aria-current')) {
          button.removeAttribute('aria-current');
        }
      }
      buttons.get('peek')?.toggleAttribute('data-unread', Boolean(host?.firstElementChild?.querySelector('[data-testid="status-unread-dot"]')));
    }

    const findSidebarHost = () => {
      const splitHost = document.querySelector(SPLIT)?.firstElementChild;
      if (splitHost?.querySelector(SIDEBAR_CONTENT)) return splitHost;
      const anchor = document.querySelector(SIDEBAR_CONTENT);
      let cur = anchor;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const p = cur.parentElement;
        if (
          p &&
          p.firstElementChild === cur &&
          p.children.length >= 2 &&
          (p.classList.contains('flex') || p.matches('.agy-inset-shell > div'))
        ) {
          const pr = p.getBoundingClientRect();
          const cr = cur.getBoundingClientRect();
          if (pr.width >= Math.max(500, window.innerWidth * 0.7) && cr.height >= window.innerHeight * 0.6) {
            return cur;
          }
        }
        cur = p;
      }
      return null;
    };

    const toggleObserver = new MutationObserver(syncVisibility);
    function syncMount() {
      if (rail.isConnected && host?.isConnected && (!toggle || toggle.isConnected) && (!topBarEl || topBarEl.isConnected)) {
        const expectedState = collapsed() ? 'collapsed' : 'expanded';
        if (host.getAttribute('data-ag-sidebar-state') !== expectedState) syncVisibility();
        return;
      }
      const nextToggle = findPrimaryToggle();
      const nextHost = findSidebarHost();
      if (!nextHost) return;
      const nextShell = nextHost.closest('.agy-inset-shell');
      const nextTopBar = nextShell?.querySelector(':scope > div.absolute.left-0.top-0:has([data-testid="sidebar-toggle"])') || null;
      if (host !== nextHost || toggle !== nextToggle || shellEl !== nextShell || topBarEl !== nextTopBar) {
        hidePeek();
        closePopover();
        host?.removeAttribute('data-ag-sidebar-rail-host');
        host?.removeAttribute('data-ag-sidebar-state');
        topBarEl?.removeAttribute('data-ag-topbar-nav');
        topBarEl?.removeAttribute('data-ag-sidebar-state');
        topBarEl?.removeAttribute('data-ag-fullscreen');
        topBarEl?.style.removeProperty('--ag-sidebar-width');
        host = nextHost;
        toggle = nextToggle;
        shellEl = nextShell;
        topBarEl = nextTopBar;
        topBarEl?.setAttribute('data-ag-topbar-nav', '');
        lastSidebarWidth = -1;
        lastFullscreen = null;
        hostResizeObserver?.disconnect();
        if (typeof ResizeObserver !== 'undefined') {
          hostResizeObserver = new ResizeObserver((entries) => {
            const entryW = entries?.[0]?.contentRect?.width;
            if (resizeRaf) return;
            const run = () => {
              resizeRaf = 0;
              syncSidebarWidthVar(entryW);
            };
            if (typeof requestAnimationFrame === 'function') resizeRaf = requestAnimationFrame(run);
            else run();
          });
          hostResizeObserver.observe(host);
        }
        toggleObserver.disconnect();
        if (toggle) {
          toggleObserver.observe(toggle, { attributes: true, attributeFilter: ['aria-expanded'] });
        }
      }
      if (rail.parentElement !== host) host.appendChild(rail);
      host.setAttribute('data-ag-sidebar-rail-host', '');
      fillShortcuts();
      syncSidebarHeaderSearch();
      syncSidebarDateGroups();
      syncVisibility();
      syncNavigation();
    }

    usage.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const rect = usage.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 32 - 16;
      const y = ((event.clientY - rect.top) / rect.height) * 32 - 16;
      const dist = Math.hypot(x, y);
      if (dist > 18) { usage.removeAttribute('data-arc-hover'); return; }
      if (dist < 6) return;
      const angle = Math.abs((180 * Math.atan2(x, -y)) / Math.PI);
      if (angle <= 50) usage.setAttribute('data-arc-hover', 'primary');
      else if (angle >= 80) usage.setAttribute('data-arc-hover', 'secondary');
    }, options);
    usage.addEventListener('pointerleave', () => usage.removeAttribute('data-arc-hover'), options);

    rail.addEventListener('pointerover', (event) => {
      if (event.pointerType !== 'mouse') return;
      const button = event.target.closest('.ag-rail-button');
      if (button?.dataset.action === 'peek' && host?.hasAttribute('data-ag-sidebar-peek')) return;
      if (button && !button.contains(event.relatedTarget)) showTooltip(button, 250);
    }, options);
    rail.addEventListener('pointerout', (event) => {
      const button = event.target.closest('.ag-rail-button');
      if (button && !button.contains(event.relatedTarget)) hideTooltip();
    }, options);
    rail.addEventListener('focusin', (event) => {
      if (event.target.matches('.ag-rail-button:focus-visible')) showTooltip(event.target, 0);
    }, options);
    rail.addEventListener('focusout', hideTooltip, options);
    rail.addEventListener('click', (event) => {
      hideTooltip();
      const accountAction = event.target.closest('[data-account-action]')?.dataset.accountAction;
      if (accountAction) {
        closePopover();
        if (accountAction === 'account') {
          openSettingsTab('Account');
        } else if (accountAction === 'appearance') {
          openSettingsTab('Appearance');
        } else if (accountAction === 'shortcuts') {
          openSettingsTab('Shortcuts');
        } else if (accountAction === 'codex-theme') {
          openSettingsTab('CodexTheme');
        } else if (accountAction === 'feedback') {
          openSettingsTab('Provide Feedback');
        } else if (accountAction === 'signout') {
          triggerSignOut();
        } else {
          openSettingsTab('General');
        }
        return;
      }
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      const action = button.dataset.action;
      if (action === 'peek') {
        if (getCurrentRailTab() !== 'peek') {
          hidePeek();
          const lastLink = lastConversationId
            ? host?.querySelector(`.agy-sidebar-row[data-cascade-id="${lastConversationId}"] a`)
            : null;
          const targetLink =
            lastLink ||
            host?.querySelector('.agy-sidebar-row[data-selected="true"] a') ||
            host?.querySelector('.agy-sidebar-row a') ||
            nativeAction('[data-testid="new-conversation-button"]');
          targetLink?.click();
          setTimeout(syncNavigation, 60);
          setTimeout(syncNavigation, 200);
          return;
        }
        if (!collapsed()) host.querySelector('[data-testid="conversation-list-sidebar"]')?.focus();
        else if (peekPinned) hidePeek();
        else {
          showPeek(true);
          if (peekPinned && event.detail === 0) nativeAction('[data-testid="new-conversation-button"]')?.focus();
        }
        return;
      }
      hidePeek();
      if (action === 'usage' || action === 'profile') {
        const alreadyOpen = view === action;
        closePopover();
        if (!alreadyOpen) openPopover(action, event.detail === 0);
        return;
      }
      closePopover();
      const match = actions.find(([key]) => key === action);
      if (match) {
        nativeAction(match[1])?.click();
        setTimeout(syncNavigation, 60);
        setTimeout(syncNavigation, 200);
      }
    }, options);

    document.addEventListener('pointermove', (event) => {
      if (!collapsed() || event.pointerType !== 'mouse' || peekPinned || view || getCurrentRailTab() !== 'peek') return;
      const onPeekButton = event.target.closest?.('[data-action="peek"]')?.parentElement === shortcuts;
      const onEdge = rail.contains(event.target) && event.clientX - rail.getBoundingClientRect().left <= 8;
      const hovering = Boolean(onPeekButton || onEdge);
      if (host.hasAttribute('data-ag-sidebar-peek')) {
        const inside =
          rail.contains(event.target) ||
          host.firstElementChild.contains(event.target) ||
          isInsidePortal(event.target) ||
          isSidebarPortalMenuOpen();
        if (inside) {
          clearTimeout(hideTimer);
          hideTimer = null;
        } else if (!hideTimer) {
          hideTimer = setTimeout(hidePeek, 180);
        }
      } else if (!hovering || event.buttons) {
        clearTimeout(showTimer);
        showTimer = null;
      } else if (!showTimer) {
        showTimer = setTimeout(() => {
          showTimer = null;
          showPeek();
        }, 200);
      }
    }, options);
    document.addEventListener('pointerleave', () => {
      if (!peekPinned && !isSidebarPortalMenuOpen()) hidePeek();
    }, options);
    const handleOutsidePress = (event) => {
      const target = event.target;
      if (view && !popover.contains(target) && !usage.contains(target) && !profile.contains(target)) closePopover();
      if (!host?.contains(target) && !isInsidePortal(target)) hidePeek();
    };
    window.addEventListener('click', (event) => {
      if (event.target.closest?.('[role="menu"] [role="menuitem"], [role="menu"] [role="menuitemradio"], [role="menu"] [role="menuitemcheckbox"]')) {
        priorityIds.clear();
        strictStatusReset = true;
        lastDateGroupsSig = '';
        setTimeout(() => { syncSidebarDateGroups(); applySidebarPreviews(); }, 120);
        setTimeout(() => { syncSidebarDateGroups(); applySidebarPreviews(); }, 350);
      }
      if (host?.hasAttribute('data-ag-sidebar-peek') && event.target.closest?.('.agy-sidebar-row a, [data-testid="new-conversation-button"]')) {
        setTimeout(() => { hidePeek(); syncNavigation(); }, 30);
      }
    }, options);
    window.addEventListener('pointerdown', handleOutsidePress, { signal: listeners.signal, capture: true });
    window.addEventListener('mousedown', handleOutsidePress, { signal: listeners.signal, capture: true });
    window.addEventListener('blur', () => {
      hidePeek();
      closePopover();
      hideTooltip();
    }, options);
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        const returnFocus = popover.contains(document.activeElement) ? (view === 'profile' ? profile : usage) : null;
        if (peekPinned && host?.firstElementChild?.contains(document.activeElement)) buttons.get('peek')?.focus();
        hidePeek();
        closePopover();
        returnFocus?.focus();
        hideTooltip();
      }
    }, options);
    window.addEventListener('ag-account-usage', renderAccount, options);

    window.addEventListener('resize', () => syncSidebarWidthVar(), options);
    window.addEventListener('popstate', syncNavigation, options);
    const flushMountTick = () => {
      mountRaf = 0;
      syncMount();
      syncSidebarHeaderSearch();
      syncSidebarDateGroups();
      injectPriorityMenuOption();
      applySidebarPreviews();
      requestSidebarPreviews(false);
      syncNavigation();
      const nextPool = detectActiveModelPool();
      if (nextPool !== lastModelPool) renderAccount();
    };
    const mountObserver = new MutationObserver(() => {
      if (mountRaf) return;
      if (typeof requestAnimationFrame === 'function') {
        mountRaf = requestAnimationFrame(flushMountTick);
      } else {
        flushMountTick();
      }
    });
    mountObserver.observe(document.body, { childList: true, subtree: true });
    const refresh = setInterval(() => {
      if (rail.isConnected && !document.hidden) {
        accountUsage.request();
        requestSidebarPreviews(true);
      }
    }, 15_000);
    window.__ag_cleanup_fns.push(() => {
      clearInterval(refresh);
      clearTimeout(silentSwitchTimer);
      document.documentElement.classList.remove('ag-silent-menu-switch');
      if (mountRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(mountRaf);
      if (resizeRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(resizeRaf);
      mountRaf = resizeRaf = 0;
      hidePeek();
      hideTooltip();
      hideFloatingTip();
      floatingTip?.remove();
      floatingTip = null;
      stopAccountOpen?.();
      listeners.abort();
      mountObserver.disconnect();
      toggleObserver.disconnect();
      hostResizeObserver?.disconnect();
      topBarEl?.style.removeProperty('--ag-sidebar-width');
      topBarEl?.removeAttribute('data-ag-fullscreen');
      topBarEl?.removeAttribute('data-ag-sidebar-state');
      topBarEl?.removeAttribute('data-ag-topbar-nav');
      shellEl?.style.removeProperty('--ag-sidebar-width');
      shellEl?.removeAttribute('data-ag-fullscreen');
      host?.querySelector('.ag-sidebar-brand-bar')?.remove();
      host?.querySelector('.ag-sidebar-top-actions')?.remove();
      host?.querySelector('.ag-sidebar-inline-search')?.remove();
      host?.querySelector('.ag-sidebar-view-toggle')?.remove();
      host?.querySelectorAll('.ag-sliders-icon').forEach((el) => el.remove());
      host?.querySelectorAll('[data-ag-sliders-btn]').forEach((el) => el.removeAttribute('data-ag-sliders-btn'));
      host?.querySelector('.ag-new-chat-icon')?.remove();
      document.querySelectorAll('.ag-menu-priority-toggle, .ag-menu-priority-divider').forEach((el) => el.remove());
      host?.querySelectorAll('.ag-sidebar-preview').forEach((el) => el.remove());
      host?.querySelectorAll('[data-ag-has-preview]').forEach((el) => el.removeAttribute('data-ag-has-preview'));
      host?.querySelectorAll('[data-ag-date-group]').forEach((el) => el.removeAttribute('data-ag-date-group'));
      host?.querySelectorAll('[data-ag-top-group]').forEach((el) => el.removeAttribute('data-ag-top-group'));
      host?.querySelectorAll('[data-ag-custom-scrollbar="true"]').forEach((el) => {
        el.classList.remove('scrollbar-none');
        el.removeAttribute('data-ag-custom-scrollbar');
      });
      priorityIds.clear();
      try { delete window.__ag_render_conversation_previews; } catch { window.__ag_render_conversation_previews = null; }
      toggle?.parentElement?.querySelector('.ag-topbar-new-chat')?.remove();
      host?.removeAttribute('data-ag-sidebar-rail-host');
      host?.removeAttribute('data-ag-sidebar-state');
      host?.removeAttribute('data-ag-status-view');
      rail.remove();
    });
    renderAccount();
    syncMount();
    syncSidebarDateGroups();
    applySidebarPreviews();
    requestSidebarPreviews(true);
  }

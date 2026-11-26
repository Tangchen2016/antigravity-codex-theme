  const accountUsage = {
    current: null,
    nextRequestAt: 0,
    request() {
      const now = Date.now();
      if (now < this.nextRequestAt || typeof window.__agRequestAccountQuota !== 'function') return;
      this.nextRequestAt = now + 10_000;
      window.__agRequestAccountQuota('');
    }
  };

  const quotaResetFormat = new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false
  });

  window.__ag_account_usage = accountUsage;
  window.__ag_render_account_quota = (account) => {
    accountUsage.current = account;
    accountUsage.nextRequestAt = Date.now() + (account.rows.length ? 60_000 : 10_000);
    window.dispatchEvent(new Event('ag-account-usage'));
  };
  window.__ag_cleanup_fns.push(() => {
    delete window.__ag_account_usage;
    delete window.__ag_render_account_quota;
  });

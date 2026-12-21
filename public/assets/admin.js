const API_BASE = String(window.AFF_CONFIG?.API_BASE || '').replace(/\/+$/, '');
const STORAGE_STYLE_KEY = 'aff_nav_style';
const STORAGE_THEME_KEY = 'aff_nav_theme';
const STORAGE_BEARER_KEY = 'aff_admin_bearer';

const adminState = {
  data: null,
  clicks: {},
  donations: [],
  kvBound: true,
  activeTab: 'overview'
};

const els = {
  loginPanel: document.getElementById('loginPanel'),
  authConfigWarn: document.getElementById('authConfigWarn'),
  loginForm: document.getElementById('loginForm'),
  loginPassword: document.getElementById('loginPassword'),
  adminApp: document.getElementById('adminApp'),
  kvWarning: document.getElementById('kvWarning'),
  logoutBtn: document.getElementById('logoutBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeLabel: document.getElementById('themeLabel'),
  styleSwitcher: document.getElementById('styleSwitcher'),
  adminTabs: document.getElementById('adminTabs'),
  pendingDonationBadge: document.getElementById('pendingDonationBadge'),
  statsGrid: document.getElementById('statsGrid'),
  overviewCatBody: document.getElementById('overviewCatBody'),
  adminSiteCatFilter: document.getElementById('adminSiteCatFilter'),
  adminSiteSearch: document.getElementById('adminSiteSearch'),
  addSiteBtn: document.getElementById('addSiteBtn'),
  sitesTableBody: document.getElementById('sitesTableBody'),
  refreshDonationsBtn: document.getElementById('refreshDonationsBtn'),
  donationsTableBody: document.getElementById('donationsTableBody'),
  addCatBtn: document.getElementById('addCatBtn'),
  catsTableBody: document.getElementById('catsTableBody'),
  settingsForm: document.getElementById('settingsForm'),
  faqEditorList: document.getElementById('faqEditorList'),
  addFaqBtn: document.getElementById('addFaqBtn'),
  jsonEditor: document.getElementById('jsonEditor'),
  downloadJsonBtn: document.getElementById('downloadJsonBtn'),
  uploadJsonFile: document.getElementById('uploadJsonFile'),
  importJsonBtn: document.getElementById('importJsonBtn'),
  resetSeedBtn: document.getElementById('resetSeedBtn'),
  siteModal: document.getElementById('siteModal'),
  siteModalTitle: document.getElementById('siteModalTitle'),
  siteForm: document.getElementById('siteForm'),
  catModal: document.getElementById('catModal'),
  catModalTitle: document.getElementById('catModalTitle'),
  catForm: document.getElementById('catForm'),
  toastRegion: document.getElementById('toastRegion')
};

function apiUrl(path) {
  return `${API_BASE}${path}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message) {
  const item = document.createElement('div');
  item.className = 'toast';
  item.textContent = message;
  els.toastRegion.appendChild(item);
  setTimeout(() => item.remove(), 2600);
}

function applyStyle(style, persist = true) {
  const valid = style === 'tibosay' ? 'tibosay' : 'swiss';
  document.documentElement.setAttribute('data-style', valid);
  if (els.styleSwitcher) {
    for (const btn of els.styleSwitcher.querySelectorAll('.style-opt-btn')) {
      const active = btn.dataset.styleOpt === valid;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }
  if (persist) {
    localStorage.setItem(STORAGE_STYLE_KEY, valid);
  }
}

function initTheme() {
  const savedStyle = localStorage.getItem(STORAGE_STYLE_KEY);
  applyStyle(savedStyle === 'tibosay' ? 'tibosay' : 'swiss', false);

  const saved = localStorage.getItem(STORAGE_THEME_KEY);
  const theme = saved === 'dark' || saved === 'light' ? saved : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;
  els.themeLabel.textContent = theme === 'light' ? '深色' : '浅色';
}

if (els.styleSwitcher) {
  els.styleSwitcher.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-style-opt]');
    if (!btn) return;
    const next = btn.dataset.styleOpt;
    applyStyle(next, true);
    showToast(next === 'tibosay' ? '已切换为「暖纸手账」主题' : '已切换为「瑞士网格」主题');
  });
}

els.themeToggleBtn.addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = cur === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  document.documentElement.style.colorScheme = next;
  els.themeLabel.textContent = next === 'light' ? '深色' : '浅色';
  localStorage.setItem(STORAGE_THEME_KEY, next);
});

function attachDialogLightDismissFallback(dialog) {
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (!inside) dialog.close();
  });
}

attachDialogLightDismissFallback(els.siteModal);
attachDialogLightDismissFallback(els.catModal);

document.addEventListener('click', (e) => {
  const closeId = e.target.closest('[data-close-modal]')?.dataset.closeModal;
  if (closeId) document.getElementById(closeId)?.close();
});

async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const bearer = sessionStorage.getItem(STORAGE_BEARER_KEY);
  if (API_BASE && bearer) {
    headers.Authorization = `Bearer ${bearer}`;
  }

  const res = await fetch(apiUrl(path), {
    credentials: API_BASE ? 'include' : 'same-origin',
    headers,
    ...options
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/api/auth/login') {
      sessionStorage.removeItem(STORAGE_BEARER_KEY);
      showLogin(true);
    }
    throw new Error(json.error || `请求失败 (${res.status})`);
  }
  return json;
}

function showLogin(authConfigured = true) {
  els.loginPanel.hidden = false;
  els.adminApp.hidden = true;
  els.logoutBtn.hidden = true;
  els.authConfigWarn.hidden = authConfigured;
}

function showAdmin() {
  els.loginPanel.hidden = true;
  els.adminApp.hidden = false;
  els.logoutBtn.hidden = false;
}

async function checkAuthAndBoot() {
  initTheme();
  try {
    const auth = await apiFetch('/api/auth/me', { method: 'GET' });
    if (!auth.authenticated) {
      showLogin(auth.authConfigured);
      return;
    }
    showAdmin();
    await loadAdminData();
  } catch (err) {
    showToast(err.message);
    showLogin(true);
  }
}

async function loadAdminData() {
  const res = await apiFetch('/api/admin/data', { method: 'GET' });
  adminState.data = res.data;
  adminState.clicks = res.clicks || {};
  adminState.donations = res.donations || [];
  adminState.kvBound = Boolean(res.kvBound);
  els.kvWarning.hidden = adminState.kvBound;
  renderAll();
}

function switchTab(tab) {
  adminState.activeTab = tab;
  for (const btn of els.adminTabs.querySelectorAll('.cat-tab')) {
    btn.classList.toggle('is-active', btn.dataset.tab === tab);
  }
  for (const id of ['overview', 'sites', 'donations', 'categories', 'settings', 'json']) {
    document.getElementById(`tab-${id}`).hidden = id !== tab;
  }
}

els.adminTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.cat-tab');
  if (btn?.dataset.tab) switchTab(btn.dataset.tab);
});

function renderAll() {
  renderOverview();
  renderSiteFiltersAndTable();
  renderDonationsTable();
  renderCategoriesTable();
  renderSettingsForm();
  els.jsonEditor.value = JSON.stringify(adminState.data, null, 2);
}

function renderOverview() {
  const { categories, sites } = adminState.data;
  const totalClicks = Object.values(adminState.clicks).reduce((sum, n) => sum + (Number(n) || 0), 0);
  const pendingCount = adminState.donations.filter((d) => d.status === 'pending').length;
  els.pendingDonationBadge.textContent = String(pendingCount);

  els.statsGrid.innerHTML = `
    <div class="stat-card"><div class="stat-key">收录站点数</div><div class="stat-val tabular">${sites.length}</div></div>
    <div class="stat-card"><div class="stat-key">分类数量</div><div class="stat-val tabular">${categories.length}</div></div>
    <div class="stat-card"><div class="stat-key">待审核捐赠</div><div class="stat-val tabular">${pendingCount}</div></div>
    <div class="stat-card"><div class="stat-key">累计 AFF 点击</div><div class="stat-val tabular">${totalClicks}</div></div>
  `;

  const counts = new Map();
  for (const s of sites) counts.set(s.categoryId, (counts.get(s.categoryId) || 0) + 1);

  els.overviewCatBody.innerHTML = categories
    .map(
      (c) => `
      <tr>
        <td><strong>${escapeHtml(c.name)}</strong></td>
        <td class="tabular">${counts.get(c.id) || 0}</td>
        <td>${c.visible !== false ? '可见' : '隐藏'}</td>
        <td class="tabular">${c.sortOrder}</td>
      </tr>
    `
    )
    .join('');
}

function renderSiteFiltersAndTable() {
  const { categories, sites } = adminState.data;
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const prevFilter = els.adminSiteCatFilter.value || 'all';

  els.adminSiteCatFilter.innerHTML =
    '<option value="all">全部分类</option>' +
    categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
  els.adminSiteCatFilter.value = [...els.adminSiteCatFilter.options].some((o) => o.value === prevFilter) ? prevFilter : 'all';

  const filterCat = els.adminSiteCatFilter.value;
  const q = els.adminSiteSearch.value.trim().toLowerCase();

  const filtered = sites.filter((s) => {
    if (filterCat !== 'all' && s.categoryId !== filterCat) return false;
    if (q && !`${s.name} ${s.domain} ${s.promoCode} ${s.summary}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (filtered.length === 0) {
    els.sitesTableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:24px;">暂无匹配的站点记录</td></tr>';
    return;
  }

  els.sitesTableBody.innerHTML = filtered
    .map((s) => {
      const cat = catMap.get(s.categoryId);
      const clickCount = Number(adminState.clicks[s.id]) || 0;
      return `
        <tr>
          <td>
            <strong>${escapeHtml(s.name)}</strong>
            ${s.featured ? ' · 置顶' : ''}
            ${s.allowDonation ? ' · 需捐赠' : ''}
            ${s.visible === false ? ' · 已下架' : ''}
          </td>
          <td>${escapeHtml(cat?.name || s.categoryId)}</td>
          <td>${escapeHtml(s.domain || '--')}${s.promoCode ? ` · <code>${escapeHtml(s.promoCode)}</code>` : ''}</td>
          <td class="tabular">${escapeHtml(s.status)} · ${clickCount} 次</td>
          <td class="tabular">${s.sortOrder}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn-outline btn-sm" data-edit-site="${escapeHtml(s.id)}">编辑</button>
              <button type="button" class="btn-outline btn-sm" data-toggle-site="${escapeHtml(s.id)}">${s.visible === false ? '上架' : '下架'}</button>
              <button type="button" class="btn-danger" data-del-site="${escapeHtml(s.id)}">删除</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderDonationsTable() {
  const list = adminState.donations || [];
  if (list.length === 0) {
    els.donationsTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:24px;">暂无论坛捐赠提交记录</td></tr>';
    return;
  }

  const statusLabels = {
    pending: '待审核',
    approved: '已通过展示',
    rejected: '已拒绝'
  };

  els.donationsTableBody.innerHTML = list
    .map((d) => {
      const statusText = statusLabels[d.status] || d.status;
      const contactText = d.donorContact ? `（联系：${escapeHtml(d.donorContact)}）` : '';
      return `
        <tr>
          <td>
            <strong>${escapeHtml(d.forumName)}</strong>
            <div style="font-size:0.75rem;color:var(--sw-muted);">${escapeHtml(String(d.createdAt || '').slice(0, 10))}</div>
          </td>
          <td>
            <div>${d.inviteType === 'link' ? '邀请链接' : '邀请码'}：<code>${escapeHtml(d.inviteValue)}</code></div>
          </td>
          <td>
            <div>${escapeHtml(d.donorName || '匿名坛友')}${contactText}</div>
            ${d.note ? `<div style="font-size:0.75rem;color:var(--sw-muted);">${escapeHtml(d.note)}</div>` : ''}
          </td>
          <td><strong>${escapeHtml(statusText)}</strong></td>
          <td>
            <div class="row-actions">
              ${d.status !== 'approved' ? `<button type="button" class="btn-solid btn-sm" data-approve-don="${escapeHtml(d.id)}">通过并展示</button>` : `<button type="button" class="btn-outline btn-sm" data-reject-don="${escapeHtml(d.id)}">下架</button>`}
              ${d.status === 'pending' ? `<button type="button" class="btn-outline btn-sm" data-reject-don="${escapeHtml(d.id)}">拒绝</button>` : ''}
              <button type="button" class="btn-danger" data-del-don="${escapeHtml(d.id)}">删除</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderCategoriesTable() {
  const { categories, sites } = adminState.data;
  const counts = new Map();
  for (const s of sites) counts.set(s.categoryId, (counts.get(s.categoryId) || 0) + 1);

  els.catsTableBody.innerHTML = categories
    .map(
      (c) => `
      <tr>
        <td><strong>${escapeHtml(c.name)}</strong></td>
        <td><code>${escapeHtml(c.slug)}</code></td>
        <td>${escapeHtml(c.description || '--')}</td>
        <td class="tabular">${counts.get(c.id) || 0}</td>
        <td>#${c.sortOrder} · ${c.visible !== false ? '可见' : '隐藏'}</td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn-outline btn-sm" data-edit-cat="${escapeHtml(c.id)}">编辑</button>
            ${c.id === 'other' ? '' : `<button type="button" class="btn-danger" data-del-cat="${escapeHtml(c.id)}">删除</button>`}
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

function renderSettingsForm() {
  const { settings, faqs } = adminState.data;
  document.getElementById('setSiteName').value = settings.siteName || '';
  document.getElementById('setSiteSubtitle').value = settings.siteSubtitle || '';
  document.getElementById('setDefaultStyle').value = settings.defaultStyle === 'tibosay' ? 'tibosay' : 'swiss';
  document.getElementById('setAnnouncement').value = settings.announcement || '';
  document.getElementById('setFooterDisclaimer').value = settings.footerDisclaimer || '';
  document.getElementById('setShowAnnouncement').checked = settings.showAnnouncement !== false;
  document.getElementById('setShowCompareTable').checked = settings.showCompareTable !== false;
  document.getElementById('setShowFaq').checked = settings.showFaq !== false;

  renderFaqEditor(faqs || []);
}

function renderFaqEditor(faqs) {
  els.faqEditorList.innerHTML = faqs
    .map(
      (f, idx) => `
      <div class="admin-panel-card" style="padding:12px;" data-faq-item="${idx}">
        <div class="form-grid">
          <div class="panel-toolbar" style="margin-bottom:0;">
            <strong>问题 #${idx + 1}</strong>
            <button type="button" class="btn-danger" data-remove-faq="${idx}">移除</button>
          </div>
          <div class="field">
            <label>问题标题</label>
            <input type="text" class="faq-q-input" value="${escapeHtml(f.question)}">
          </div>
          <div class="field">
            <label>回答内容</label>
            <textarea class="faq-a-input">${escapeHtml(f.answer)}</textarea>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function openSiteModal(site = null) {
  const { categories } = adminState.data;
  const catSelect = document.getElementById('siteCatSelect');
  catSelect.innerHTML = categories
    .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
    .join('');

  els.siteModalTitle.textContent = site ? `编辑站点：${site.name}` : '新增站点';
  document.getElementById('siteEditId').value = site?.id || '';
  document.getElementById('siteNameInput').value = site?.name || '';
  catSelect.value = site?.categoryId || categories[0]?.id || 'other';
  document.getElementById('siteUrlInput').value = site?.url || '';
  document.getElementById('siteDomainInput').value = site?.domain || '';
  document.getElementById('siteCtaInput').value = site?.ctaText || '查看福利并注册';
  document.getElementById('siteRegModeInput').value = site?.registrationMode || '';
  document.getElementById('sitePricingSelect').value = site?.pricingType || 'free';
  document.getElementById('siteBadgeInput').value = site?.badge || '免费公益';
  document.getElementById('siteAvatarInput').value = site?.avatar || '';
  document.getElementById('sitePromoInput').value = site?.promoCode || '';
  document.getElementById('siteSummaryInput').value = site?.summary || '';
  document.getElementById('siteWelfareInput').value = site?.welfare || '';
  document.getElementById('siteQuotaSummaryInput').value = site?.quotaSummary || '';
  document.getElementById('siteQuotaNoteInput').value = site?.quotaNote || '';
  document.getElementById('siteModelsInput').value = (site?.models || []).join(', ');
  document.getElementById('siteTagsInput').value = (site?.tags || []).join(', ');
  document.getElementById('siteRulesTitleInput').value = site?.rulesTitle || '规则与说明';
  document.getElementById('siteStatusSelect').value = site?.status || 'active';
  document.getElementById('siteRulesInput').value = (site?.rules || []).join('\n');
  document.getElementById('siteSortInput').value = site?.sortOrder ?? (adminState.data.sites.length + 1);
  document.getElementById('siteFeaturedInput').checked = Boolean(site?.featured);
  document.getElementById('siteVisibleInput').checked = site ? site.visible !== false : true;
  document.getElementById('siteKycInput').checked = Boolean(site?.requireKyc);
  document.getElementById('siteAllowDonationInput').checked = Boolean(site?.allowDonation);

  els.siteModal.showModal();
}

function openCatModal(cat = null) {
  els.catModalTitle.textContent = cat ? `编辑分类：${cat.name}` : '新增分类';
  document.getElementById('catEditId').value = cat?.id || '';
  document.getElementById('catNameInput').value = cat?.name || '';
  document.getElementById('catSlugInput').value = cat?.slug || '';
  document.getElementById('catIconInput').value = cat?.icon || '📁';
  document.getElementById('catSortInput').value = cat?.sortOrder ?? (adminState.data.categories.length + 1);
  document.getElementById('catDescInput').value = cat?.description || '';
  document.getElementById('catVisibleInput').checked = cat ? cat.visible !== false : true;
  els.catModal.showModal();
}

// 登录 / 登出
els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password: els.loginPassword.value })
    });
    if (res.token) {
      sessionStorage.setItem(STORAGE_BEARER_KEY, res.token);
    }
    els.loginPassword.value = '';
    showAdmin();
    await loadAdminData();
    showToast('登录成功');
  } catch (err) {
    showToast(err.message);
  }
});

els.logoutBtn.addEventListener('click', async () => {
  sessionStorage.removeItem(STORAGE_BEARER_KEY);
  await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
  showLogin(true);
  showToast('已退出登录');
});

// 站点管理
els.adminSiteCatFilter.addEventListener('change', renderSiteFiltersAndTable);
els.adminSiteSearch.addEventListener('input', renderSiteFiltersAndTable);
els.addSiteBtn.addEventListener('click', () => openSiteModal(null));

els.sitesTableBody.addEventListener('click', async (e) => {
  const editId = e.target.closest('[data-edit-site]')?.dataset.editSite;
  if (editId) {
    const site = adminState.data.sites.find((s) => s.id === editId);
    if (site) openSiteModal(site);
    return;
  }

  const toggleId = e.target.closest('[data-toggle-site]')?.dataset.toggleSite;
  if (toggleId) {
    const site = adminState.data.sites.find((s) => s.id === toggleId);
    if (!site) return;
    try {
      const res = await apiFetch(`/api/admin/sites/${encodeURIComponent(toggleId)}`, {
        method: 'PUT',
        body: JSON.stringify({ ...site, visible: site.visible === false })
      });
      adminState.data = res.data;
      renderAll();
      showToast(site.visible === false ? `已上架「${site.name}」` : `已下架「${site.name}」`);
    } catch (err) {
      showToast(err.message);
    }
    return;
  }

  const delId = e.target.closest('[data-del-site]')?.dataset.delSite;
  if (delId) {
    const site = adminState.data.sites.find((s) => s.id === delId);
    if (!confirm(`确定删除站点「${site?.name || delId}」吗？`)) return;
    try {
      const res = await apiFetch(`/api/admin/sites/${encodeURIComponent(delId)}`, { method: 'DELETE' });
      adminState.data = res.data;
      renderAll();
      showToast('站点已删除');
    } catch (err) {
      showToast(err.message);
    }
  }
});

els.siteForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = document.getElementById('siteEditId').value.trim();
  const payload = {
    name: document.getElementById('siteNameInput').value.trim(),
    categoryId: document.getElementById('siteCatSelect').value,
    url: document.getElementById('siteUrlInput').value.trim(),
    domain: document.getElementById('siteDomainInput').value.trim(),
    ctaText: document.getElementById('siteCtaInput').value.trim() || '查看福利并注册',
    registrationMode: document.getElementById('siteRegModeInput').value.trim(),
    pricingType: document.getElementById('sitePricingSelect').value,
    badge: document.getElementById('siteBadgeInput').value.trim(),
    avatar: document.getElementById('siteAvatarInput').value.trim(),
    promoCode: document.getElementById('sitePromoInput').value.trim(),
    summary: document.getElementById('siteSummaryInput').value.trim(),
    welfare: document.getElementById('siteWelfareInput').value.trim(),
    quotaSummary: document.getElementById('siteQuotaSummaryInput').value.trim(),
    quotaNote: document.getElementById('siteQuotaNoteInput').value.trim(),
    models: document.getElementById('siteModelsInput').value.split(',').map((s) => s.trim()).filter(Boolean),
    tags: document.getElementById('siteTagsInput').value.split(',').map((s) => s.trim()).filter(Boolean),
    rulesTitle: document.getElementById('siteRulesTitleInput').value.trim() || '规则与说明',
    status: document.getElementById('siteStatusSelect').value,
    rules: document.getElementById('siteRulesInput').value.split('\n').map((s) => s.trim()).filter(Boolean),
    sortOrder: Number(document.getElementById('siteSortInput').value) || 10,
    featured: document.getElementById('siteFeaturedInput').checked,
    visible: document.getElementById('siteVisibleInput').checked,
    requireKyc: document.getElementById('siteKycInput').checked,
    allowDonation: document.getElementById('siteAllowDonationInput').checked
  };

  try {
    const res = editId
      ? await apiFetch(`/api/admin/sites/${encodeURIComponent(editId)}`, { method: 'PUT', body: JSON.stringify(payload) })
      : await apiFetch('/api/admin/sites', { method: 'POST', body: JSON.stringify(payload) });
    adminState.data = res.data;
    els.siteModal.close();
    renderAll();
    showToast(editId ? '站点已更新' : '站点已新增');
  } catch (err) {
    showToast(err.message);
  }
});

// 捐赠审核操作
els.refreshDonationsBtn.addEventListener('click', async () => {
  try {
    const res = await apiFetch('/api/admin/donations', { method: 'GET' });
    adminState.donations = res.donations || [];
    renderAll();
    showToast('捐赠列表已刷新');
  } catch (err) {
    showToast(err.message);
  }
});

els.donationsTableBody.addEventListener('click', async (e) => {
  const approveId = e.target.closest('[data-approve-don]')?.dataset.approveDon;
  if (approveId) {
    try {
      const res = await apiFetch(`/api/admin/donations/${encodeURIComponent(approveId)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'approved' })
      });
      adminState.donations = res.donations || [];
      renderAll();
      showToast('已审核通过，前台已展示');
    } catch (err) {
      showToast(err.message);
    }
    return;
  }

  const rejectId = e.target.closest('[data-reject-don]')?.dataset.rejectDon;
  if (rejectId) {
    try {
      const res = await apiFetch(`/api/admin/donations/${encodeURIComponent(rejectId)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'rejected' })
      });
      adminState.donations = res.donations || [];
      renderAll();
      showToast('已拒绝/下架该捐赠记录');
    } catch (err) {
      showToast(err.message);
    }
    return;
  }

  const delId = e.target.closest('[data-del-don]')?.dataset.delDon;
  if (delId) {
    if (!confirm('确定删除该捐赠记录吗？')) return;
    try {
      const res = await apiFetch(`/api/admin/donations/${encodeURIComponent(delId)}`, { method: 'DELETE' });
      adminState.donations = res.donations || [];
      renderAll();
      showToast('捐赠记录已删除');
    } catch (err) {
      showToast(err.message);
    }
  }
});

// 分类管理
els.addCatBtn.addEventListener('click', () => openCatModal(null));

els.catsTableBody.addEventListener('click', async (e) => {
  const editId = e.target.closest('[data-edit-cat]')?.dataset.editCat;
  if (editId) {
    const cat = adminState.data.categories.find((c) => c.id === editId);
    if (cat) openCatModal(cat);
    return;
  }

  const delId = e.target.closest('[data-del-cat]')?.dataset.delCat;
  if (delId) {
    const cat = adminState.data.categories.find((c) => c.id === delId);
    if (!confirm(`确定删除分类「${cat?.name || delId}」吗？其下站点将自动归入「其他」。`)) return;
    try {
      const res = await apiFetch(`/api/admin/categories/${encodeURIComponent(delId)}`, { method: 'DELETE' });
      adminState.data = res.data;
      renderAll();
      showToast('分类已删除');
    } catch (err) {
      showToast(err.message);
    }
  }
});

els.catForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = document.getElementById('catEditId').value.trim();
  const payload = {
    name: document.getElementById('catNameInput').value.trim(),
    slug: document.getElementById('catSlugInput').value.trim(),
    icon: document.getElementById('catIconInput').value.trim() || '📁',
    sortOrder: Number(document.getElementById('catSortInput').value) || 1,
    description: document.getElementById('catDescInput').value.trim(),
    visible: document.getElementById('catVisibleInput').checked
  };

  try {
    const res = editId
      ? await apiFetch(`/api/admin/categories/${encodeURIComponent(editId)}`, { method: 'PUT', body: JSON.stringify(payload) })
      : await apiFetch('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) });
    adminState.data = res.data;
    els.catModal.close();
    renderAll();
    showToast(editId ? '分类已更新' : '分类已创建');
  } catch (err) {
    showToast(err.message);
  }
});

// FAQ 与全局设置
function collectCurrentFaqsFromDom() {
  const items = [];
  for (const card of els.faqEditorList.querySelectorAll('[data-faq-item]')) {
    const q = card.querySelector('.faq-q-input')?.value.trim() || '';
    const a = card.querySelector('.faq-a-input')?.value.trim() || '';
    if (q || a) items.push({ id: `faq-${items.length + 1}`, question: q, answer: a });
  }
  return items;
}

els.addFaqBtn.addEventListener('click', () => {
  const list = collectCurrentFaqsFromDom();
  list.push({ id: `faq-${list.length + 1}`, question: '', answer: '' });
  renderFaqEditor(list);
});

els.faqEditorList.addEventListener('click', (e) => {
  const idx = e.target.closest('[data-remove-faq]')?.dataset.removeFaq;
  if (idx === undefined) return;
  const list = collectCurrentFaqsFromDom();
  list.splice(Number(idx), 1);
  renderFaqEditor(list);
});

els.settingsForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    settings: {
      siteName: document.getElementById('setSiteName').value.trim(),
      siteSubtitle: document.getElementById('setSiteSubtitle').value.trim(),
      defaultStyle: document.getElementById('setDefaultStyle').value,
      announcement: document.getElementById('setAnnouncement').value.trim(),
      footerDisclaimer: document.getElementById('setFooterDisclaimer').value.trim(),
      showAnnouncement: document.getElementById('setShowAnnouncement').checked,
      showCompareTable: document.getElementById('setShowCompareTable').checked,
      showFaq: document.getElementById('setShowFaq').checked
    },
    faqs: collectCurrentFaqsFromDom()
  };

  try {
    const res = await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) });
    adminState.data = res.data;
    renderAll();
    showToast('全局设置与 FAQ 已保存');
  } catch (err) {
    showToast(err.message);
  }
});

// JSON 数据中心（兼容同源与跨域导出）
els.downloadJsonBtn.addEventListener('click', async () => {
  if (!API_BASE) {
    window.location.href = '/api/admin/export';
    return;
  }
  try {
    const bearer = sessionStorage.getItem(STORAGE_BEARER_KEY);
    const res = await fetch(apiUrl('/api/admin/export'), {
      credentials: 'include',
      headers: bearer ? { Authorization: `Bearer ${bearer}` } : {}
    });
    if (!res.ok) throw new Error('导出失败');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aff-nav-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    showToast(err.message);
  }
});

els.uploadJsonFile.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  els.jsonEditor.value = text;
  showToast('已载入文件到编辑器，请点击「校验并保存覆盖」生效');
});

els.importJsonBtn.addEventListener('click', async () => {
  let parsed;
  try {
    parsed = JSON.parse(els.jsonEditor.value);
  } catch {
    showToast('JSON 语法解析失败，请检查括号与引号');
    return;
  }

  try {
    const res = await apiFetch('/api/admin/import', {
      method: 'POST',
      body: JSON.stringify(parsed)
    });
    adminState.data = res.data;
    renderAll();
    showToast('JSON 数据已导入并保存');
  } catch (err) {
    showToast(err.message);
  }
});

els.resetSeedBtn.addEventListener('click', async () => {
  if (!confirm('确定要重置为初始种子数据吗？此操作将覆盖当前 KV 中的修改！')) return;
  try {
    const res = await apiFetch('/api/admin/reset', { method: 'POST' });
    adminState.data = res.data;
    renderAll();
    showToast('已恢复为初始种子数据');
  } catch (err) {
    showToast(err.message);
  }
});

checkAuthAndBoot();

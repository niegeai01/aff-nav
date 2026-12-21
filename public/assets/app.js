const API_BASE = String(window.AFF_CONFIG?.API_BASE || '').replace(/\/+$/, '');
const STORAGE_STYLE_KEY = 'aff_nav_style';
const STORAGE_THEME_KEY = 'aff_nav_theme';
const STORAGE_FAVS_KEY = 'aff_nav_favorites';
const STORAGE_NOTICE_DISMISSED = 'aff_nav_notice_closed';

const state = {
  data: {
    updatedAt: '',
    settings: {},
    categories: [],
    sites: [],
    faqs: [],
    approvedDonations: []
  },
  activeCategory: 'all',
  search: '',
  pricing: 'all',
  noKycOnly: false,
  onlyFavs: false,
  sort: 'featured',
  view: 'grid',
  favorites: new Set()
};

const els = {
  siteName: document.getElementById('siteName'),
  updatedDate: document.getElementById('updatedDate'),
  searchInput: document.getElementById('searchInput'),
  favFilterBtn: document.getElementById('favFilterBtn'),
  favCount: document.getElementById('favCount'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeLabel: document.getElementById('themeLabel'),
  styleSwitcher: document.getElementById('styleSwitcher'),
  openDonateBtn: document.getElementById('openDonateBtn'),
  donateSectionBtn: document.getElementById('donateSectionBtn'),
  categoryTabs: document.getElementById('categoryTabs'),
  pricingFilterGroup: document.getElementById('pricingFilterGroup'),
  noKycCheckbox: document.getElementById('noKycCheckbox'),
  sortSelect: document.getElementById('sortSelect'),
  gridViewBtn: document.getElementById('gridViewBtn'),
  listViewBtn: document.getElementById('listViewBtn'),
  siteCounter: document.getElementById('siteCounter'),
  noticeBanner: document.getElementById('noticeBanner'),
  noticeText: document.getElementById('noticeText'),
  noticeCloseBtn: document.getElementById('noticeCloseBtn'),
  activeCategoryTitle: document.getElementById('activeCategoryTitle'),
  activeCategoryDesc: document.getElementById('activeCategoryDesc'),
  sitesContainer: document.getElementById('sitesContainer'),
  emptyState: document.getElementById('emptyState'),
  emptyTitle: document.getElementById('emptyTitle'),
  emptyDesc: document.getElementById('emptyDesc'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  donationsSection: document.getElementById('donationsSection'),
  donationsGrid: document.getElementById('donationsGrid'),
  compareSection: document.getElementById('compareSection'),
  compareTableBody: document.getElementById('compareTableBody'),
  faqSection: document.getElementById('faqSection'),
  faqList: document.getElementById('faqList'),
  footerDisclaimer: document.getElementById('footerDisclaimer'),
  footerUpdated: document.getElementById('footerUpdated'),
  donateModal: document.getElementById('donateModal'),
  donateForm: document.getElementById('donateForm'),
  donateSiteSelect: document.getElementById('donateSiteSelect'),
  donateCustomForumWrap: document.getElementById('donateCustomForumWrap'),
  donateForumName: document.getElementById('donateForumName'),
  donateInviteType: document.getElementById('donateInviteType'),
  donateInviteValue: document.getElementById('donateInviteValue'),
  donateNote: document.getElementById('donateNote'),
  donateDonorName: document.getElementById('donateDonorName'),
  donateDonorContact: document.getElementById('donateDonorContact'),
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

function extractDomain(site) {
  if (site.domain) return site.domain;
  try {
    return new URL(site.url).hostname;
  } catch {
    return '';
  }
}

function showToast(message) {
  const item = document.createElement('div');
  item.className = 'toast';
  item.textContent = message;
  els.toastRegion.appendChild(item);
  setTimeout(() => item.remove(), 2500);
}

// Safari 等旧浏览器对 <dialog closedby="any"> 的轻触关闭回退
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

attachDialogLightDismissFallback(els.donateModal);

document.addEventListener('click', (e) => {
  const closeId = e.target.closest('[data-close-modal]')?.dataset.closeModal;
  if (closeId) document.getElementById(closeId)?.close();
});

function loadStyle(fallbackStyle = 'swiss') {
  const saved = localStorage.getItem(STORAGE_STYLE_KEY);
  const style = saved === 'swiss' || saved === 'tibosay' ? saved : (fallbackStyle === 'tibosay' ? 'tibosay' : 'swiss');
  applyStyle(style, false);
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

function loadTheme() {
  const saved = localStorage.getItem(STORAGE_THEME_KEY);
  const preferred = saved === 'dark' || saved === 'light' ? saved : 'light';
  applyTheme(preferred);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;
  els.themeLabel.textContent = theme === 'light' ? '深色' : '浅色';
  localStorage.setItem(STORAGE_THEME_KEY, theme);
}

function loadFavorites() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_FAVS_KEY) || '[]');
    if (Array.isArray(raw)) {
      state.favorites = new Set(raw.map(String));
    }
  } catch {
    state.favorites = new Set();
  }
  els.favCount.textContent = String(state.favorites.size);
}

function saveFavorites() {
  localStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify([...state.favorites]));
  els.favCount.textContent = String(state.favorites.size);
}

function getCategoryMap() {
  return new Map(state.data.categories.map((c) => [c.id, c]));
}

function getFilteredSites() {
  const q = state.search.trim().toLowerCase();
  const list = state.data.sites.filter((site) => {
    if (state.activeCategory !== 'all' && site.categoryId !== state.activeCategory) return false;
    if (state.pricing !== 'all' && site.pricingType !== state.pricing) return false;
    if (state.noKycOnly && site.requireKyc) return false;
    if (state.onlyFavs && !state.favorites.has(site.id)) return false;

    if (q) {
      const hay = [
        site.name,
        site.domain,
        site.summary,
        site.welfare,
        site.quotaSummary,
        site.quotaNote,
        site.promoCode,
        site.registrationMode,
        ...(site.models || []),
        ...(site.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (state.sort === 'clicks') {
    list.sort((a, b) => (b.clicks - a.clicks) || (a.sortOrder - b.sortOrder));
  } else if (state.sort === 'newest') {
    list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || (a.sortOrder - b.sortOrder));
  } else {
    list.sort((a, b) => (Number(b.featured) - Number(a.featured)) || (a.sortOrder - b.sortOrder));
  }
  return list;
}

function renderCategories() {
  const counts = new Map();
  for (const s of state.data.sites) {
    counts.set(s.categoryId, (counts.get(s.categoryId) || 0) + 1);
  }

  const tabsHtml = [
    `<button type="button" class="cat-tab ${state.activeCategory === 'all' ? 'is-active' : ''}" role="tab" aria-selected="${state.activeCategory === 'all'}" data-category="all">
      <span>全部</span>
      <span class="cat-count tabular">${state.data.sites.length}</span>
    </button>`
  ];

  for (const cat of state.data.categories) {
    const isActive = state.activeCategory === cat.id;
    const count = counts.get(cat.id) || 0;
    tabsHtml.push(
      `<button type="button" class="cat-tab ${isActive ? 'is-active' : ''}" role="tab" aria-selected="${isActive}" data-category="${escapeHtml(cat.id)}">
        <span>${escapeHtml(cat.name)}</span>
        <span class="cat-count tabular">${count}</span>
      </button>`
    );
  }
  els.categoryTabs.innerHTML = tabsHtml.join('');
}

function renderCategoryHeader(filteredCount) {
  if (state.activeCategory === 'all') {
    els.activeCategoryTitle.textContent = '全部收录索引';
    els.activeCategoryDesc.textContent = state.data.settings.siteSubtitle || 'AI 中转站、论坛站点与实用资源索引';
  } else {
    const cat = getCategoryMap().get(state.activeCategory);
    els.activeCategoryTitle.textContent = cat ? cat.name : '分类索引';
    els.activeCategoryDesc.textContent = cat?.description || '该分类下的收录列表';
  }
  els.siteCounter.textContent = `${filteredCount} / ${state.data.sites.length}`;
}

function renderSiteIconHtml(site) {
  const domain = extractDomain(site);
  const fallback = escapeHtml(site.avatar || site.name.slice(0, 1).toUpperCase());
  if (!domain) {
    return `<div class="site-icon-box" aria-hidden="true"><span class="site-avatar-fallback">${fallback}</span></div>`;
  }
  const iconUrl = `https://a.favicon.im/${encodeURIComponent(domain)}`;
  return `
    <div class="site-icon-box" aria-hidden="true">
      <img
        class="site-favicon-img"
        src="${iconUrl}"
        alt=""
        width="44"
        height="44"
        decoding="async"
        onerror="this.hidden=true;this.nextElementSibling.hidden=false;"
      >
      <span class="site-avatar-fallback" hidden>${fallback}</span>
    </div>
  `;
}

function renderDonationsForSite(siteId) {
  const matched = (state.data.approvedDonations || []).filter((d) => d.siteId === siteId);
  if (matched.length === 0) return '';

  return `
    <div class="card-donations">
      ${matched
        .slice(0, 3)
        .map((d) => {
          const actionHtml = d.inviteType === 'link'
            ? `<a class="copy-btn" href="${escapeHtml(d.inviteValue)}" target="_blank" rel="noopener noreferrer">使用 ↗</a>`
            : `<button type="button" class="copy-btn" data-copy="${escapeHtml(d.inviteValue)}">复制邀请</button>`;
          return `
            <div class="card-donation-item">
              <span><strong>${escapeHtml(d.donorName)}</strong> 捐赠：<code>${escapeHtml(d.inviteValue)}</code></span>
              ${actionHtml}
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

// AI中转站保持完整详细卡片；其他分类使用简洁卡片展示
function renderAiRelayCard(site, catMap) {
  const isFaved = state.favorites.has(site.id);
  const cat = catMap.get(site.categoryId);
  const goUrl = apiUrl(`/go/${encodeURIComponent(site.id)}`);
  const statusText = site.status === 'testing' ? '待实测' : site.status === 'inactive' ? '可能失效' : '正常';

  const metaParts = [
    escapeHtml(cat?.name || 'AI中转站'),
    `<span class="meta-highlight">${escapeHtml(site.badge || '免费公益')}</span>`,
    statusText,
    `<span class="tabular">点击 ${Number(site.clicks) || 0}</span>`
  ];

  const specs = [...(site.models || []), ...(site.tags || [])];
  if (site.requireKyc) specs.unshift('需要 KYC');
  const uniqueSpecs = [...new Set(specs)].slice(0, 6);

  const specsHtml = uniqueSpecs.length
    ? `<div class="spec-row">${uniqueSpecs.map((t) => `<span class="spec-cell">${escapeHtml(t)}</span>`).join('')}</div>`
    : '';

  const promoHtml = site.promoCode
    ? `<div class="promo-row">
        <span>推广码：<strong class="promo-code-text tabular">${escapeHtml(site.promoCode)}</strong></span>
        <button type="button" class="copy-btn" data-copy="${escapeHtml(site.promoCode)}">复制</button>
      </div>`
    : '';

  const rulesHtml = Array.isArray(site.rules) && site.rules.length
    ? `<details class="rules-details">
        <summary><span>${escapeHtml(site.rulesTitle || '规则与说明')}</span><span>展开</span></summary>
        <ul class="rules-list">${site.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
      </details>`
    : '';

  const approvedForSite = (state.data.approvedDonations || []).filter((d) => d.siteId === site.id);
  const donationsHtml = approvedForSite.length > 0
    ? renderDonationsForSite(site.id)
    : (site.allowDonation ? '<div class="donation-needed-note">暂无邀请码，需要捐赠</div>' : '');

  const donateBtnHtml = site.allowDonation
    ? `<button type="button" class="copy-btn" data-donate-for="${escapeHtml(site.id)}">捐赠邀请</button>`
    : '';

  const quotaHtml = site.quotaSummary
    ? `<div class="quota-foot">
        <div class="quota-main">${escapeHtml(site.quotaSummary)}</div>
        ${site.quotaNote ? `<div class="quota-note">${escapeHtml(site.quotaNote)}</div>` : ''}
      </div>`
    : '';

  if (state.view === 'list') {
    return `
      <article class="site-card ${site.featured ? 'is-featured' : ''}">
        <div class="card-col">
          <div class="card-head">
            <div class="card-identity">
              ${renderSiteIconHtml(site)}
              <div class="card-title-wrap">
                <h2 class="card-title">${escapeHtml(site.name)}</h2>
                <div class="card-meta-line">${metaParts.join(' · ')}</div>
              </div>
            </div>
            <button type="button" class="fav-btn ${isFaved ? 'is-faved' : ''}" data-fav="${escapeHtml(site.id)}" aria-label="收藏 ${escapeHtml(site.name)}" aria-pressed="${isFaved}">${isFaved ? '★' : '☆'}</button>
          </div>
          <p class="card-summary">${escapeHtml(site.summary)}</p>
        </div>

        <div class="card-col">
          ${site.welfare ? `<div class="welfare-block"><span class="block-label">新用户福利</span>${escapeHtml(site.welfare)}</div>` : ''}
          ${specsHtml}
          ${rulesHtml}
        </div>

        <div class="card-col">
          ${quotaHtml}
          ${promoHtml}
          ${donationsHtml}
          <a class="cta-btn" href="${goUrl}" target="_blank" rel="noopener noreferrer">
            <span>${escapeHtml(site.ctaText || '查看福利并注册')}</span>
            <span aria-hidden="true">↗</span>
          </a>
          ${donateBtnHtml}
        </div>
      </article>
    `;
  }

  return `
    <article class="site-card ${site.featured ? 'is-featured' : ''}">
      <div class="card-head">
        <div class="card-identity">
          ${renderSiteIconHtml(site)}
          <div class="card-title-wrap">
            <h2 class="card-title">${escapeHtml(site.name)}</h2>
            <div class="card-meta-line">${metaParts.join(' · ')}</div>
          </div>
        </div>
        <button type="button" class="fav-btn ${isFaved ? 'is-faved' : ''}" data-fav="${escapeHtml(site.id)}" aria-label="收藏 ${escapeHtml(site.name)}" aria-pressed="${isFaved}">${isFaved ? '★' : '☆'}</button>
      </div>

      <p class="card-summary">${escapeHtml(site.summary)}</p>
      ${site.welfare ? `<div class="welfare-block"><span class="block-label">新用户福利</span>${escapeHtml(site.welfare)}</div>` : ''}
      ${specsHtml}
      <a class="cta-btn" href="${goUrl}" target="_blank" rel="noopener noreferrer">
        <span>${escapeHtml(site.ctaText || '查看福利并注册')}</span>
        <span aria-hidden="true">↗</span>
      </a>
      ${promoHtml}
      ${donationsHtml}
      ${donateBtnHtml}
      ${rulesHtml}
      ${quotaHtml}
    </article>
  `;
}

function renderSimpleCard(site, catMap) {
  const isFaved = state.favorites.has(site.id);
  const cat = catMap.get(site.categoryId);
  const goUrl = apiUrl(`/go/${encodeURIComponent(site.id)}`);

  const metaParts = [
    escapeHtml(cat?.name || '其他'),
    site.registrationMode ? `<span class="meta-highlight">${escapeHtml(site.registrationMode)}</span>` : escapeHtml(site.badge || '收录'),
    `<span class="tabular">点击 ${Number(site.clicks) || 0}</span>`
  ];

  const tagsHtml = (site.tags || []).length
    ? `<div class="spec-row">${site.tags.slice(0, 4).map((t) => `<span class="spec-cell">${escapeHtml(t)}</span>`).join('')}</div>`
    : '';

  const promoHtml = site.promoCode
    ? `<div class="promo-row">
        <span>邀请码：<strong class="promo-code-text tabular">${escapeHtml(site.promoCode)}</strong></span>
        <button type="button" class="copy-btn" data-copy="${escapeHtml(site.promoCode)}">复制</button>
      </div>`
    : '';

  const approvedForSite = (state.data.approvedDonations || []).filter((d) => d.siteId === site.id);
  const donationsHtml = approvedForSite.length > 0
    ? renderDonationsForSite(site.id)
    : (site.allowDonation ? '<div class="donation-needed-note">暂无邀请码，需要捐赠</div>' : '');

  const forumDonateHint = site.allowDonation
    ? `<button type="button" class="copy-btn" data-donate-for="${escapeHtml(site.id)}">捐赠邀请</button>`
    : '';

  if (state.view === 'list') {
    return `
      <article class="site-card is-compact ${site.featured ? 'is-featured' : ''}">
        <div class="card-col">
          <div class="card-head">
            <div class="card-identity">
              ${renderSiteIconHtml(site)}
              <div class="card-title-wrap">
                <h2 class="card-title">${escapeHtml(site.name)}</h2>
                <div class="card-meta-line">${metaParts.join(' · ')}</div>
              </div>
            </div>
            <button type="button" class="fav-btn ${isFaved ? 'is-faved' : ''}" data-fav="${escapeHtml(site.id)}" aria-label="收藏 ${escapeHtml(site.name)}" aria-pressed="${isFaved}">${isFaved ? '★' : '☆'}</button>
          </div>
          <p class="card-summary">${escapeHtml(site.summary)}</p>
        </div>

        <div class="card-col">
          ${site.quotaSummary ? `<div class="quota-main">${escapeHtml(site.quotaSummary)}</div>` : ''}
          ${tagsHtml}
          ${donationsHtml}
        </div>

        <div class="card-col">
          ${promoHtml}
          <a class="cta-btn" href="${goUrl}" target="_blank" rel="noopener noreferrer">
            <span>${escapeHtml(site.ctaText || '直达站点')}</span>
            <span aria-hidden="true">↗</span>
          </a>
          ${forumDonateHint}
        </div>
      </article>
    `;
  }

  return `
    <article class="site-card is-compact ${site.featured ? 'is-featured' : ''}">
      <div class="card-head">
        <div class="card-identity">
          ${renderSiteIconHtml(site)}
          <div class="card-title-wrap">
            <h2 class="card-title">${escapeHtml(site.name)}</h2>
            <div class="card-meta-line">${metaParts.join(' · ')}</div>
          </div>
        </div>
        <button type="button" class="fav-btn ${isFaved ? 'is-faved' : ''}" data-fav="${escapeHtml(site.id)}" aria-label="收藏 ${escapeHtml(site.name)}" aria-pressed="${isFaved}">${isFaved ? '★' : '☆'}</button>
      </div>

      <p class="card-summary">${escapeHtml(site.summary)}</p>
      ${site.quotaSummary ? `<div class="quota-note">${escapeHtml(site.quotaSummary)}</div>` : ''}
      ${tagsHtml}
      ${promoHtml}
      ${donationsHtml}
      <div class="card-head" style="margin-top:auto;gap:8px;">
        <a class="cta-btn" href="${goUrl}" target="_blank" rel="noopener noreferrer">
          <span>${escapeHtml(site.ctaText || '直达站点')}</span>
          <span aria-hidden="true">↗</span>
        </a>
        ${forumDonateHint}
      </div>
    </article>
  `;
}

function renderApprovedDonationsSection() {
  const donations = state.data.approvedDonations || [];
  const show = donations.length > 0 && (state.activeCategory === 'all' || state.activeCategory === 'forum');
  els.donationsSection.hidden = !show;
  if (!show) return;

  els.donationsGrid.innerHTML = donations
    .map((d) => {
      const actionBtn = d.inviteType === 'link'
        ? `<a class="btn-solid btn-sm" href="${escapeHtml(d.inviteValue)}" target="_blank" rel="noopener noreferrer">前往使用 ↗</a>`
        : `<button type="button" class="btn-outline btn-sm" data-copy="${escapeHtml(d.inviteValue)}">复制邀请码</button>`;
      return `
        <article class="donation-card">
          <div class="donation-head">
            <span class="donation-forum">${escapeHtml(d.forumName)}</span>
            <span class="donation-donor">${escapeHtml(d.donorName)} · ${escapeHtml(d.createdAt)}</span>
          </div>
          <div class="promo-row">
            <code class="promo-code-text">${escapeHtml(d.inviteValue)}</code>
            ${actionBtn}
          </div>
          ${d.note ? `<p class="donation-note">${escapeHtml(d.note)}</p>` : ''}
        </article>
      `;
    })
    .join('');
}

function renderCompareTable(sites) {
  const aiSites = sites.filter((s) => s.categoryId === 'ai-relay');
  const show = state.activeCategory === 'ai-relay' && state.data.settings.showCompareTable !== false && aiSites.length > 0;
  els.compareSection.hidden = !show;
  if (!show) return;

  els.compareTableBody.innerHTML = aiSites
    .map((site) => {
      const gate = [
        site.registrationMode || '常规注册',
        site.requireKyc ? '需 KYC' : '免 KYC'
      ].join(' · ');

      return `
        <tr>
          <th scope="row">${escapeHtml(site.name)}</th>
          <td data-label="福利与额度">${escapeHtml(site.quotaSummary || site.welfare || site.summary)}</td>
          <td data-label="门槛 / KYC">${escapeHtml(gate)}</td>
          <td data-label="推广码">${site.promoCode ? `<code>${escapeHtml(site.promoCode)}</code>` : '--'}</td>
          <td data-label="热度" class="tabular">${Number(site.clicks) || 0} 次</td>
          <td data-label="入口"><a class="table-link" href="${apiUrl(`/go/${encodeURIComponent(site.id)}`)}" target="_blank" rel="noopener noreferrer">前往 ↗</a></td>
        </tr>
      `;
    })
    .join('');
}

function renderFaqs() {
  const faqs = state.data.faqs || [];
  const show = state.data.settings.showFaq !== false && faqs.length > 0;
  els.faqSection.hidden = !show;
  if (!show) return;

  els.faqList.innerHTML = faqs
    .map(
      (faq) => `
      <details class="faq-item">
        <summary>${escapeHtml(faq.question)}</summary>
        <div class="faq-answer">${escapeHtml(faq.answer)}</div>
      </details>
    `
    )
    .join('');
}

function renderAll() {
  const catMap = getCategoryMap();
  const filtered = getFilteredSites();

  renderCategories();
  renderCategoryHeader(filtered.length);

  els.sitesContainer.className = state.view === 'list' ? 'cards-grid is-list' : 'cards-grid';
  if (filtered.length === 0) {
    els.sitesContainer.innerHTML = '';
    els.emptyState.hidden = false;

    const activeCat = catMap.get(state.activeCategory);
    const hasFilter = state.search || state.pricing !== 'all' || state.noKycOnly || state.onlyFavs;
    if (activeCat && !hasFilter) {
      els.emptyTitle.textContent = `「${activeCat.name}」分类暂未添加站点`;
      els.emptyDesc.textContent = '该分类当前预留为空白，可在后台管理随时新增。';
      els.resetFiltersBtn.hidden = true;
    } else {
      els.emptyTitle.textContent = '没有找到匹配的站点';
      els.emptyDesc.textContent = '请调整关键词或重置筛选条件后重试。';
      els.resetFiltersBtn.hidden = false;
    }
  } else {
    els.emptyState.hidden = true;
    els.sitesContainer.innerHTML = filtered
      .map((s) => (s.categoryId === 'ai-relay' ? renderAiRelayCard(s, catMap) : renderSimpleCard(s, catMap)))
      .join('');
  }

  renderApprovedDonationsSection();
  renderCompareTable(filtered);
  renderFaqs();
}

function applyGlobalSettings() {
  const { settings, updatedAt } = state.data;
  const siteName = settings.siteName || 'NieGe Meta AFF Navigation';
  document.title = siteName;
  els.siteName.textContent = siteName;
  els.updatedDate.textContent = updatedAt || '--';
  els.footerUpdated.textContent = `更新：${updatedAt || '--'}`;
  els.footerDisclaimer.textContent = settings.footerDisclaimer || '';

  if (!localStorage.getItem(STORAGE_STYLE_KEY) && settings.defaultStyle) {
    applyStyle(settings.defaultStyle, false);
  }

  const dismissed = sessionStorage.getItem(STORAGE_NOTICE_DISMISSED) === '1';
  if (settings.showAnnouncement !== false && settings.announcement && !dismissed) {
    els.noticeText.textContent = settings.announcement;
    els.noticeBanner.hidden = false;
  } else {
    els.noticeBanner.hidden = true;
  }
}

function populateDonateForumOptions(preselectSiteId = '') {
  const donationSites = state.data.sites.filter((s) => Boolean(s.allowDonation));
  els.donateSiteSelect.innerHTML =
    donationSites
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}（${escapeHtml(extractDomain(s))}）</option>`)
      .join('') +
    '<option value="">其他论坛（手动填写名称）</option>';

  if (preselectSiteId && donationSites.some((s) => s.id === preselectSiteId)) {
    els.donateSiteSelect.value = preselectSiteId;
  } else if (donationSites.length > 0) {
    els.donateSiteSelect.value = donationSites[0].id;
  } else {
    els.donateSiteSelect.value = '';
  }
  syncDonateForumInputVisibility();
}

function syncDonateForumInputVisibility() {
  const selectedId = els.donateSiteSelect.value;
  if (selectedId) {
    const matched = state.data.sites.find((s) => s.id === selectedId);
    els.donateForumName.value = matched?.name || '';
    els.donateForumName.readOnly = true;
  } else {
    els.donateForumName.value = '';
    els.donateForumName.readOnly = false;
  }
}

function openDonateModal(preselectSiteId = '') {
  populateDonateForumOptions(preselectSiteId);
  els.donateInviteValue.value = '';
  els.donateNote.value = '';
  els.donateModal.showModal();
}

async function init() {
  loadStyle();
  loadTheme();
  loadFavorites();

  try {
    const res = await fetch(apiUrl('/api/public'));
    if (!res.ok) throw new Error('加载数据失败');
    const json = await res.json();
    state.data = {
      updatedAt: json.updatedAt || '',
      settings: json.settings || {},
      categories: json.categories || [],
      sites: json.sites || [],
      faqs: json.faqs || [],
      approvedDonations: json.approvedDonations || []
    };
    applyGlobalSettings();
    renderAll();
  } catch (err) {
    showToast(err.message || '加载导航数据失败');
  }
}

// 事件绑定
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
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  applyTheme(current === 'light' ? 'dark' : 'light');
});

els.searchInput.addEventListener('input', (e) => {
  state.search = e.target.value;
  renderAll();
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    els.searchInput.focus();
    els.searchInput.select();
  }
});

els.categoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.cat-tab');
  if (!btn) return;
  state.activeCategory = btn.dataset.category || 'all';
  renderAll();
});

els.pricingFilterGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  state.pricing = btn.dataset.pricing || 'all';
  for (const child of els.pricingFilterGroup.querySelectorAll('.seg-btn')) {
    child.classList.toggle('is-active', child === btn);
  }
  renderAll();
});

els.noKycCheckbox.addEventListener('change', (e) => {
  state.noKycOnly = Boolean(e.target.checked);
  renderAll();
});

els.sortSelect.addEventListener('change', (e) => {
  state.sort = e.target.value;
  renderAll();
});

els.favFilterBtn.addEventListener('click', () => {
  state.onlyFavs = !state.onlyFavs;
  els.favFilterBtn.setAttribute('aria-pressed', String(state.onlyFavs));
  renderAll();
});

function setView(view) {
  state.view = view;
  els.gridViewBtn.classList.toggle('is-active', view === 'grid');
  els.listViewBtn.classList.toggle('is-active', view === 'list');
  renderAll();
}

els.gridViewBtn.addEventListener('click', () => setView('grid'));
els.listViewBtn.addEventListener('click', () => setView('list'));

els.noticeCloseBtn.addEventListener('click', () => {
  els.noticeBanner.hidden = true;
  sessionStorage.setItem(STORAGE_NOTICE_DISMISSED, '1');
});

els.resetFiltersBtn.addEventListener('click', () => {
  state.search = '';
  state.pricing = 'all';
  state.noKycOnly = false;
  state.onlyFavs = false;
  els.searchInput.value = '';
  els.noKycCheckbox.checked = false;
  els.favFilterBtn.setAttribute('aria-pressed', 'false');
  for (const child of els.pricingFilterGroup.querySelectorAll('.seg-btn')) {
    child.classList.toggle('is-active', child.dataset.pricing === 'all');
  }
  renderAll();
});

els.openDonateBtn.addEventListener('click', () => openDonateModal(''));
els.donateSectionBtn.addEventListener('click', () => openDonateModal(''));
els.donateSiteSelect.addEventListener('change', syncDonateForumInputVisibility);

els.donateForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    siteId: els.donateSiteSelect.value,
    forumName: els.donateForumName.value.trim(),
    inviteType: els.donateInviteType.value,
    inviteValue: els.donateInviteValue.value.trim(),
    note: els.donateNote.value.trim(),
    donorName: els.donateDonorName.value.trim(),
    donorContact: els.donateDonorContact.value.trim()
  };

  if (!payload.forumName) {
    showToast('请先选择或填写论坛名称');
    return;
  }

  try {
    const res = await fetch(apiUrl('/api/public/donations'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || '提交失败');
    els.donateModal.close();
    showToast(json.message || '捐赠已提交，等待管理员审核');
  } catch (err) {
    showToast(err.message || '捐赠提交失败');
  }
});

document.addEventListener('click', async (e) => {
  const favBtn = e.target.closest('[data-fav]');
  if (favBtn) {
    const id = favBtn.dataset.fav;
    const site = state.data.sites.find((s) => s.id === id);
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
      showToast(`已取消收藏「${site?.name || id}」`);
    } else {
      state.favorites.add(id);
      showToast(`已收藏「${site?.name || id}」`);
    }
    saveFavorites();
    renderAll();
    return;
  }

  const copyBtn = e.target.closest('[data-copy]');
  if (copyBtn) {
    const text = copyBtn.dataset.copy || '';
    try {
      await navigator.clipboard.writeText(text);
      showToast(`已复制：${text}`);
    } catch {
      showToast(`内容：${text}`);
    }
    return;
  }

  const donateForBtn = e.target.closest('[data-donate-for]');
  if (donateForBtn) {
    openDonateModal(donateForBtn.dataset.donateFor || '');
  }
});

init();

import seedData from '../../data/seed.json';

const SITE_DATA_KEY = 'aff_nav_data_v3';
const CLICK_STATS_KEY = 'aff_nav_clicks_v1';
const DONATIONS_KEY = 'aff_nav_donations_v1';
const SESSION_COOKIE_NAME = 'aff_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function buildCorsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const configured = String(env.CORS_ORIGINS || '').trim();
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin'
  };

  if (!origin) return headers;

  if (configured === '*') {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
    return headers;
  }

  if (configured) {
    const allowed = configured.split(',').map((s) => s.trim()).filter(Boolean);
    if (allowed.includes(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Access-Control-Allow-Credentials'] = 'true';
      return headers;
    }
  }

  const reqOrigin = new URL(request.url).origin;
  if (origin === reqOrigin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  return headers;
}

function jsonResponse(request, env, payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(request, env),
      ...extraHeaders
    }
  });
}

function errorResponse(request, env, message, status = 400) {
  return jsonResponse(request, env, { ok: false, error: message }, status);
}

function todayDateString() {
  return new Date().toISOString().slice(0, 10);
}

function nowIsoString() {
  return new Date().toISOString();
}

function slugifyId(input, fallbackPrefix = 'item') {
  const cleaned = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleaned) return cleaned;
  return `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function isSafeHttpUrl(raw) {
  try {
    const parsed = new URL(String(raw || '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function extractDomain(rawUrl, explicitDomain = '') {
  const cleanExplicit = String(explicitDomain || '').trim().replace(/^https?:\/\//i, '').split('/')[0];
  if (cleanExplicit) return cleanExplicit;
  try {
    return new URL(String(rawUrl || '').trim()).hostname;
  } catch {
    return '';
  }
}

function normalizeStringArray(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeData(raw) {
  const base = structuredClone(seedData);
  const input = raw && typeof raw === 'object' ? raw : {};

  const settings = {
    siteName: String(input.settings?.siteName ?? base.settings.siteName).trim() || base.settings.siteName,
    siteSubtitle: String(input.settings?.siteSubtitle ?? base.settings.siteSubtitle).trim(),
    announcement: String(input.settings?.announcement ?? base.settings.announcement).trim(),
    showAnnouncement: input.settings?.showAnnouncement !== undefined ? Boolean(input.settings.showAnnouncement) : base.settings.showAnnouncement,
    showCompareTable: input.settings?.showCompareTable !== undefined ? Boolean(input.settings.showCompareTable) : base.settings.showCompareTable,
    showFaq: input.settings?.showFaq !== undefined ? Boolean(input.settings.showFaq) : base.settings.showFaq,
    defaultStyle: ['swiss', 'tibosay'].includes(input.settings?.defaultStyle) ? input.settings.defaultStyle : (base.settings.defaultStyle || 'swiss'),
    footerDisclaimer: String(input.settings?.footerDisclaimer ?? base.settings.footerDisclaimer).trim()
  };

  const categoriesRaw = Array.isArray(input.categories) ? input.categories : base.categories;
  const categories = categoriesRaw.map((cat, idx) => {
    const id = String(cat?.id || slugifyId(cat?.slug || cat?.name, 'cat')).trim();
    return {
      id,
      name: String(cat?.name || id).trim(),
      slug: String(cat?.slug || id).trim(),
      icon: String(cat?.icon || '📁').trim(),
      description: String(cat?.description || '').trim(),
      sortOrder: Number.isFinite(Number(cat?.sortOrder)) ? Number(cat.sortOrder) : idx + 1,
      visible: cat?.visible !== false
    };
  });

  if (!categories.some((c) => c.id === 'other')) {
    categories.push({
      id: 'other',
      name: '其他',
      slug: 'other',
      icon: '📦',
      description: '其他实用工具与优惠站点',
      sortOrder: categories.length + 1,
      visible: true
    });
  }

  const categoryIds = new Set(categories.map((c) => c.id));
  const sitesRaw = Array.isArray(input.sites) ? input.sites : [];
  const sites = sitesRaw.map((site, idx) => {
    const name = String(site?.name || `未命名站点 ${idx + 1}`).trim();
    const id = String(site?.id || slugifyId(name, 'site')).trim();
    const categoryId = categoryIds.has(site?.categoryId) ? site.categoryId : 'other';
    const pricingType = ['free', 'paid', 'freemium'].includes(site?.pricingType) ? site.pricingType : 'free';
    const status = ['active', 'testing', 'inactive'].includes(site?.status) ? site.status : 'active';
    const defaultBadge = pricingType === 'paid' ? '付费' : pricingType === 'freemium' ? '免费+付费' : '免费公益';
    const url = String(site?.url || '').trim();

    return {
      id,
      categoryId,
      name,
      domain: extractDomain(url, site?.domain),
      avatar: String(site?.avatar || name.slice(0, 1).toUpperCase() || 'A').trim().slice(0, 2),
      pricingType,
      badge: String(site?.badge || defaultBadge).trim(),
      featured: Boolean(site?.featured),
      sortOrder: Number.isFinite(Number(site?.sortOrder)) ? Number(site.sortOrder) : idx + 1,
      status,
      visible: site?.visible !== false,
      allowDonation: Boolean(site?.allowDonation),
      summary: String(site?.summary || '').trim(),
      url,
      ctaText: String(site?.ctaText || '查看福利并注册').trim(),
      welfare: String(site?.welfare || '').trim(),
      quotaSummary: String(site?.quotaSummary || '').trim(),
      quotaNote: String(site?.quotaNote || '').trim(),
      promoCode: String(site?.promoCode || '').trim(),
      requireKyc: Boolean(site?.requireKyc),
      registrationMode: String(site?.registrationMode || '').trim(),
      models: normalizeStringArray(site?.models),
      tags: normalizeStringArray(site?.tags),
      rulesTitle: String(site?.rulesTitle || '规则与说明').trim(),
      rules: normalizeStringArray(site?.rules),
      createdAt: String(site?.createdAt || todayDateString()).trim()
    };
  });

  const faqsRaw = Array.isArray(input.faqs) ? input.faqs : base.faqs;
  const faqs = faqsRaw
    .map((faq, idx) => ({
      id: String(faq?.id || `faq-${idx + 1}`).trim(),
      question: String(faq?.question || '').trim(),
      answer: String(faq?.answer || '').trim()
    }))
    .filter((faq) => faq.question && faq.answer);

  return {
    version: Number(input.version) || Number(seedData.version) || 4,
    updatedAt: String(input.updatedAt || todayDateString()).trim(),
    settings,
    categories,
    sites,
    faqs
  };
}

async function loadData(env) {
  if (!env.NAV_KV) {
    return normalizeData(structuredClone(seedData));
  }
  const stored = await env.NAV_KV.get(SITE_DATA_KEY, 'json');
  if (!stored) {
    return normalizeData(structuredClone(seedData));
  }
  const normalized = normalizeData(stored);
  const targetVersion = Number(seedData.version) || 4;
  if ((Number(stored.version) || 0) < targetVersion) {
    const existingIds = new Set(normalized.sites.map((s) => s.id));
    let added = false;
    for (const seedSite of seedData.sites || []) {
      if (!existingIds.has(seedSite.id)) {
        normalized.sites.push(structuredClone(seedSite));
        existingIds.add(seedSite.id);
        added = true;
      }
    }
    normalized.version = targetVersion;
    if (added) {
      normalized.updatedAt = seedData.updatedAt || todayDateString();
    }
    await env.NAV_KV.put(SITE_DATA_KEY, JSON.stringify(normalized));
  }
  return normalized;
}

async function saveData(env, data) {
  if (!env.NAV_KV) {
    throw new Error('KV_NOT_BOUND');
  }
  const normalized = normalizeData(data);
  normalized.version = Number(seedData.version) || 4;
  normalized.updatedAt = todayDateString();
  await env.NAV_KV.put(SITE_DATA_KEY, JSON.stringify(normalized));
  return normalized;
}

async function loadClicks(env) {
  if (!env.NAV_KV) return {};
  const stored = await env.NAV_KV.get(CLICK_STATS_KEY, 'json');
  return stored && typeof stored === 'object' ? stored : {};
}

async function incrementClick(env, siteId) {
  if (!env.NAV_KV || !siteId) return;
  const clicks = await loadClicks(env);
  clicks[siteId] = (Number(clicks[siteId]) || 0) + 1;
  await env.NAV_KV.put(CLICK_STATS_KEY, JSON.stringify(clicks));
}

async function loadDonations(env) {
  if (!env.NAV_KV) return [];
  const stored = await env.NAV_KV.get(DONATIONS_KEY, 'json');
  return Array.isArray(stored) ? stored : [];
}

async function saveDonations(env, list) {
  if (!env.NAV_KV) {
    throw new Error('KV_NOT_BOUND');
  }
  const clean = Array.isArray(list) ? list : [];
  await env.NAV_KV.put(DONATIONS_KEY, JSON.stringify(clean));
  return clean;
}

function constantTimeEqual(a, b) {
  const enc = new TextEncoder();
  const bufA = enc.encode(String(a || ''));
  const bufB = enc.encode(String(b || ''));
  const maxLen = Math.max(bufA.length, bufB.length);
  let diff = bufA.length ^ bufB.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (bufA[i] || 0) ^ (bufB[i] || 0);
  }
  return diff === 0;
}

async function hmacSign(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function getSessionSecret(env) {
  return String(env.SESSION_SECRET || env.ADMIN_PASSWORD || '').trim();
}

async function createSessionToken(env) {
  const secret = getSessionSecret(env);
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = String(exp);
  const sig = await hmacSign(secret, payload);
  return `${payload}.${sig}`;
}

function extractRequestToken(request) {
  const authHeader = request.headers.get('Authorization') || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(request.headers.get('Cookie'));
  return cookies[SESSION_COOKIE_NAME] || '';
}

async function verifySession(request, env) {
  const adminPassword = String(env.ADMIN_PASSWORD || '').trim();
  if (!adminPassword) return false;

  const token = extractRequestToken(request);
  if (!token || !token.includes('.')) return false;

  const [expStr, sigHex] = token.split('.', 2);
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;

  const expectedSig = await hmacSign(getSessionSecret(env), expStr);
  return constantTimeEqual(sigHex, expectedSig);
}

function buildSessionCookieHeader(request, token, maxAge = SESSION_TTL_SECONDS) {
  const url = new URL(request.url);
  const isHttps = url.protocol === 'https:';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${maxAge}`
  ];
  if (isHttps) {
    parts.push('SameSite=Lax', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function sortCategories(categories) {
  return [...categories].sort((a, b) => (a.sortOrder - b.sortOrder) || a.name.localeCompare(b.name, 'zh-CN'));
}

function sortSites(sites) {
  return [...sites].sort(
    (a, b) => (Number(b.featured) - Number(a.featured)) || (a.sortOrder - b.sortOrder) || a.name.localeCompare(b.name, 'zh-CN')
  );
}

function sortDonationsForAdmin(donations) {
  const rank = { pending: 0, approved: 1, rejected: 2 };
  return [...donations].sort((a, b) => {
    const ra = rank[a.status] ?? 9;
    const rb = rank[b.status] ?? 9;
    if (ra !== rb) return ra - rb;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

async function handlePublicData(request, env) {
  const [data, clicks, donations] = await Promise.all([loadData(env), loadClicks(env), loadDonations(env)]);
  const visibleCategories = sortCategories(data.categories.filter((c) => c.visible !== false));
  const visibleCategoryIds = new Set(visibleCategories.map((c) => c.id));
  const visibleSites = sortSites(
    data.sites.filter((s) => s.visible !== false && visibleCategoryIds.has(s.categoryId))
  ).map((s) => ({
    ...s,
    clicks: Number(clicks[s.id]) || 0
  }));

  const approvedDonations = donations
    .filter((d) => d.status === 'approved')
    .sort((a, b) => String(b.reviewedAt || b.createdAt).localeCompare(String(a.reviewedAt || a.createdAt)))
    .map((d) => ({
      id: d.id,
      siteId: d.siteId || '',
      forumName: d.forumName,
      forumUrl: d.forumUrl || '',
      inviteType: d.inviteType,
      inviteValue: d.inviteValue,
      note: d.note || '',
      donorName: d.donorName || '匿名坛友',
      createdAt: String(d.createdAt || '').slice(0, 10)
    }));

  return jsonResponse(request, env, {
    ok: true,
    updatedAt: data.updatedAt,
    settings: data.settings,
    categories: visibleCategories,
    sites: visibleSites,
    faqs: data.faqs,
    approvedDonations
  });
}

async function handlePublicDonationSubmit(request, env) {
  if (!env.NAV_KV) {
    return errorResponse(request, env, '尚未绑定 NAV_KV 存储，暂无法提交捐赠，请联系管理员。', 503);
  }
  const body = await readJsonBody(request);
  if (!body || typeof body !== 'object') {
    return errorResponse(request, env, '提交格式必须是 JSON 对象');
  }

  const data = await loadData(env);
  const siteId = String(body.siteId || '').trim();
  const matchedSite = siteId ? data.sites.find((s) => s.id === siteId) : null;
  if (matchedSite && !matchedSite.allowDonation) {
    return errorResponse(request, env, `站点「${matchedSite.name}」当前未开启捐赠邀请功能`, 400);
  }

  const forumName = matchedSite ? matchedSite.name : String(body.forumName || '').trim().slice(0, 60);
  const forumUrlRaw = matchedSite ? matchedSite.url : String(body.forumUrl || '').trim();
  const inviteValue = String(body.inviteValue || '').trim().slice(0, 300);
  const inviteType = body.inviteType === 'link' || /^https?:\/\//i.test(inviteValue) ? 'link' : 'code';
  const note = String(body.note || '').trim().slice(0, 300);
  const donorName = String(body.donorName || '').trim().slice(0, 40) || '匿名坛友';
  const donorContact = String(body.donorContact || '').trim().slice(0, 80);

  if (!forumName) return errorResponse(request, env, '请选择或填写论坛名称');
  if (!inviteValue) return errorResponse(request, env, '请填写捐赠的邀请码或邀请链接');
  if (inviteType === 'link' && !isSafeHttpUrl(inviteValue)) {
    return errorResponse(request, env, '邀请链接必须以 http:// 或 https:// 开头');
  }
  if (forumUrlRaw && !isSafeHttpUrl(forumUrlRaw)) {
    return errorResponse(request, env, '论坛网址格式不合法');
  }

  const donations = await loadDonations(env);
  const newItem = {
    id: `don-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    siteId: matchedSite ? matchedSite.id : '',
    forumName,
    forumUrl: forumUrlRaw || '',
    inviteType,
    inviteValue,
    note,
    donorName,
    donorContact,
    status: 'pending',
    createdAt: nowIsoString(),
    reviewedAt: ''
  };

  donations.unshift(newItem);
  await saveDonations(env, donations);

  return jsonResponse(request, env, {
    ok: true,
    message: '捐赠提交成功，已进入管理员审核队列，审核通过后将在页面展示。',
    id: newItem.id
  }, 201);
}

async function handleRedirect(request, env, ctx, siteId) {
  const data = await loadData(env);
  const site = data.sites.find((s) => s.id === siteId && s.visible !== false);
  if (!site || !isSafeHttpUrl(site.url)) {
    return errorResponse(request, env, '未找到有效的目标站点链接', 404);
  }
  const inc = incrementClick(env, site.id);
  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(inc);
  } else {
    await inc;
  }
  return Response.redirect(site.url, 302);
}

async function handleAdminRoutes(request, env, pathname) {
  if (pathname === '/api/auth/me' && request.method === 'GET') {
    const authenticated = await verifySession(request, env);
    return jsonResponse(request, env, {
      ok: true,
      authenticated,
      authConfigured: Boolean(String(env.ADMIN_PASSWORD || '').trim()),
      kvBound: Boolean(env.NAV_KV)
    });
  }

  if (pathname === '/api/auth/login' && request.method === 'POST') {
    const adminPassword = String(env.ADMIN_PASSWORD || '').trim();
    if (!adminPassword) {
      return errorResponse(request, env, '尚未配置 ADMIN_PASSWORD 环境变量，请在 .dev.vars 或 Cloudflare Pages Secret 中设置。', 503);
    }
    const body = await readJsonBody(request);
    if (!body || !constantTimeEqual(body.password, adminPassword)) {
      return errorResponse(request, env, '管理员密码错误', 401);
    }
    const token = await createSessionToken(env);
    return jsonResponse(
      request,
      env,
      { ok: true, authenticated: true, token },
      200,
      { 'Set-Cookie': buildSessionCookieHeader(request, token) }
    );
  }

  if (pathname === '/api/auth/logout' && request.method === 'POST') {
    return jsonResponse(
      request,
      env,
      { ok: true },
      200,
      { 'Set-Cookie': buildSessionCookieHeader(request, '', 0) }
    );
  }

  const authed = await verifySession(request, env);
  if (!authed) {
    return errorResponse(request, env, '未登录或登录态已过期，请先登录后台。', 401);
  }

  if (pathname === '/api/admin/data' && request.method === 'GET') {
    const [data, clicks, donations] = await Promise.all([loadData(env), loadClicks(env), loadDonations(env)]);
    data.categories = sortCategories(data.categories);
    data.sites = sortSites(data.sites);
    return jsonResponse(request, env, {
      ok: true,
      data,
      clicks,
      donations: sortDonationsForAdmin(donations),
      kvBound: Boolean(env.NAV_KV)
    });
  }

  if (pathname === '/api/admin/donations' && request.method === 'GET') {
    const donations = await loadDonations(env);
    return jsonResponse(request, env, {
      ok: true,
      donations: sortDonationsForAdmin(donations)
    });
  }

  if (pathname === '/api/admin/export' && request.method === 'GET') {
    const data = await loadData(env);
    return new Response(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="aff-nav-backup-${todayDateString()}.json"`,
        'Cache-Control': 'no-store',
        ...buildCorsHeaders(request, env)
      }
    });
  }

  try {
    if (pathname.startsWith('/api/admin/donations/')) {
      const id = decodeURIComponent(pathname.slice('/api/admin/donations/'.length));
      const donations = await loadDonations(env);
      const index = donations.findIndex((d) => d.id === id);
      if (index === -1) return errorResponse(request, env, '捐赠记录不存在', 404);

      if (request.method === 'PUT') {
        const body = await readJsonBody(request);
        if (!body || typeof body !== 'object') return errorResponse(request, env, '请求体必须是 JSON 对象');
        const cur = donations[index];
        const nextStatus = ['pending', 'approved', 'rejected'].includes(body.status) ? body.status : cur.status;
        const nextInviteValue = body.inviteValue !== undefined ? String(body.inviteValue).trim().slice(0, 300) : cur.inviteValue;
        if (!nextInviteValue) return errorResponse(request, env, '邀请码或邀请链接不能为空');

        const nextInviteType = body.inviteType === 'link' || /^https?:\/\//i.test(nextInviteValue) ? 'link' : 'code';
        if (nextInviteType === 'link' && !isSafeHttpUrl(nextInviteValue)) {
          return errorResponse(request, env, '邀请链接必须以 http:// 或 https:// 开头');
        }

        donations[index] = {
          ...cur,
          siteId: body.siteId !== undefined ? String(body.siteId).trim() : cur.siteId,
          forumName: body.forumName !== undefined ? String(body.forumName).trim().slice(0, 60) : cur.forumName,
          forumUrl: body.forumUrl !== undefined ? String(body.forumUrl).trim() : cur.forumUrl,
          inviteType: nextInviteType,
          inviteValue: nextInviteValue,
          note: body.note !== undefined ? String(body.note).trim().slice(0, 300) : cur.note,
          donorName: body.donorName !== undefined ? String(body.donorName).trim().slice(0, 40) : cur.donorName,
          status: nextStatus,
          reviewedAt: nowIsoString()
        };
        await saveDonations(env, donations);
        return jsonResponse(request, env, { ok: true, donations: sortDonationsForAdmin(donations) });
      }

      if (request.method === 'DELETE') {
        donations.splice(index, 1);
        await saveDonations(env, donations);
        return jsonResponse(request, env, { ok: true, donations: sortDonationsForAdmin(donations) });
      }
    }

    if (pathname === '/api/admin/settings' && request.method === 'PUT') {
      const body = await readJsonBody(request);
      if (!body || typeof body !== 'object') return errorResponse(request, env, '请求体必须是 JSON 对象');
      const data = await loadData(env);
      if (body.settings && typeof body.settings === 'object') {
        data.settings = { ...data.settings, ...body.settings };
      }
      if (Array.isArray(body.faqs)) {
        data.faqs = body.faqs;
      }
      const saved = await saveData(env, data);
      return jsonResponse(request, env, { ok: true, data: saved });
    }

    if (pathname === '/api/admin/categories' && request.method === 'POST') {
      const body = await readJsonBody(request);
      if (!body || !String(body.name || '').trim()) return errorResponse(request, env, '分类名称不能为空');
      const data = await loadData(env);
      const rawId = slugifyId(body.slug || body.id || body.name, 'cat');
      let uniqueId = rawId;
      let counter = 2;
      while (data.categories.some((c) => c.id === uniqueId)) {
        uniqueId = `${rawId}-${counter++}`;
      }
      const newCategory = {
        id: uniqueId,
        name: String(body.name).trim(),
        slug: String(body.slug || uniqueId).trim(),
        icon: String(body.icon || '📁').trim(),
        description: String(body.description || '').trim(),
        sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : data.categories.length + 1,
        visible: body.visible !== false
      };
      data.categories.push(newCategory);
      const saved = await saveData(env, data);
      return jsonResponse(request, env, { ok: true, category: newCategory, data: saved }, 201);
    }

    if (pathname.startsWith('/api/admin/categories/')) {
      const id = decodeURIComponent(pathname.slice('/api/admin/categories/'.length));
      const data = await loadData(env);
      const index = data.categories.findIndex((c) => c.id === id);
      if (index === -1) return errorResponse(request, env, '分类不存在', 404);

      if (request.method === 'PUT') {
        const body = await readJsonBody(request);
        if (!body || !String(body.name || '').trim()) return errorResponse(request, env, '分类名称不能为空');
        const current = data.categories[index];
        data.categories[index] = {
          ...current,
          name: String(body.name).trim(),
          slug: String(body.slug || current.slug).trim(),
          icon: String(body.icon || current.icon || '📁').trim(),
          description: String(body.description ?? current.description).trim(),
          sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : current.sortOrder,
          visible: body.visible !== undefined ? Boolean(body.visible) : current.visible
        };
        const saved = await saveData(env, data);
        return jsonResponse(request, env, { ok: true, category: data.categories[index], data: saved });
      }

      if (request.method === 'DELETE') {
        if (id === 'other') {
          return errorResponse(request, env, '系统兜底分类「其他」不可删除，可修改名称或隐藏。', 400);
        }
        data.categories.splice(index, 1);
        for (const site of data.sites) {
          if (site.categoryId === id) {
            site.categoryId = 'other';
          }
        }
        const saved = await saveData(env, data);
        return jsonResponse(request, env, { ok: true, data: saved });
      }
    }

    if (pathname === '/api/admin/sites' && request.method === 'POST') {
      const body = await readJsonBody(request);
      if (!body || !String(body.name || '').trim()) return errorResponse(request, env, '站点名称不能为空');
      if (!isSafeHttpUrl(body.url)) return errorResponse(request, env, '站点链接必须以 http:// 或 https:// 开头');
      const data = await loadData(env);
      const baseId = slugifyId(body.id || body.name, 'site');
      let uniqueId = baseId;
      let counter = 2;
      while (data.sites.some((s) => s.id === uniqueId)) {
        uniqueId = `${baseId}-${counter++}`;
      }
      const newSite = {
        ...body,
        id: uniqueId,
        domain: extractDomain(body.url, body.domain),
        createdAt: todayDateString()
      };
      data.sites.push(newSite);
      const saved = await saveData(env, data);
      return jsonResponse(request, env, { ok: true, site: saved.sites.find((s) => s.id === uniqueId), data: saved }, 201);
    }

    if (pathname.startsWith('/api/admin/sites/')) {
      const id = decodeURIComponent(pathname.slice('/api/admin/sites/'.length));
      const data = await loadData(env);
      const index = data.sites.findIndex((s) => s.id === id);
      if (index === -1) return errorResponse(request, env, '站点不存在', 404);

      if (request.method === 'PUT') {
        const body = await readJsonBody(request);
        if (!body || !String(body.name || '').trim()) return errorResponse(request, env, '站点名称不能为空');
        if (!isSafeHttpUrl(body.url)) return errorResponse(request, env, '站点链接必须以 http:// 或 https:// 开头');
        data.sites[index] = {
          ...data.sites[index],
          ...body,
          domain: extractDomain(body.url, body.domain),
          id
        };
        const saved = await saveData(env, data);
        return jsonResponse(request, env, { ok: true, site: saved.sites.find((s) => s.id === id), data: saved });
      }

      if (request.method === 'DELETE') {
        data.sites.splice(index, 1);
        const saved = await saveData(env, data);
        return jsonResponse(request, env, { ok: true, data: saved });
      }
    }

    if (pathname === '/api/admin/import' && request.method === 'POST') {
      const body = await readJsonBody(request);
      if (!body || typeof body !== 'object') return errorResponse(request, env, '导入内容必须是合法 JSON 对象');
      if (!Array.isArray(body.categories) || !Array.isArray(body.sites) || !body.settings || typeof body.settings !== 'object') {
        return errorResponse(request, env, 'JSON 必须包含 categories 数组、sites 数组和 settings 对象');
      }
      for (const s of body.sites) {
        if (!s?.name || !isSafeHttpUrl(s?.url)) {
          return errorResponse(request, env, `站点「${s?.name || '未知'}」缺少合法的 http/https 链接`);
        }
      }
      const saved = await saveData(env, body);
      return jsonResponse(request, env, { ok: true, data: saved });
    }

    if (pathname === '/api/admin/reset' && request.method === 'POST') {
      const saved = await saveData(env, structuredClone(seedData));
      return jsonResponse(request, env, { ok: true, data: saved });
    }
  } catch (err) {
    if (err && err.message === 'KV_NOT_BOUND') {
      return errorResponse(request, env, '尚未绑定 NAV_KV 命名空间，无法保存更改，请检查 Cloudflare Pages Bindings 配置。', 503);
    }
    return errorResponse(request, env, `服务器处理失败：${err?.message || '未知错误'}`, 500);
  }

  return errorResponse(request, env, '接口不存在或请求方法不支持', 404);
}

export async function handleApiAndGoRequest(request, env, ctx) {
  const url = new URL(request.url);
  const { pathname } = url;

  if (request.method === 'OPTIONS' && (pathname.startsWith('/api/') || pathname.startsWith('/go/'))) {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request, env)
    });
  }

  if (pathname === '/api/public' && request.method === 'GET') {
    return handlePublicData(request, env);
  }

  if (pathname === '/api/public/donations' && request.method === 'POST') {
    return handlePublicDonationSubmit(request, env);
  }

  if (pathname.startsWith('/go/') && request.method === 'GET') {
    const id = decodeURIComponent(pathname.slice('/go/'.length));
    return handleRedirect(request, env, ctx, id);
  }

  if (pathname.startsWith('/api/auth/') || pathname.startsWith('/api/admin/')) {
    return handleAdminRoutes(request, env, pathname);
  }

  return null;
}

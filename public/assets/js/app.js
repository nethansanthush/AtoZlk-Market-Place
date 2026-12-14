(function () {
  const { request, escapeHtml } = window.AtoZApi;
  const { t, localizedField, translateError, apply, setLang, onChange } = window.AtoZI18n;

  const state = {
    categories: [],
    provinces: [],
    siteImages: [],
    advertisements: [],
    featuredBusinesses: [],
    directoryBusinesses: [],
    adminContact: null,
    filters: {
      q: '',
      categoryId: '',
      subcategoryId: '',
      provinceId: '',
      districtId: '',
      dsDivisionId: '',
      townId: '',
      sort: 'featured'
    },
    ownerData: null
  };

  function openModal(id) {
    document.getElementById(id)?.classList.add('open');
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.remove('open');
  }

  function showAlert(elId, type, message) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.innerHTML = message ? `<div class="alert alert-${type}">${escapeHtml(message)}</div>` : '';
  }

  async function loadDependentSelect(url, selectEl, placeholderKey, labelFn) {
    selectEl.innerHTML = `<option value="">${escapeHtml(t(placeholderKey))}</option>`;
    selectEl.disabled = true;
    const rows = await request(url);
    for (const row of rows) {
      const opt = document.createElement('option');
      opt.value = row.id;
      opt.textContent = labelFn ? labelFn(row) : row.name_en;
      selectEl.appendChild(opt);
    }
    selectEl.disabled = rows.length === 0;
    return rows;
  }

  function populateCategoryDropdowns() {
    const filterCat = document.getElementById('filterCategory');
    const regCat = document.getElementById('regCategory');
    const currentFilterCat = state.filters.categoryId;
    const currentRegCat = regCat.value;

    filterCat.innerHTML = `<option value="">${escapeHtml(t('filter_all_categories'))}</option>`;
    regCat.innerHTML = `<option value="">${escapeHtml(t('filter_all_categories'))}</option>`;

    for (const cat of state.categories) {
      const label = localizedField(cat, 'name');
      const opt1 = new Option(label, cat.id);
      const opt2 = new Option(label, cat.id);
      filterCat.appendChild(opt1);
      regCat.appendChild(opt2);
    }

    filterCat.value = currentFilterCat || '';
    regCat.value = currentRegCat || '';
    syncSubcategoryDropdown('filterCategory', 'filterSubcategory', state.filters.subcategoryId);
    syncSubcategoryDropdown('regCategory', 'regSubcategory', regSubcategoryValue());
  }

  function regSubcategoryValue() {
    return document.getElementById('regSubcategory')?.value || '';
  }

  function syncSubcategoryDropdown(catSelectId, subSelectId, preserveVal = '') {
    const catId = Number(document.getElementById(catSelectId).value);
    const subSelect = document.getElementById(subSelectId);
    subSelect.innerHTML = `<option value="">${escapeHtml(t('filter_all_subcategories'))}</option>`;
    const cat = state.categories.find((c) => c.id === catId);
    if (!cat || !cat.subcategories?.length) {
      subSelect.disabled = true;
      return;
    }
    for (const sub of cat.subcategories) {
      const opt = new Option(localizedField(sub, 'name'), sub.id);
      subSelect.appendChild(opt);
    }
    subSelect.disabled = false;
    if (preserveVal) subSelect.value = String(preserveVal);
  }

  function populateProvinceDropdowns() {
    const fProv = document.getElementById('filterProvince');
    const rProv = document.getElementById('regProvince');
    const curF = state.filters.provinceId;
    const curR = rProv.value;

    fProv.innerHTML = `<option value="">${escapeHtml(t('filter_all_provinces'))}</option>`;
    rProv.innerHTML = `<option value="">${escapeHtml(t('filter_all_provinces'))}</option>`;

    for (const prov of state.provinces) {
      const label = localizedField(prov, 'name');
      fProv.appendChild(new Option(label, prov.id));
      rProv.appendChild(new Option(label, prov.id));
    }
    fProv.value = curF || '';
    rProv.value = curR || '';
  }

  function renderHero() {
    const heroContainer = document.getElementById('heroContainer');
    const heroes = state.siteImages.filter((i) => i.section === 'hero');
    const mainHero = heroes[0] || {
      title_en: 'Discover Trusted Sri Lankan Businesses',
      caption_en: 'Connect directly via Phone, WhatsApp, Website, and Google Maps.',
      image_url: '/assets/defaults/site/hero-main.svg'
    };
    const sideHero = heroes[1] || {
      title_en: 'Promote Your Business Across Sri Lanka',
      caption_en: 'Register your shop and reach customers islandwide.',
      image_url: '/assets/defaults/site/hero-secondary.svg'
    };

    heroContainer.innerHTML = `
      <div class="hero-card">
        <img src="${escapeHtml(mainHero.image_url)}" alt="${escapeHtml(localizedField(mainHero, 'title'))}">
        <div class="hero-overlay">
          <span class="hero-badge">${escapeHtml(t('hero_badge'))}</span>
          <h1>${escapeHtml(localizedField(mainHero, 'title'))}</h1>
          <p>${escapeHtml(localizedField(mainHero, 'caption'))}</p>
          <div class="hero-cta-row">
            <a href="#directory" class="btn btn-primary">${escapeHtml(t('hero_cta_explore'))}</a>
            <button type="button" class="btn btn-accent" id="heroRegBtn">${escapeHtml(t('hero_cta_register'))}</button>
          </div>
        </div>
      </div>
      <div class="hero-card">
        <img src="${escapeHtml(sideHero.image_url)}" alt="${escapeHtml(localizedField(sideHero, 'title'))}">
        <div class="hero-overlay">
          <h2>${escapeHtml(localizedField(sideHero, 'title'))}</h2>
          <p>${escapeHtml(localizedField(sideHero, 'caption'))}</p>
          <div class="hero-cta-row">
            <a href="#ads" class="btn btn-outline" style="background:rgba(255,255,255,0.92);">${escapeHtml(t('nav_ads'))}</a>
          </div>
        </div>
      </div>
    `;

    document.getElementById('heroRegBtn')?.addEventListener('click', () => openModal('registerModal'));
  }

  function renderCategories() {
    const grid = document.getElementById('categoriesGrid');
    grid.innerHTML = state.categories
      .map((cat) => {
        const activeCat = String(state.filters.categoryId) === String(cat.id);
        const catName = localizedField(cat, 'name');
        const subPills = (cat.subcategories || [])
          .map((sub) => {
            const activeSub = String(state.filters.subcategoryId) === String(sub.id);
            return `<button type="button" class="subcat-pill ${activeSub ? 'active' : ''}" data-cat="${cat.id}" data-sub="${sub.id}">${escapeHtml(localizedField(sub, 'name'))}</button>`;
          })
          .join('');
        return `
          <div class="category-card ${activeCat ? 'active' : ''}">
            <img class="category-thumb" src="${escapeHtml(cat.image_url || '/assets/defaults/categories/shops-stores.svg')}" alt="${escapeHtml(catName)}" data-select-cat="${cat.id}">
            <div class="category-body">
              <div class="category-title-row" data-select-cat="${cat.id}">
                <span class="category-title">${escapeHtml(catName)}</span>
                <span class="count-pill">${cat.business_count || 0}</span>
              </div>
              <div class="subcat-pills">${subPills}</div>
            </div>
          </div>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-select-cat]').forEach((el) => {
      el.addEventListener('click', () => {
        const catId = el.getAttribute('data-select-cat');
        selectCategoryFilter(catId, '');
      });
    });

    grid.querySelectorAll('.subcat-pill').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectCategoryFilter(btn.getAttribute('data-cat'), btn.getAttribute('data-sub'));
      });
    });
  }

  function selectCategoryFilter(catId, subId) {
    state.filters.categoryId = catId;
    state.filters.subcategoryId = subId;
    document.getElementById('filterCategory').value = catId;
    syncSubcategoryDropdown('filterCategory', 'filterSubcategory', subId);
    renderCategories();
    loadDirectoryBusinesses();
    document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth' });
  }

  function renderBusinessCards(businesses, containerId) {
    const container = document.getElementById(containerId);
    if (!businesses || businesses.length === 0) {
      container.innerHTML = `<div class="alert alert-info" style="grid-column:1/-1;">${escapeHtml(t('no_businesses_found'))}</div>`;
      return;
    }

    container.innerHTML = businesses
      .map((biz) => {
        const catLabel = localizedField(biz, 'category');
        const subLabel = localizedField(biz, 'subcategory');
        const districtLabel = localizedField(biz, 'district');
        const cover = biz.featured_image_url || biz.photo1_url || biz.photo2_url || '/assets/defaults/site/promo-1.svg';
        const logo = biz.logo_url || '/assets/defaults/categories/shops-stores.svg';
        const ratingBadge = biz.review_count > 0 ? `★ ${biz.avg_rating} (${biz.review_count})` : '★ New';

        return `
          <article class="biz-card">
            <div class="biz-cover">
              <img class="cover-img" src="${escapeHtml(cover)}" alt="${escapeHtml(biz.business_name)}">
              <img class="biz-logo" src="${escapeHtml(logo)}" alt="${escapeHtml(biz.business_name)}">
              ${biz.is_featured ? `<span class="featured-badge">★ ${escapeHtml(t('nav_featured'))}</span>` : ''}
            </div>
            <div class="biz-body">
              <div class="biz-meta">
                <span>${escapeHtml(catLabel)}${subLabel ? ` • ${escapeHtml(subLabel)}` : ''}</span>
                <span>${escapeHtml(ratingBadge)}</span>
              </div>
              <h3 class="biz-title">${escapeHtml(biz.business_name)}</h3>
              <p class="biz-desc">${escapeHtml(biz.description)}</p>
              <div class="biz-location">📍 ${escapeHtml(biz.town_en)}, ${escapeHtml(biz.ds_division_en)}, ${escapeHtml(districtLabel)}</div>
              <div class="biz-actions">
                <a href="tel:${escapeHtml(biz.phone)}" class="btn btn-outline btn-sm">📞 ${escapeHtml(t('btn_call'))}</a>
                <a href="${escapeHtml(biz.whatsapp_url)}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">💬 ${escapeHtml(t('btn_whatsapp'))}</a>
                ${biz.website_url ? `<a href="${escapeHtml(biz.website_url)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">🌐 ${escapeHtml(t('btn_website'))}</a>` : ''}
                <a href="${escapeHtml(biz.google_maps_url)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">🗺️ ${escapeHtml(t('btn_maps'))}</a>
                <button type="button" class="btn btn-primary btn-sm" data-view-biz="${biz.id}">${escapeHtml(t('btn_view_details'))}</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('[data-view-biz]').forEach((btn) => {
      btn.addEventListener('click', () => openBusinessDetails(btn.getAttribute('data-view-biz')));
    });
  }

  function renderPromosAndAds() {
    const promos = state.siteImages.filter((i) => i.section === 'promo');
    const promoGrid = document.getElementById('promoGrid');
    promoGrid.innerHTML = promos
      .map(
        (p) => `
      <div class="promo-card">
        <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(localizedField(p, 'title'))}">
        <div class="promo-card-body">
          <h3 style="margin:0 0 4px;font-size:16px;">${escapeHtml(localizedField(p, 'title'))}</h3>
          <p style="margin:0;color:var(--muted);font-size:13.5px;">${escapeHtml(localizedField(p, 'caption'))}</p>
        </div>
      </div>
    `
      )
      .join('');

    const adsGrid = document.getElementById('adsGrid');
    if (!state.advertisements.length) {
      adsGrid.innerHTML = '';
    } else {
      adsGrid.innerHTML = state.advertisements
        .map(
          (ad) => `
        <div class="ad-card">
          ${ad.image_url ? `<img src="${escapeHtml(ad.image_url)}" alt="${escapeHtml(ad.title)}">` : ''}
          <div class="ad-card-body">
            <h3 style="margin:0 0 4px;font-size:16px;">${escapeHtml(ad.title)}</h3>
            ${ad.advertiser_name ? `<div style="font-size:12px;color:var(--primary);font-weight:700;margin-bottom:6px;">${escapeHtml(ad.advertiser_name)}</div>` : ''}
            ${ad.description ? `<p style="margin:0 0 10px;color:var(--muted);font-size:13.5px;">${escapeHtml(ad.description)}</p>` : ''}
            ${ad.target_url ? `<a href="${escapeHtml(ad.target_url)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">${escapeHtml(t('btn_website'))}</a>` : ''}
          </div>
        </div>
      `
        )
        .join('');
    }

    if (state.adminContact) {
      const adBtn = document.getElementById('contactAdminAdBtn');
      adBtn.href = state.adminContact.adWhatsAppUrl;
      document.getElementById('footerAdminName').textContent = state.adminContact.name;
      const waLink = document.getElementById('footerAdminWa');
      waLink.textContent = state.adminContact.whatsapp;
      waLink.href = state.adminContact.adWhatsAppUrl;
      const emailLink = document.getElementById('footerAdminEmail');
      emailLink.textContent = state.adminContact.email;
      emailLink.href = `mailto:${state.adminContact.email}`;
    }
  }

  function renderAbout() {
    const aboutItems = state.siteImages.filter((i) => i.section === 'about');
    const gallery = document.getElementById('aboutGallery');
    gallery.innerHTML = aboutItems
      .map(
        (item) => `
      <div class="about-img-card">
        <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(localizedField(item, 'title'))}">
        <div class="caption">
          <strong>${escapeHtml(localizedField(item, 'title'))}</strong>
          <div style="color:var(--muted);margin-top:4px;">${escapeHtml(localizedField(item, 'caption'))}</div>
        </div>
      </div>
    `
      )
      .join('');
  }

  async function loadDirectoryBusinesses() {
    const params = new URLSearchParams();
    Object.entries(state.filters).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    const rows = await request(`/api/public/businesses?${params.toString()}`);
    state.directoryBusinesses = rows;
    renderBusinessCards(rows, 'directoryGrid');
  }

  async function openBusinessDetails(id) {
    openModal('businessDetailModal');
    const body = document.getElementById('detailModalBody');
    body.innerHTML = `<p>${escapeHtml(t('loading'))}</p>`;

    try {
      const biz = await request(`/api/public/businesses/${id}`);
      document.getElementById('detailBizName').textContent = biz.business_name;
      document.getElementById('detailBizMeta').textContent = `${localizedField(biz, 'category')}${biz.subcategory_en ? ` • ${localizedField(biz, 'subcategory')}` : ''} • ★ ${biz.avg_rating} (${biz.review_count})`;

      const reviewsHtml = biz.reviews?.length
        ? biz.reviews
            .map(
              (r) => `
          <div class="review-card">
            <div style="display:flex;justify-content:space-between;font-size:13px;">
              <strong>${escapeHtml(r.reviewer_name)}</strong>
              <span style="color:#d97706;">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
            </div>
            ${r.comment ? `<p style="margin:6px 0 0;font-size:13.5px;color:var(--muted);">${escapeHtml(r.comment)}</p>` : ''}
          </div>
        `
            )
            .join('')
        : `<p style="color:var(--muted);font-size:13.5px;">${escapeHtml(t('label_no_reviews'))}</p>`;

      body.innerHTML = `
        <div class="gallery-row">
          <img src="${escapeHtml(biz.logo_url || '/assets/defaults/categories/shops-stores.svg')}" alt="Logo">
          <img src="${escapeHtml(biz.photo1_url || '/assets/defaults/site/promo-1.svg')}" alt="Shop Photo 1">
          <img src="${escapeHtml(biz.photo2_url || '/assets/defaults/site/promo-2.svg')}" alt="Shop Photo 2">
        </div>

        <p style="font-size:15px;margin-top:0;">${escapeHtml(biz.description)}</p>

        <div class="form-grid-2" style="background:#f8fafc;padding:14px;border-radius:12px;border:1px solid var(--border);font-size:13.5px;margin-bottom:14px;">
          <div><strong>${escapeHtml(t('label_owner'))}:</strong> ${escapeHtml(biz.owner_name)}</div>
          <div><strong>${escapeHtml(t('label_views'))}:</strong> ${biz.views_count}</div>
          <div class="full"><strong>${escapeHtml(t('label_location'))}:</strong> ${escapeHtml(biz.town_en)}, ${escapeHtml(biz.ds_division_en)}, ${escapeHtml(localizedField(biz, 'district'))}, ${escapeHtml(localizedField(biz, 'province'))}</div>
          <div class="full"><strong>${escapeHtml(t('label_address'))}:</strong> ${escapeHtml(biz.full_address)}</div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px;">
          <a href="tel:${escapeHtml(biz.phone)}" class="btn btn-primary btn-sm">📞 ${escapeHtml(t('btn_call'))}: ${escapeHtml(biz.phone)}</a>
          <a href="${escapeHtml(biz.whatsapp_url)}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">💬 ${escapeHtml(t('btn_whatsapp'))}</a>
          ${biz.website_url ? `<a href="${escapeHtml(biz.website_url)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">🌐 ${escapeHtml(t('btn_website'))}</a>` : ''}
          <a href="${escapeHtml(biz.google_maps_url)}" target="_blank" rel="noopener" class="btn btn-accent btn-sm">🧭 ${escapeHtml(t('btn_directions'))}</a>
          <button type="button" id="openReportFromDetailBtn" class="btn btn-danger-outline btn-sm">🚩 ${escapeHtml(t('btn_report_business'))}</button>
        </div>

        <hr style="border:none;border-top:1px solid var(--border);margin:16px 0;">
        <h3 style="margin:0 0 10px;">${escapeHtml(t('label_reviews'))}</h3>
        <div id="detailReviewsList">${reviewsHtml}</div>

        <form id="reviewForm" style="margin-top:16px;background:#f8fafc;padding:14px;border-radius:12px;border:1px solid var(--border);">
          <div id="reviewAlert"></div>
          <div class="form-grid-2">
            <div class="form-group">
              <label>${escapeHtml(t('label_your_name'))}</label>
              <input type="text" id="revName" class="form-control" required>
            </div>
            <div class="form-group">
              <label>${escapeHtml(t('label_rating'))}</label>
              <select id="revRating" class="form-select">
                <option value="5">★★★★★ (5)</option>
                <option value="4">★★★★☆ (4)</option>
                <option value="3">★★★☆☆ (3)</option>
                <option value="2">★★☆☆☆ (2)</option>
                <option value="1">★☆☆☆☆ (1)</option>
              </select>
            </div>
            <div class="form-group full">
              <label>${escapeHtml(t('label_comment'))}</label>
              <textarea id="revComment" rows="2" class="form-textarea"></textarea>
            </div>
          </div>
          <div style="margin-top:10px;display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary btn-sm">${escapeHtml(t('btn_write_review'))}</button>
          </div>
        </form>
      `;

      document.getElementById('openReportFromDetailBtn').addEventListener('click', () => {
        document.getElementById('reportBusinessId').value = biz.id;
        showAlert('reportAlert', '', '');
        openModal('reportModal');
      });

      document.getElementById('reviewForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await request(`/api/public/businesses/${biz.id}/reviews`, {
            method: 'POST',
            body: JSON.stringify({
              reviewer_name: document.getElementById('revName').value,
              rating: Number(document.getElementById('revRating').value),
              comment: document.getElementById('revComment').value
            })
          });
          await openBusinessDetails(biz.id);
          await loadDirectoryBusinesses();
        } catch (err) {
          showAlert('reviewAlert', 'error', translateError(err));
        }
      });
    } catch (err) {
      body.innerHTML = `<div class="alert alert-error">${escapeHtml(translateError(err))}</div>`;
    }
  }

  // ---------- Business Owner Portal ----------
  async function loadOwnerPortal() {
    const container = document.getElementById('ownerPortalContent');
    container.innerHTML = `<p>${escapeHtml(t('loading'))}</p>`;

    try {
      const data = await request('/api/owner/me');
      state.ownerData = data;
      renderOwnerPortalLoggedIn(data);
    } catch {
      renderOwnerPortalLogin();
    }
  }

  function renderOwnerPortalLogin() {
    const container = document.getElementById('ownerPortalContent');
    container.innerHTML = `
      <div id="ownerAlert"></div>
      <form id="ownerLoginForm">
        <div class="form-grid-2">
          <div class="form-group">
            <label>${escapeHtml(t('owner_email'))}</label>
            <input type="email" id="ownerLoginEmail" class="form-control" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('owner_password'))}</label>
            <input type="password" id="ownerLoginPass" class="form-control" required>
          </div>
        </div>
        <div style="margin-top:12px;">
          <button type="submit" class="btn btn-primary">${escapeHtml(t('owner_login_btn'))}</button>
        </div>
      </form>
    `;

    document.getElementById('ownerLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await request('/api/owner/login', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('ownerLoginEmail').value,
            password: document.getElementById('ownerLoginPass').value
          })
        });
        await loadOwnerPortal();
      } catch (err) {
        showAlert('ownerAlert', 'error', translateError(err));
      }
    });
  }

  function renderOwnerPortalLoggedIn(data) {
    const container = document.getElementById('ownerPortalContent');
    const bizCards = data.businesses
      .map((b) => {
        const statusText = t(`status_${b.status}`);
        const canUpdate = b.status === 'approved';
        return `
        <div style="border:1px solid var(--border);border-radius:14px;padding:16px;margin-bottom:14px;background:#f8fafc;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong>${escapeHtml(b.business_name)}</strong>
            <span class="count-pill">${escapeHtml(statusText)}</span>
          </div>
          <div class="gallery-row" style="margin-top:10px;">
            <div>
              <div style="font-size:12px;font-weight:700;margin-bottom:4px;">${escapeHtml(t('slot_logo'))}</div>
              <img src="${escapeHtml(b.logo_url)}" alt="Logo">
            </div>
            <div>
              <div style="font-size:12px;font-weight:700;margin-bottom:4px;">${escapeHtml(t('slot_photo1'))}</div>
              <img src="${escapeHtml(b.photo1_url)}" alt="Photo 1">
            </div>
            <div>
              <div style="font-size:12px;font-weight:700;margin-bottom:4px;">${escapeHtml(t('slot_photo2'))}</div>
              <img src="${escapeHtml(b.photo2_url)}" alt="Photo 2">
            </div>
          </div>
          ${
            canUpdate
              ? `
            <form class="owner-img-form" data-biz-id="${b.id}" enctype="multipart/form-data">
              <div class="form-grid-2">
                <div class="form-group">
                  <label>${escapeHtml(t('owner_upload_slot'))}</label>
                  <select name="slot" class="form-select" required>
                    <option value="logo">${escapeHtml(t('slot_logo'))}</option>
                    <option value="photo1">${escapeHtml(t('slot_photo1'))}</option>
                    <option value="photo2">${escapeHtml(t('slot_photo2'))}</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>${escapeHtml(t('owner_select_image'))}</label>
                  <input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/gif" class="form-control" required>
                </div>
              </div>
              <button type="submit" class="btn btn-primary btn-sm" style="margin-top:10px;">${escapeHtml(t('owner_submit_image'))}</button>
            </form>
          `
              : `<div class="alert alert-info">${escapeHtml(t('owner_not_approved_notice'))}</div>`
          }
        </div>
      `;
      })
      .join('');

    const reqRows = (data.imageRequests || [])
      .map(
        (r) => `
      <div class="review-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong>${escapeHtml(r.business_name)}</strong> — ${escapeHtml(t(`slot_${r.slot}`))}
          <div style="font-size:12px;color:var(--muted);">${escapeHtml(r.created_at)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <img src="${escapeHtml(r.new_image_url)}" alt="Requested" style="width:48px;height:48px;object-fit:cover;border-radius:8px;">
          <span class="count-pill">${escapeHtml(t(`status_${r.status}`))}</span>
        </div>
      </div>
    `
      )
      .join('');

    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <strong>${escapeHtml(data.ownerEmail)}</strong>
        <button type="button" id="ownerLogoutBtn" class="btn btn-outline btn-sm">${escapeHtml(t('owner_logout_btn'))}</button>
      </div>
      <div id="ownerPortalAlert"></div>
      ${bizCards}
      <h3 style="margin:16px 0 8px;">${escapeHtml(t('owner_requests_history'))}</h3>
      ${reqRows || '<p style="color:var(--muted);font-size:13.5px;">-</p>'}
    `;

    document.getElementById('ownerLogoutBtn').addEventListener('click', async () => {
      await request('/api/owner/logout', { method: 'POST' });
      state.ownerData = null;
      renderOwnerPortalLogin();
    });

    container.querySelectorAll('.owner-img-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const bizId = form.getAttribute('data-biz-id');
        const fd = new FormData(form);
        try {
          await request(`/api/owner/businesses/${bizId}/image-request`, {
            method: 'POST',
            body: fd
          });
          await loadOwnerPortal();
          showAlert('ownerPortalAlert', 'success', t('owner_image_pending'));
        } catch (err) {
          showAlert('ownerPortalAlert', 'error', translateError(err));
        }
      });
    });
  }

  // ---------- Wire Events & Bootstrap ----------
  function setupEvents() {
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close-modal')));
    });

    document.getElementById('openRegisterBtn').addEventListener('click', () => {
      showAlert('regAlert', '', '');
      openModal('registerModal');
    });

    document.getElementById('openOwnerPortalBtn').addEventListener('click', () => {
      openModal('ownerPortalModal');
      loadOwnerPortal();
    });

    // Dependent filters for Search
    document.getElementById('filterCategory').addEventListener('change', (e) => {
      state.filters.categoryId = e.target.value;
      state.filters.subcategoryId = '';
      syncSubcategoryDropdown('filterCategory', 'filterSubcategory');
    });

    document.getElementById('filterProvince').addEventListener('change', async (e) => {
      const provId = e.target.value;
      state.filters.provinceId = provId;
      state.filters.districtId = '';
      state.filters.dsDivisionId = '';
      state.filters.townId = '';

      const fDist = document.getElementById('filterDistrict');
      const fDs = document.getElementById('filterDsDivision');
      const fTown = document.getElementById('filterTown');
      fDs.innerHTML = `<option value="">${escapeHtml(t('filter_all_ds'))}</option>`;
      fDs.disabled = true;
      fTown.innerHTML = `<option value="">${escapeHtml(t('filter_all_towns'))}</option>`;
      fTown.disabled = true;

      if (!provId) {
        fDist.innerHTML = `<option value="">${escapeHtml(t('filter_all_districts'))}</option>`;
        fDist.disabled = true;
        return;
      }
      await loadDependentSelect(
        `/api/public/locations/districts?provinceId=${provId}`,
        fDist,
        'filter_all_districts',
        (d) => localizedField(d, 'name')
      );
    });

    document.getElementById('filterDistrict').addEventListener('change', async (e) => {
      const distId = e.target.value;
      state.filters.districtId = distId;
      state.filters.dsDivisionId = '';
      state.filters.townId = '';
      const fDs = document.getElementById('filterDsDivision');
      const fTown = document.getElementById('filterTown');
      fTown.innerHTML = `<option value="">${escapeHtml(t('filter_all_towns'))}</option>`;
      fTown.disabled = true;

      if (!distId) {
        fDs.innerHTML = `<option value="">${escapeHtml(t('filter_all_ds'))}</option>`;
        fDs.disabled = true;
        return;
      }
      await loadDependentSelect(`/api/public/locations/ds-divisions?districtId=${distId}`, fDs, 'filter_all_ds');
    });

    document.getElementById('filterDsDivision').addEventListener('change', async (e) => {
      const dsId = e.target.value;
      state.filters.dsDivisionId = dsId;
      state.filters.townId = '';
      const fTown = document.getElementById('filterTown');
      if (!dsId) {
        fTown.innerHTML = `<option value="">${escapeHtml(t('filter_all_towns'))}</option>`;
        fTown.disabled = true;
        return;
      }
      await loadDependentSelect(`/api/public/locations/towns?dsDivisionId=${dsId}`, fTown, 'filter_all_towns');
    });

    document.getElementById('searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.filters.q = document.getElementById('filterKeyword').value.trim();
      state.filters.categoryId = document.getElementById('filterCategory').value;
      state.filters.subcategoryId = document.getElementById('filterSubcategory').value;
      state.filters.provinceId = document.getElementById('filterProvince').value;
      state.filters.districtId = document.getElementById('filterDistrict').value;
      state.filters.dsDivisionId = document.getElementById('filterDsDivision').value;
      state.filters.townId = document.getElementById('filterTown').value;
      state.filters.sort = document.getElementById('filterSort').value;
      renderCategories();
      loadDirectoryBusinesses();
      document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth' });
    });

    const resetAllFilters = () => {
      state.filters = {
        q: '',
        categoryId: '',
        subcategoryId: '',
        provinceId: '',
        districtId: '',
        dsDivisionId: '',
        townId: '',
        sort: 'featured'
      };
      document.getElementById('filterKeyword').value = '';
      document.getElementById('filterCategory').value = '';
      syncSubcategoryDropdown('filterCategory', 'filterSubcategory');
      document.getElementById('filterProvince').value = '';
      document.getElementById('filterDistrict').innerHTML = `<option value="">${escapeHtml(t('filter_all_districts'))}</option>`;
      document.getElementById('filterDistrict').disabled = true;
      document.getElementById('filterDsDivision').innerHTML = `<option value="">${escapeHtml(t('filter_all_ds'))}</option>`;
      document.getElementById('filterDsDivision').disabled = true;
      document.getElementById('filterTown').innerHTML = `<option value="">${escapeHtml(t('filter_all_towns'))}</option>`;
      document.getElementById('filterTown').disabled = true;
      document.getElementById('filterSort').value = 'featured';
      renderCategories();
      loadDirectoryBusinesses();
    };

    document.getElementById('resetFiltersBtn').addEventListener('click', resetAllFilters);
    document.getElementById('clearFiltersQuickBtn').addEventListener('click', resetAllFilters);

    // Registration dependent selects & previews
    document.getElementById('regCategory').addEventListener('change', () => {
      syncSubcategoryDropdown('regCategory', 'regSubcategory');
    });

    document.getElementById('regProvince').addEventListener('change', async (e) => {
      const provId = e.target.value;
      const rDist = document.getElementById('regDistrict');
      const rDs = document.getElementById('regDsDivision');
      const rTown = document.getElementById('regTown');
      rDs.innerHTML = `<option value="">${escapeHtml(t('filter_all_ds'))}</option>`;
      rDs.disabled = true;
      rTown.innerHTML = `<option value="">${escapeHtml(t('filter_all_towns'))}</option>`;
      rTown.disabled = true;
      if (!provId) {
        rDist.innerHTML = `<option value="">${escapeHtml(t('filter_all_districts'))}</option>`;
        rDist.disabled = true;
        return;
      }
      await loadDependentSelect(
        `/api/public/locations/districts?provinceId=${provId}`,
        rDist,
        'filter_all_districts',
        (d) => localizedField(d, 'name')
      );
    });

    document.getElementById('regDistrict').addEventListener('change', async (e) => {
      const distId = e.target.value;
      const rDs = document.getElementById('regDsDivision');
      const rTown = document.getElementById('regTown');
      rTown.innerHTML = `<option value="">${escapeHtml(t('filter_all_towns'))}</option>`;
      rTown.disabled = true;
      if (!distId) {
        rDs.innerHTML = `<option value="">${escapeHtml(t('filter_all_ds'))}</option>`;
        rDs.disabled = true;
        return;
      }
      await loadDependentSelect(`/api/public/locations/ds-divisions?districtId=${distId}`, rDs, 'filter_all_ds');
    });

    document.getElementById('regDsDivision').addEventListener('change', async (e) => {
      const dsId = e.target.value;
      const rTown = document.getElementById('regTown');
      if (!dsId) {
        rTown.innerHTML = `<option value="">${escapeHtml(t('filter_all_towns'))}</option>`;
        rTown.disabled = true;
        return;
      }
      await loadDependentSelect(`/api/public/locations/towns?dsDivisionId=${dsId}`, rTown, 'filter_all_towns');
    });

    document.querySelectorAll('.reg-file-input').forEach((input) => {
      input.addEventListener('change', () => {
        const previewEl = document.getElementById(input.getAttribute('data-preview'));
        const file = input.files?.[0];
        if (file && previewEl) {
          previewEl.src = URL.createObjectURL(file);
          previewEl.style.display = 'block';
        } else if (previewEl) {
          previewEl.style.display = 'none';
        }
      });
    });

    document.getElementById('registerBusinessForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const fd = new FormData(form);
      try {
        await request('/api/public/businesses/register', { method: 'POST', body: fd });
        form.reset();
        ['prevLogo', 'prevPhoto1', 'prevPhoto2'].forEach((id) => {
          document.getElementById(id).style.display = 'none';
        });
        showAlert('regAlert', 'success', t('reg_success'));
      } catch (err) {
        showAlert('regAlert', 'error', translateError(err));
      }
    });

    document.getElementById('reportBusinessForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const bizId = document.getElementById('reportBusinessId').value;
      try {
        await request(`/api/public/businesses/${bizId}/report`, {
          method: 'POST',
          body: JSON.stringify({
            reporter_name: document.getElementById('reportName').value,
            reporter_contact: document.getElementById('reportContact').value,
            reason: document.getElementById('reportReason').value,
            details: document.getElementById('reportDetails').value
          })
        });
        document.getElementById('reportBusinessForm').reset();
        showAlert('reportAlert', 'success', t('report_success'));
      } catch (err) {
        showAlert('reportAlert', 'error', translateError(err));
      }
    });
  }

  async function init() {
    apply();
    setupEvents();

    const boot = await request('/api/public/bootstrap');
    state.categories = boot.categories;
    state.provinces = boot.provinces;
    state.siteImages = boot.siteImages;
    state.advertisements = boot.advertisements;
    state.featuredBusinesses = boot.featuredBusinesses;
    state.adminContact = boot.adminContact;

    populateCategoryDropdowns();
    populateProvinceDropdowns();

    // Initialize empty dependent selects labels
    document.getElementById('filterDistrict').innerHTML = `<option value="">${escapeHtml(t('filter_all_districts'))}</option>`;
    document.getElementById('filterDsDivision').innerHTML = `<option value="">${escapeHtml(t('filter_all_ds'))}</option>`;
    document.getElementById('filterTown').innerHTML = `<option value="">${escapeHtml(t('filter_all_towns'))}</option>`;
    document.getElementById('regDistrict').innerHTML = `<option value="">${escapeHtml(t('filter_all_districts'))}</option>`;
    document.getElementById('regDsDivision').innerHTML = `<option value="">${escapeHtml(t('filter_all_ds'))}</option>`;
    document.getElementById('regTown').innerHTML = `<option value="">${escapeHtml(t('filter_all_towns'))}</option>`;

    renderHero();
    renderCategories();
    renderBusinessCards(state.featuredBusinesses, 'featuredGrid');
    renderPromosAndAds();
    renderAbout();
    await loadDirectoryBusinesses();

    onChange(() => {
      populateCategoryDropdowns();
      populateProvinceDropdowns();
      renderHero();
      renderCategories();
      renderBusinessCards(state.featuredBusinesses, 'featuredGrid');
      renderBusinessCards(state.directoryBusinesses, 'directoryGrid');
      renderPromosAndAds();
      renderAbout();
      if (state.ownerData) renderOwnerPortalLoggedIn(state.ownerData);
    });
  }

  init().catch((err) => {
    console.error('Initialization failed:', err);
  });
})();

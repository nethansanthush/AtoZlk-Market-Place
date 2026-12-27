(function () {
  const { request, escapeHtml } = window.AtoZApi;
  const { t, localizedField, translateError, apply, setLang, onChange } = window.AtoZI18n;

  const state = {
    admin: null,
    section: 'dashboard',
    imageTab: 'hero',
    categories: [],
    subcategories: [],
    businesses: [],
    siteImages: [],
    advertisements: [],
    imageRequests: [],
    locations: null
  };

  function formatAdminCategories(b) {
    const cats = Array.isArray(b?.categories) ? b.categories : [];
    if (cats.length > 0) {
      return cats.map((c) => c?.name_en).filter(Boolean).join(', ') || b?.category_en || '-';
    }
    return b?.category_en || '-';
  }

  function formatAdminSubcategories(b) {
    const subs = Array.isArray(b?.subcategories) ? b.subcategories : [];
    if (subs.length > 0) {
      return subs.map((s) => s?.name_en).filter(Boolean).join(', ') || b?.subcategory_en || '';
    }
    return b?.subcategory_en || '';
  }

  function showAuthAlert(type, msg) {
    const el = document.getElementById('authAlert');
    el.innerHTML = msg ? `<div class="alert alert-${type}">${escapeHtml(msg)}</div>` : '';
  }

  function openAdminModal(title, html) {
    document.getElementById('adminModalTitle').textContent = title;
    document.getElementById('adminModalBody').innerHTML = html;
    document.getElementById('adminModal').classList.add('open');
  }

  function closeAdminModal() {
    document.getElementById('adminModal').classList.remove('open');
  }

  function previewImage(url, title = 'Image Preview') {
    if (!url) return;
    openAdminModal(
      title,
      `<img src="${escapeHtml(url)}" alt="${escapeHtml(title)}" style="width:100%;max-height:70vh;object-fit:contain;border-radius:12px;">`
    );
  }

  function updateSidebarBadges(counts) {
    if (!counts) return;
    const pendingTotal = (counts.pendingBusinesses || 0) + (counts.pendingImageRequests || 0);
    const bp = document.getElementById('badgePending');
    bp.textContent = pendingTotal;
    bp.style.display = pendingTotal > 0 ? 'inline-block' : 'none';

    const br = document.getElementById('badgeReports');
    br.textContent = counts.openReports || 0;
    br.style.display = counts.openReports > 0 ? 'inline-block' : 'none';

    const bn = document.getElementById('badgeNotifs');
    bn.textContent = counts.pendingNotifications || 0;
    bn.style.display = counts.pendingNotifications > 0 ? 'inline-block' : 'none';
  }

  async function switchSection(sec) {
    state.section = sec;
    document.querySelectorAll('#adminNav .nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.section === sec);
    });
    const navKeyMap = {
      dashboard: 'nav_adm_dashboard',
      businesses: 'nav_adm_businesses',
      pending: 'nav_adm_pending',
      categories: 'nav_adm_categories',
      subcategories: 'nav_adm_subcategories',
      locations: 'nav_adm_locations',
      images: 'nav_adm_images',
      ads: 'nav_adm_ads',
      featured: 'nav_adm_featured',
      reviews: 'nav_adm_reviews',
      reports: 'nav_adm_reports',
      notifications: 'nav_adm_notifications',
      settings: 'nav_adm_settings'
    };
    document.getElementById('sectionTitle').textContent = t(navKeyMap[sec] || 'nav_adm_dashboard');

    const content = document.getElementById('adminContent');
    content.innerHTML = `<p>${escapeHtml(t('loading'))}</p>`;

    try {
      if (sec === 'dashboard') await renderDashboard();
      else if (sec === 'pending') await renderPendingApprovals();
      else if (sec === 'businesses') await renderBusinesses();
      else if (sec === 'categories') await renderCategories();
      else if (sec === 'subcategories') await renderSubcategories();
      else if (sec === 'locations') await renderLocations();
      else if (sec === 'images') await renderImageManagement();
      else if (sec === 'ads') await renderAdvertisements();
      else if (sec === 'featured') await renderFeatured();
      else if (sec === 'reviews') await renderReviews();
      else if (sec === 'reports') await renderReports();
      else if (sec === 'notifications') await renderNotifications();
      else if (sec === 'settings') await renderSettings();
    } catch (err) {
      content.innerHTML = `<div class="alert alert-error">${escapeHtml(translateError(err))}</div>`;
    }
  }

  // ---------- 1. Dashboard ----------
  async function renderDashboard() {
    const data = await request('/api/admin/dashboard');
    updateSidebarBadges(data.counts);
    const c = data.counts;

    const kpis = [
      ['Total Businesses', c.totalBusinesses],
      ['Pending Businesses', c.pendingBusinesses],
      ['Approved Active', c.approvedBusinesses],
      ['Pending Image Updates', c.pendingImageRequests],
      ['Featured Businesses', c.featuredBusinesses],
      ['Categories / Subcategories', `${c.totalCategories} / ${c.totalSubcategories}`],
      ['Published Ads', c.activeAds],
      ['Open Reports', c.openReports]
    ];

    document.getElementById('adminContent').innerHTML = `
      <div class="kpi-grid">
        ${kpis
          .map(
            ([label, val]) => `
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(label)}</div>
            <div class="kpi-value">${escapeHtml(val)}</div>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="panel-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="margin:0;">Recent Business Submissions</h3>
          <button type="button" class="btn btn-primary btn-sm" id="dashGoPendingBtn">Go to Pending Approvals</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Business</th><th>Owner</th><th>Category</th><th>District</th><th>Status</th></tr></thead>
            <tbody>
              ${(data.recentBusinesses || [])
                .map(
                  (b) => `
                <tr>
                  <td><strong>${escapeHtml(b.business_name)}</strong></td>
                  <td>${escapeHtml(b.owner_name)} (${escapeHtml(b.phone)})</td>
                  <td>${escapeHtml(formatAdminCategories(b))}</td>
                  <td>${escapeHtml(b.district_en || '-')}</td>
                  <td><span class="status-pill status-${b.status}">${escapeHtml(t(`status_${b.status}`))}</span></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('dashGoPendingBtn')?.addEventListener('click', () => switchSection('pending'));
  }

  // ---------- 2. Pending Approvals (Businesses + Owner Image Requests) ----------
  async function renderPendingApprovals() {
    const [pendingBiz, imgReqs] = await Promise.all([
      request('/api/admin/businesses?status=pending'),
      request('/api/admin/image-requests?status=pending')
    ]);

    document.getElementById('adminContent').innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0;">Pending Business Registrations (${pendingBiz.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Images</th><th>Business &amp; Owner</th><th>Category &amp; Location</th><th>Contact</th><th>Actions</th></tr></thead>
            <tbody>
              ${
                pendingBiz.length
                  ? pendingBiz
                      .map(
                        (b) => `
                <tr>
                  <td>
                    <div style="display:flex;gap:4px;">
                      <img src="${escapeHtml(b.logo_url)}" class="thumb-sm" data-preview-img="${escapeHtml(b.logo_url)}" title="Logo">
                      <img src="${escapeHtml(b.photo1_url)}" class="thumb-sm" data-preview-img="${escapeHtml(b.photo1_url)}" title="Photo 1">
                      <img src="${escapeHtml(b.photo2_url)}" class="thumb-sm" data-preview-img="${escapeHtml(b.photo2_url)}" title="Photo 2">
                    </div>
                  </td>
                  <td>
                    <strong>${escapeHtml(b.business_name)}</strong><br>
                    <small>${escapeHtml(b.owner_name)}</small><br>
                    <small style="color:var(--muted);">${escapeHtml(b.description)}</small>
                  </td>
                  <td>${escapeHtml(formatAdminCategories(b))}${formatAdminSubcategories(b) ? `<br><small>${escapeHtml(formatAdminSubcategories(b))}</small>` : ''}<br><small>${escapeHtml(b.town_en || '-')}, ${escapeHtml(b.district_en || '-')}</small></td>
                  <td>📞 ${escapeHtml(b.phone)}<br>💬 ${escapeHtml(b.whatsapp)}<br>✉️ ${escapeHtml(b.email)}</td>
                  <td>
                    <div class="btn-row">
                      <button type="button" class="btn btn-primary btn-sm" data-biz-action="approve" data-id="${b.id}">${escapeHtml(t('action_approve'))}</button>
                      <button type="button" class="btn btn-danger-outline btn-sm" data-biz-action="reject" data-id="${b.id}">${escapeHtml(t('action_reject'))}</button>
                    </div>
                  </td>
                </tr>
              `
                      )
                      .join('')
                  : '<tr><td colspan="5">No pending business registrations.</td></tr>'
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel-card">
        <h3 style="margin-top:0;">Pending Owner Image Change Requests (${imgReqs.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Business</th><th>Slot</th><th>Current Image</th><th>Requested New Image</th><th>Actions</th></tr></thead>
            <tbody>
              ${
                imgReqs.length
                  ? imgReqs
                      .map(
                        (r) => `
                <tr>
                  <td><strong>${escapeHtml(r.business_name)}</strong><br><small>${escapeHtml(r.owner_name)}</small></td>
                  <td>${escapeHtml(t(`slot_${r.slot}`))}</td>
                  <td>${r.old_image_url ? `<img src="${escapeHtml(r.old_image_url)}" class="thumb-sm" data-preview-img="${escapeHtml(r.old_image_url)}">` : '-'}</td>
                  <td><img src="${escapeHtml(r.new_image_url)}" class="thumb-sm" data-preview-img="${escapeHtml(r.new_image_url)}"></td>
                  <td>
                    <div class="btn-row">
                      <button type="button" class="btn btn-primary btn-sm" data-imgreq-action="approve" data-id="${r.id}">${escapeHtml(t('action_approve'))}</button>
                      <button type="button" class="btn btn-danger-outline btn-sm" data-imgreq-action="reject" data-id="${r.id}">${escapeHtml(t('action_reject'))}</button>
                    </div>
                  </td>
                </tr>
              `
                      )
                      .join('')
                  : '<tr><td colspan="5">No pending owner image update requests.</td></tr>'
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    wirePreviewClicks();
    document.querySelectorAll('[data-biz-action]').forEach((btn) => {
      btn.addEventListener('click', () => handleBusinessStatusAction(btn.dataset.id, btn.dataset.bizAction));
    });
    document.querySelectorAll('[data-imgreq-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const action = btn.dataset.imgreqAction;
        const note = action === 'reject' ? prompt('Optional rejection note:') || '' : '';
        await request(`/api/admin/image-requests/${btn.dataset.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ action, admin_note: note })
        });
        await refreshDashboardBadges();
        await renderPendingApprovals();
      });
    });
  }

  async function handleBusinessStatusAction(id, action) {
    let reason = '';
    if (action === 'reject') {
      reason = prompt('Rejection reason (optional):') || '';
    }
    await request(`/api/admin/businesses/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ action, reason })
    });
    await refreshDashboardBadges();
    await switchSection(state.section);
  }

  async function refreshDashboardBadges() {
    const data = await request('/api/admin/dashboard');
    updateSidebarBadges(data.counts);
  }

  // ---------- 3. Business Listings ----------
  async function renderBusinesses() {
    const [businesses, catData] = await Promise.all([
      request('/api/admin/businesses'),
      request('/api/admin/categories')
    ]);
    state.businesses = businesses;
    state.categories = catData.categories;
    state.subcategories = catData.subcategories;

    document.getElementById('adminContent').innerHTML = `
      <div class="panel-card">
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
          <input type="text" id="admBizSearch" class="form-control" style="max-width:280px;" placeholder="Search name, owner, phone...">
          <select id="admBizStatusFilter" class="form-select" style="max-width:190px;">
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="hidden">Hidden</option>
            <option value="suspended">Suspended</option>
            <option value="rejected">Rejected</option>
          </select>
          <button type="button" id="admBizFilterBtn" class="btn btn-primary btn-sm">Filter</button>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Images</th><th>Business</th><th>Category &amp; Location</th><th>Status</th><th>Featured</th><th>Actions</th></tr>
            </thead>
            <tbody id="admBizTbody"></tbody>
          </table>
        </div>
      </div>
    `;

    const drawRows = (rows) => {
      const tbody = document.getElementById('admBizTbody');
      tbody.innerHTML = rows
        .map((b) => {
          const catNames =
          Array.isArray(b.categories) && b.categories.length > 0
            ? b.categories.map((c) => c.name_en).join(', ')
            : b.category_en;
        const subNames =
          Array.isArray(b.subcategories) && b.subcategories.length > 0
            ? b.subcategories.map((s) => s.name_en).join(', ')
            : b.subcategory_en || '';
        return `
        <tr>
          <td>
            <img src="${escapeHtml(b.logo_url)}" class="thumb-sm" data-preview-img="${escapeHtml(b.logo_url)}">
          </td>
          <td>
            <strong>${escapeHtml(b.business_name)}</strong><br>
            <small>${escapeHtml(b.owner_name)} • ${escapeHtml(b.phone)}</small>
          </td>
          <td>${escapeHtml(formatAdminCategories(b))}${formatAdminSubcategories(b) ? `<br><small>${escapeHtml(formatAdminSubcategories(b))}</small>` : ''}<br><small>${escapeHtml(b.town_en || '-')}, ${escapeHtml(b.district_en || '-')}</small></td>
          <td><span class="status-pill status-${b.status}">${escapeHtml(t(`status_${b.status}`))}</span></td>
          <td>
            <button type="button" class="btn btn-sm ${b.is_featured ? 'btn-accent' : 'btn-outline'}" data-toggle-feat="${b.id}" data-curr="${b.is_featured}">
              ${b.is_featured ? '★ Featured' : 'Feature'}
            </button>
          </td>
          <td>
            <div class="btn-row">
              <button type="button" class="btn btn-outline btn-sm" data-edit-biz="${b.id}">${escapeHtml(t('action_edit'))}</button>
              ${b.status !== 'approved' ? `<button type="button" class="btn btn-primary btn-sm" data-st-biz="${b.id}" data-act="${b.status === 'suspended' || b.status === 'hidden' ? 'reactivate' : 'approve'}">${escapeHtml(b.status === 'suspended' || b.status === 'hidden' ? t('action_reactivate') : t('action_approve'))}</button>` : ''}
              ${b.status === 'approved' ? `<button type="button" class="btn btn-outline btn-sm" data-st-biz="${b.id}" data-act="hide">${escapeHtml(t('action_hide'))}</button>` : ''}
              ${b.status !== 'suspended' ? `<button type="button" class="btn btn-outline btn-sm" data-st-biz="${b.id}" data-act="suspend">${escapeHtml(t('action_suspend'))}</button>` : ''}
              ${b.status === 'pending' ? `<button type="button" class="btn btn-danger-outline btn-sm" data-st-biz="${b.id}" data-act="reject">${escapeHtml(t('action_reject'))}</button>` : ''}
              <button type="button" class="btn btn-danger-outline btn-sm" data-del-biz="${b.id}">${escapeHtml(t('action_delete'))}</button>
            </div>
          </td>
        </tr>
      `;
      })
        .join('');

      wirePreviewClicks();
      tbody.querySelectorAll('[data-st-biz]').forEach((btn) => {
        btn.addEventListener('click', () => handleBusinessStatusAction(btn.dataset.stBiz, btn.dataset.act));
      });
      tbody.querySelectorAll('[data-toggle-feat]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const next = btn.dataset.curr === '1' ? 0 : 1;
          await request(`/api/admin/businesses/${btn.dataset.toggleFeat}/featured`, {
            method: 'PATCH',
            body: JSON.stringify({ is_featured: next, featured_order: 1 })
          });
          await renderBusinesses();
        });
      });
      tbody.querySelectorAll('[data-del-biz]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Permanently delete this business and its uploaded images?')) return;
          await request(`/api/admin/businesses/${btn.dataset.delBiz}`, { method: 'DELETE' });
          await refreshDashboardBadges();
          await renderBusinesses();
        });
      });
      tbody.querySelectorAll('[data-edit-biz]').forEach((btn) => {
        btn.addEventListener('click', () => openEditBusinessModal(btn.dataset.editBiz));
      });
    };

    drawRows(businesses);

    document.getElementById('admBizFilterBtn').addEventListener('click', async () => {
      const q = document.getElementById('admBizSearch').value.trim();
      const st = document.getElementById('admBizStatusFilter').value;
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (st) params.set('status', st);
      const filtered = await request(`/api/admin/businesses?${params.toString()}`);
      drawRows(filtered);
    });
  }

  async function openEditBusinessModal(id) {
    if (!Array.isArray(state.categories) || state.categories.length === 0) {
      const catData = await request('/api/admin/categories');
      state.categories = Array.isArray(catData.categories) ? catData.categories : [];
      state.subcategories = Array.isArray(catData.subcategories) ? catData.subcategories : [];
    }
    if (!state.locations) {
      state.locations = await request('/api/admin/locations');
    }
    const biz = await request(`/api/admin/businesses/${id}`);
    const bizCatIds = Array.isArray(biz.category_ids) ? biz.category_ids : [];
    const bizSubIds = Array.isArray(biz.subcategory_ids) ? biz.subcategory_ids : [];
    let selectedCatIds = Array.from(
      new Set((bizCatIds.length ? bizCatIds : biz.category_id ? [biz.category_id] : []).map(Number).filter(Boolean))
    );
    let selectedSubIds = Array.from(
      new Set((bizSubIds.length ? bizSubIds : biz.subcategory_id ? [biz.subcategory_id] : []).map(Number).filter(Boolean))
    );

    const catOpts = (state.categories || [])
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name_en)}</option>`)
      .join('');
    const loc = state.locations;
    const admProvOpts = (loc?.provinces || [])
      .map((p) => `<option value="${p.id}" ${Number(p.id) === Number(biz.province_id) ? 'selected' : ''}>${escapeHtml(p.name_en)}</option>`)
      .join('');

    openAdminModal(
      `Edit: ${biz.business_name || ''}`,
      `
      <div id="editBizAlert"></div>
      <form id="editBizForm" enctype="multipart/form-data">
        <div class="form-grid-2">
          <div class="form-group"><label>Business Name</label><input type="text" name="business_name" class="form-control" value="${escapeHtml(biz.business_name)}" required></div>
          <div class="form-group"><label>Owner Name</label><input type="text" name="owner_name" class="form-control" value="${escapeHtml(biz.owner_name)}" required></div>
          <div class="form-group"><label>Phone</label><input type="text" name="phone" class="form-control" value="${escapeHtml(biz.phone)}" required></div>
          <div class="form-group"><label>WhatsApp</label><input type="text" name="whatsapp" class="form-control" value="${escapeHtml(biz.whatsapp)}" required></div>
          <div class="form-group"><label>Email</label><input type="email" name="email" class="form-control" value="${escapeHtml(biz.email)}" required></div>
          <div class="form-group">
            <label id="admEditCatLabel">Categories (${selectedCatIds.length} selected)</label>
            <div style="display:flex;gap:6px;">
              <select id="admEditCatAdd" class="form-select"><option value="">Add / select category...</option>${catOpts}</select>
            </div>
            <div id="admEditCatTags" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;"></div>
          </div>
          <div class="form-group full">
            <label id="admEditSubLabel">Subcategories (${selectedSubIds.length} selected)</label>
            <select id="admEditSubAdd" class="form-select"><option value="">Add / select subcategory...</option></select>
            <div id="admEditSubTags" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;"></div>
          </div>
          <div class="form-group full"><label>Description</label><textarea name="description" rows="3" class="form-textarea">${escapeHtml(biz.description)}</textarea></div>
          <div class="form-group"><label>Province</label><select name="province_id" id="admEditProvince" class="form-select">${admProvOpts}</select></div>
          <div class="form-group"><label>District</label><select name="district_id" id="admEditDistrict" class="form-select"></select></div>
          <div class="form-group"><label>Divisional Secretariat Division</label><select name="ds_division_id" id="admEditDsDivision" class="form-select"></select></div>
          <div class="form-group"><label>Town</label><select name="town_id" id="admEditTown" class="form-select"></select></div>
          <div class="form-group full"><label>Grama Niladhari Division (Optional)</label><select name="gn_division_id" id="admEditGnDivision" class="form-select"><option value="">None / Not specified</option></select></div>
          <div class="form-group full"><label>Full Address</label><input type="text" name="full_address" class="form-control" value="${escapeHtml(biz.full_address)}"></div>
          <div class="form-group"><label>Google Maps Link</label><input type="text" name="google_maps_url" class="form-control" value="${escapeHtml(biz.google_maps_url)}"></div>
          <div class="form-group"><label>Website URL</label><input type="text" name="website_url" class="form-control" value="${escapeHtml(biz.website_url)}"></div>
          <div class="form-group"><label>Replace Logo</label><input type="file" name="logo" class="form-control" accept="image/*"></div>
          <div class="form-group"><label>Replace Photo 1</label><input type="file" name="photo1" class="form-control" accept="image/*"></div>
          <div class="form-group"><label>Replace Photo 2</label><input type="file" name="photo2" class="form-control" accept="image/*"></div>
        </div>
        <div style="margin-top:14px;display:flex;justify-content:flex-end;">
          <button type="submit" class="btn btn-primary">${escapeHtml(t('action_save'))}</button>
        </div>
      </form>
    `
    );

    const renderAdminEditCatTags = () => {
      const catTags = document.getElementById('admEditCatTags');
      const subSel = document.getElementById('admEditSubAdd');
      const subTags = document.getElementById('admEditSubTags');
      const catLabel = document.getElementById('admEditCatLabel');
      const subLabel = document.getElementById('admEditSubLabel');
      if (!catTags || !subSel || !subTags) return;
      if (catLabel) catLabel.textContent = `Categories (${selectedCatIds.length} selected)`;
      if (subLabel) subLabel.textContent = `Subcategories (${selectedSubIds.length} selected)`;

      catTags.innerHTML = selectedCatIds
        .map((cid) => {
          const cat = (state.categories || []).find((c) => Number(c.id) === cid);
          return cat
            ? `<span class="status-pill status-approved" style="display:inline-flex;align-items:center;gap:6px;">${escapeHtml(cat.name_en)}<button type="button" data-adm-rm-cat="${cid}" style="border:none;background:none;color:inherit;cursor:pointer;font-weight:800;">&times;</button></span>`
            : '';
        })
        .join('');

      catTags.querySelectorAll('[data-adm-rm-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rmId = Number(btn.getAttribute('data-adm-rm-cat'));
          if (selectedCatIds.length <= 1) return;
          selectedCatIds = selectedCatIds.filter((c) => c !== rmId);
          selectedSubIds = selectedSubIds.filter((sid) => {
            const subObj = (state.subcategories || []).find((s) => Number(s.id) === sid);
            return subObj && selectedCatIds.includes(Number(subObj.category_id));
          });
          renderAdminEditCatTags();
        });
      });

      const subOpts = (state.subcategories || [])
        .filter((s) => selectedCatIds.includes(Number(s.category_id)) && !selectedSubIds.includes(Number(s.id)))
        .map((s) => `<option value="${s.id}">${escapeHtml(s.name_en)}</option>`)
        .join('');
      subSel.innerHTML = `<option value="">Add / select subcategory...</option>${subOpts}`;

      subTags.innerHTML = selectedSubIds
        .map((sid) => {
          const subObj = (state.subcategories || []).find((s) => Number(s.id) === sid);
          return subObj
            ? `<span class="status-pill status-pending" style="display:inline-flex;align-items:center;gap:6px;">${escapeHtml(subObj.name_en)}<button type="button" data-adm-rm-sub="${sid}" style="border:none;background:none;color:inherit;cursor:pointer;font-weight:800;">&times;</button></span>`
            : '';
        })
        .join('');

      subTags.querySelectorAll('[data-adm-rm-sub]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rmId = Number(btn.getAttribute('data-adm-rm-sub'));
          selectedSubIds = selectedSubIds.filter((s) => s !== rmId);
          renderAdminEditCatTags();
        });
      });
    };

    renderAdminEditCatTags();

    const editProvEl = document.getElementById('admEditProvince');
    const editDistEl = document.getElementById('admEditDistrict');
    const editDsEl = document.getElementById('admEditDsDivision');
    const editTownEl = document.getElementById('admEditTown');
    const editGnEl = document.getElementById('admEditGnDivision');

    const loadEditGns = async (dsId, preserveGnId = '') => {
      if (!editGnEl) return;
      if (!dsId) {
        editGnEl.innerHTML = '<option value="">None / Not specified</option>';
        return;
      }
      const gns = await request(`/api/admin/locations/gn-divisions?dsDivisionId=${encodeURIComponent(dsId)}`);
      editGnEl.innerHTML = '<option value="">None / Not specified</option>' +
        gns.map((g) => `<option value="${g.id}" ${Number(g.id) === Number(preserveGnId) ? 'selected' : ''}>${escapeHtml(g.name_en)} (${escapeHtml(g.gn_code)})</option>`).join('');
    };

    const syncEditTowns = (dsId, preserveTownId = '') => {
      const tws = (loc?.towns || []).filter((t) => Number(t.ds_division_id) === Number(dsId));
      editTownEl.innerHTML = tws
        .map((t) => `<option value="${t.id}" ${Number(t.id) === Number(preserveTownId) ? 'selected' : ''}>${escapeHtml(t.name_en)}</option>`)
        .join('');
    };

    const syncEditDs = async (distId, preserveDsId = '', preserveTownId = '', preserveGnId = '') => {
      const dss = (loc?.dsDivisions || []).filter((ds) => Number(ds.district_id) === Number(distId));
      editDsEl.innerHTML = dss
        .map((ds) => `<option value="${ds.id}" ${Number(ds.id) === Number(preserveDsId) ? 'selected' : ''}>${escapeHtml(ds.name_en)}</option>`)
        .join('');
      const activeDs = editDsEl.value;
      syncEditTowns(activeDs, preserveTownId);
      await loadEditGns(activeDs, preserveGnId);
    };

    const syncEditDists = async (provId, preserveDistId = '', preserveDsId = '', preserveTownId = '', preserveGnId = '') => {
      const dists = (loc?.districts || []).filter((d) => Number(d.province_id) === Number(provId));
      editDistEl.innerHTML = dists
        .map((d) => `<option value="${d.id}" ${Number(d.id) === Number(preserveDistId) ? 'selected' : ''}>${escapeHtml(d.name_en)}</option>`)
        .join('');
      await syncEditDs(editDistEl.value, preserveDsId, preserveTownId, preserveGnId);
    };

    await syncEditDists(biz.province_id, biz.district_id, biz.ds_division_id, biz.town_id, biz.gn_division_id || '');
    editProvEl?.addEventListener('change', (e) => syncEditDists(e.target.value));
    editDistEl?.addEventListener('change', (e) => syncEditDs(e.target.value));
    editDsEl?.addEventListener('change', async (e) => {
      syncEditTowns(e.target.value);
      await loadEditGns(e.target.value);
    });

    document.getElementById('admEditCatAdd')?.addEventListener('change', (e) => {
      const cid = Number(e.target.value);
      if (cid && !selectedCatIds.includes(cid)) {
        selectedCatIds.push(cid);
        renderAdminEditCatTags();
      }
      e.target.value = '';
    });

    document.getElementById('admEditSubAdd')?.addEventListener('change', (e) => {
      const sid = Number(e.target.value);
      if (sid && !selectedSubIds.includes(sid)) {
        selectedSubIds.push(sid);
        renderAdminEditCatTags();
      }
      e.target.value = '';
    });

    document.getElementById('editBizForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const fd = new FormData(e.target);
        fd.set('category_id', String(selectedCatIds[0] || biz.category_id || ''));
        fd.set('category_ids', JSON.stringify(selectedCatIds));
        fd.set('subcategory_id', selectedSubIds[0] ? String(selectedSubIds[0]) : '');
        fd.set('subcategory_ids', JSON.stringify(selectedSubIds));
        await request(`/api/admin/businesses/${id}`, { method: 'PUT', body: fd });
        closeAdminModal();
        await renderBusinesses();
      } catch (err) {
        const alertEl = document.getElementById('editBizAlert');
        if (alertEl) alertEl.innerHTML = `<div class="alert alert-error">${escapeHtml(translateError(err))}</div>`;
      }
    });
  }

  // ---------- 4. Categories ----------
  async function renderCategories() {
    const data = await request('/api/admin/categories');
    state.categories = data.categories;
    state.subcategories = data.subcategories;

    document.getElementById('adminContent').innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0;">Add New Category</h3>
        <form id="addCatForm" enctype="multipart/form-data">
          <div class="form-grid-2">
            <div class="form-group"><label>English Name</label><input type="text" name="name_en" class="form-control" required></div>
            <div class="form-group"><label>Sinhala Name</label><input type="text" name="name_si" class="form-control"></div>
            <div class="form-group"><label>Tamil Name</label><input type="text" name="name_ta" class="form-control"></div>
            <div class="form-group"><label>Category Image</label><input type="file" name="image" accept="image/*" class="form-control"></div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm" style="margin-top:10px;">Add Category</button>
        </form>
      </div>

      <div class="panel-card">
        <h3 style="margin-top:0;">All Categories (${state.categories.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Image</th><th>EN / SI / TA</th><th>Order</th><th>Actions</th></tr></thead>
            <tbody>
              ${state.categories
                .map(
                  (c) => `
                <tr>
                  <td><img src="${escapeHtml(c.image_url)}" class="thumb-sm" data-preview-img="${escapeHtml(c.image_url)}"></td>
                  <td><strong>${escapeHtml(c.name_en)}</strong><br><small>${escapeHtml(c.name_si)} • ${escapeHtml(c.name_ta)}</small></td>
                  <td>${c.sort_order}</td>
                  <td>
                    <div class="btn-row">
                      <button type="button" class="btn btn-outline btn-sm" data-edit-cat="${c.id}">${escapeHtml(t('action_edit'))}</button>
                      <button type="button" class="btn btn-danger-outline btn-sm" data-del-cat="${c.id}">${escapeHtml(t('action_delete'))}</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    wirePreviewClicks();

    document.getElementById('addCatForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await request('/api/admin/categories', { method: 'POST', body: new FormData(e.target) });
      await renderCategories();
    });

    document.querySelectorAll('[data-edit-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = state.categories.find((c) => c.id === Number(btn.dataset.editCat));
        openAdminModal(
          `Edit Category: ${cat.name_en}`,
          `
          <form id="editCatForm" enctype="multipart/form-data">
            <div class="form-grid-2">
              <div class="form-group"><label>English</label><input type="text" name="name_en" class="form-control" value="${escapeHtml(cat.name_en)}" required></div>
              <div class="form-group"><label>Sinhala</label><input type="text" name="name_si" class="form-control" value="${escapeHtml(cat.name_si)}"></div>
              <div class="form-group"><label>Tamil</label><input type="text" name="name_ta" class="form-control" value="${escapeHtml(cat.name_ta)}"></div>
              <div class="form-group"><label>Sort Order</label><input type="number" name="sort_order" class="form-control" value="${cat.sort_order}"></div>
              <div class="form-group full"><label>Replace Image</label><input type="file" name="image" class="form-control" accept="image/*"></div>
            </div>
            <div style="margin-top:12px;display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">${escapeHtml(t('action_save'))}</button>
            </div>
          </form>
        `
        );
        document.getElementById('editCatForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          await request(`/api/admin/categories/${cat.id}`, { method: 'PUT', body: new FormData(e.target) });
          closeAdminModal();
          await renderCategories();
        });
      });
    });

    document.querySelectorAll('[data-del-cat]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this category?')) return;
        try {
          await request(`/api/admin/categories/${btn.dataset.delCat}`, { method: 'DELETE' });
          await renderCategories();
        } catch (err) {
          alert(translateError(err));
        }
      });
    });
  }

  // ---------- 5. Subcategories ----------
  async function renderSubcategories() {
    const data = await request('/api/admin/categories');
    state.categories = data.categories;
    state.subcategories = data.subcategories;

    const catOptions = state.categories
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name_en)}</option>`)
      .join('');

    document.getElementById('adminContent').innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0;">Add Subcategory</h3>
        <form id="addSubForm" enctype="multipart/form-data">
          <div class="form-grid-2">
            <div class="form-group"><label>Main Category</label><select name="category_id" class="form-select" required>${catOptions}</select></div>
            <div class="form-group"><label>English Name</label><input type="text" name="name_en" class="form-control" required></div>
            <div class="form-group"><label>Sinhala Name</label><input type="text" name="name_si" class="form-control"></div>
            <div class="form-group"><label>Tamil Name</label><input type="text" name="name_ta" class="form-control"></div>
            <div class="form-group full"><label>Subcategory Image</label><input type="file" name="image" accept="image/*" class="form-control"></div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm" style="margin-top:10px;">Add Subcategory</button>
        </form>
      </div>

      <div class="panel-card">
        <h3 style="margin-top:0;">All Subcategories (${state.subcategories.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Image</th><th>Main Category</th><th>Subcategory (EN / SI / TA)</th><th>Actions</th></tr></thead>
            <tbody>
              ${state.subcategories
                .map((s) => {
                  const parent = state.categories.find((c) => c.id === s.category_id);
                  return `
                <tr>
                  <td><img src="${escapeHtml(s.image_url)}" class="thumb-sm" data-preview-img="${escapeHtml(s.image_url)}"></td>
                  <td>${escapeHtml(parent?.name_en || '')}</td>
                  <td><strong>${escapeHtml(s.name_en)}</strong><br><small>${escapeHtml(s.name_si)} • ${escapeHtml(s.name_ta)}</small></td>
                  <td>
                    <div class="btn-row">
                      <button type="button" class="btn btn-danger-outline btn-sm" data-del-sub="${s.id}">${escapeHtml(t('action_delete'))}</button>
                    </div>
                  </td>
                </tr>
              `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    wirePreviewClicks();
    document.getElementById('addSubForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await request('/api/admin/subcategories', { method: 'POST', body: new FormData(e.target) });
      await renderSubcategories();
    });
    document.querySelectorAll('[data-del-sub]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this subcategory?')) return;
        await request(`/api/admin/subcategories/${btn.dataset.delSub}`, { method: 'DELETE' });
        await renderSubcategories();
      });
    });
  }

  // ---------- 6. Location Management ----------
  async function renderLocations() {
    const loc = await request('/api/admin/locations');
    state.locations = loc;

    const provOpts = loc.provinces.map((p) => `<option value="${p.id}">${escapeHtml(p.name_en)}</option>`).join('');
    const distOpts = loc.districts.map((d) => `<option value="${d.id}">${escapeHtml(d.name_en)}</option>`).join('');
    const dsOpts = loc.dsDivisions.map((ds) => `<option value="${ds.id}">${escapeHtml(ds.name_en)}</option>`).join('');

    document.getElementById('adminContent').innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Provinces</div><div class="kpi-value">${loc.provinces.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">Districts</div><div class="kpi-value">${loc.districts.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">DS Divisions</div><div class="kpi-value">${loc.dsDivisions.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">GN Divisions</div><div class="kpi-value">${Number(loc.gnDivisionsCount || 0).toLocaleString()}</div></div>
        <div class="kpi-card"><div class="kpi-label">Towns</div><div class="kpi-value">${loc.towns.length}</div></div>
      </div>

      <div class="form-grid-2">
        <div class="panel-card">
          <h3 style="margin-top:0;">Add DS Division</h3>
          <form id="addDsForm">
            <div class="form-group" style="margin-bottom:8px;"><label>District</label><select name="district_id" class="form-select" required>${distOpts}</select></div>
            <div class="form-group" style="margin-bottom:8px;"><label>DS Division Name</label><input type="text" name="name_en" class="form-control" required></div>
            <button type="submit" class="btn btn-primary btn-sm">Add DS Division</button>
          </form>
        </div>

        <div class="panel-card">
          <h3 style="margin-top:0;">Add Town</h3>
          <form id="addTownForm">
            <div class="form-group" style="margin-bottom:8px;"><label>DS Division</label><select name="ds_division_id" class="form-select" required>${dsOpts}</select></div>
            <div class="form-group" style="margin-bottom:8px;"><label>Town Name</label><input type="text" name="name_en" class="form-control" required></div>
            <button type="submit" class="btn btn-primary btn-sm">Add Town</button>
          </form>
        </div>

        <div class="panel-card">
          <h3 style="margin-top:0;">Add District</h3>
          <form id="addDistForm">
            <div class="form-group" style="margin-bottom:8px;"><label>Province</label><select name="province_id" class="form-select" required>${provOpts}</select></div>
            <div class="form-group" style="margin-bottom:8px;"><label>District Name (EN)</label><input type="text" name="name_en" class="form-control" required></div>
            <button type="submit" class="btn btn-primary btn-sm">Add District</button>
          </form>
        </div>
      </div>
    `;

    document.getElementById('addDsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await request('/api/admin/locations/ds-divisions', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      await renderLocations();
    });
    document.getElementById('addTownForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await request('/api/admin/locations/towns', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      await renderLocations();
    });
    document.getElementById('addDistForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await request('/api/admin/locations/districts', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
      await renderLocations();
    });
  }

  // ---------- 7. Unified Image Management (All Website Images) ----------
  async function renderImageManagement() {
    const [siteImages, catData, ads, businesses] = await Promise.all([
      request('/api/admin/site-images'),
      request('/api/admin/categories'),
      request('/api/admin/advertisements'),
      request('/api/admin/businesses')
    ]);
    state.siteImages = siteImages;
    state.categories = catData.categories;
    state.subcategories = catData.subcategories;
    state.advertisements = ads;
    state.businesses = businesses;

    const tabs = [
      ['hero', 'Homepage Hero / Banner'],
      ['promo', 'Promotional Images'],
      ['about', 'About Page Images'],
      ['categories', 'Main Category Images'],
      ['subcategories', 'Subcategory Images'],
      ['featured', 'Featured Business Images'],
      ['ads', 'Advertisement Images'],
      ['businesses', 'Business Images']
    ];

    document.getElementById('adminContent').innerHTML = `
      <div class="panel-card">
        <div class="img-mgr-tabs">
          ${tabs
            .map(
              ([k, label]) => `<button type="button" class="img-mgr-tab ${state.imageTab === k ? 'active' : ''}" data-img-tab="${k}">${escapeHtml(label)}</button>`
            )
            .join('')}
        </div>
        <div id="imgMgrBody"></div>
      </div>
    `;

    document.querySelectorAll('[data-img-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.imageTab = btn.dataset.imgTab;
        renderImageManagement();
      });
    });

    drawImageManagerTab();
  }

  function drawImageManagerTab() {
    const body = document.getElementById('imgMgrBody');
    const tab = state.imageTab;

    if (tab === 'hero' || tab === 'promo' || tab === 'about') {
      const items = state.siteImages.filter((i) => i.section === tab);
      body.innerHTML = `
        <form id="newSiteImgForm" enctype="multipart/form-data" style="background:#f8fafc;padding:14px;border-radius:12px;border:1px solid var(--border);margin-bottom:16px;">
          <input type="hidden" name="section" value="${tab}">
          <strong>Upload New ${tab.toUpperCase()} Image</strong>
          <div class="form-grid-2" style="margin-top:8px;">
            <input type="text" name="title_en" class="form-control" placeholder="Title (EN)" required>
            <input type="text" name="caption_en" class="form-control" placeholder="Caption (EN)">
            <input type="text" name="title_si" class="form-control" placeholder="Title (SI)">
            <input type="text" name="title_ta" class="form-control" placeholder="Title (TA)">
            <input type="file" name="image" accept="image/*" class="form-control" required>
            <button type="submit" class="btn btn-primary btn-sm">Upload Image</button>
          </div>
        </form>
        <div class="img-mgr-grid">
          ${items
            .map(
              (item) => `
            <div class="img-card">
              <img src="${escapeHtml(item.image_url)}" class="img-card-media" data-preview-img="${escapeHtml(item.image_url)}">
              <div class="img-card-body">
                <strong>${escapeHtml(item.title_en || item.slot_key)}</strong>
                <small style="color:var(--muted);">${escapeHtml(item.caption_en)}</small>
                <form class="replace-site-img-form" data-id="${item.id}" enctype="multipart/form-data">
                  <input type="file" name="image" accept="image/*" class="form-control" required style="margin-bottom:6px;">
                  <div class="btn-row">
                    <button type="submit" class="btn btn-primary btn-sm">${escapeHtml(t('action_upload_replace'))}</button>
                    <button type="button" class="btn btn-outline btn-sm" data-preview-img="${escapeHtml(item.image_url)}">${escapeHtml(t('action_preview'))}</button>
                    <button type="button" class="btn btn-danger-outline btn-sm" data-del-site-img="${item.id}">${escapeHtml(t('action_delete_image'))}</button>
                  </div>
                </form>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `;

      wirePreviewClicks();
      document.getElementById('newSiteImgForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        await request('/api/admin/site-images', { method: 'POST', body: new FormData(e.target) });
        await renderImageManagement();
      });
      body.querySelectorAll('.replace-site-img-form').forEach((f) => {
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          await request(`/api/admin/site-images/${f.dataset.id}`, { method: 'PUT', body: new FormData(f) });
          await renderImageManagement();
        });
      });
      body.querySelectorAll('[data-del-site-img]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Delete this image?')) return;
          await request(`/api/admin/site-images/${btn.dataset.delSiteImg}/image`, { method: 'DELETE' });
          await renderImageManagement();
        });
      });
      return;
    }

    if (tab === 'categories') {
      body.innerHTML = `<div class="img-mgr-grid">${state.categories
        .map(
          (c) => `
        <div class="img-card">
          <img src="${escapeHtml(c.image_url)}" class="img-card-media" data-preview-img="${escapeHtml(c.image_url)}">
          <div class="img-card-body">
            <strong>${escapeHtml(c.name_en)}</strong>
            <form class="replace-cat-img" data-id="${c.id}" enctype="multipart/form-data">
              <input type="file" name="image" accept="image/*" class="form-control" required style="margin-bottom:6px;">
              <div class="btn-row">
                <button type="submit" class="btn btn-primary btn-sm">Replace</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-del-cat-img="${c.id}">Delete</button>
              </div>
            </form>
          </div>
        </div>
      `
        )
        .join('')}</div>`;
      wirePreviewClicks();
      body.querySelectorAll('.replace-cat-img').forEach((f) => {
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          await request(`/api/admin/categories/${f.dataset.id}`, { method: 'PUT', body: new FormData(f) });
          await renderImageManagement();
        });
      });
      body.querySelectorAll('[data-del-cat-img]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await request(`/api/admin/categories/${btn.dataset.delCatImg}/image`, { method: 'DELETE' });
          await renderImageManagement();
        });
      });
      return;
    }

    if (tab === 'subcategories') {
      body.innerHTML = `<div class="img-mgr-grid">${state.subcategories
        .map((s) => {
          const cat = state.categories.find((c) => c.id === s.category_id);
          return `
        <div class="img-card">
          <img src="${escapeHtml(s.image_url)}" class="img-card-media" data-preview-img="${escapeHtml(s.image_url)}">
          <div class="img-card-body">
            <strong>${escapeHtml(s.name_en)}</strong>
            <small style="color:var(--muted);">${escapeHtml(cat?.name_en || '')}</small>
            <form class="replace-sub-img" data-id="${s.id}" enctype="multipart/form-data">
              <input type="file" name="image" accept="image/*" class="form-control" required style="margin-bottom:6px;">
              <div class="btn-row">
                <button type="submit" class="btn btn-primary btn-sm">Replace</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-del-sub-img="${s.id}">Delete</button>
              </div>
            </form>
          </div>
        </div>
      `;
        })
        .join('')}</div>`;
      wirePreviewClicks();
      body.querySelectorAll('.replace-sub-img').forEach((f) => {
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          await request(`/api/admin/subcategories/${f.dataset.id}`, { method: 'PUT', body: new FormData(f) });
          await renderImageManagement();
        });
      });
      body.querySelectorAll('[data-del-sub-img]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await request(`/api/admin/subcategories/${btn.dataset.delSubImg}/image`, { method: 'DELETE' });
          await renderImageManagement();
        });
      });
      return;
    }

    if (tab === 'ads') {
      body.innerHTML = `<div class="img-mgr-grid">${state.advertisements
        .map(
          (ad) => `
        <div class="img-card">
          <img src="${escapeHtml(ad.image_url)}" class="img-card-media" data-preview-img="${escapeHtml(ad.image_url)}">
          <div class="img-card-body">
            <strong>${escapeHtml(ad.title)}</strong>
            <form class="replace-ad-img" data-id="${ad.id}" enctype="multipart/form-data">
              <input type="file" name="image" accept="image/*" class="form-control" required style="margin-bottom:6px;">
              <div class="btn-row">
                <button type="submit" class="btn btn-primary btn-sm">Replace</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-del-ad-img="${ad.id}">Delete</button>
              </div>
            </form>
          </div>
        </div>
      `
        )
        .join('') || '<p>No advertisements yet. Create one in the Advertisements section.</p>'}</div>`;
      wirePreviewClicks();
      body.querySelectorAll('.replace-ad-img').forEach((f) => {
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          await request(`/api/admin/advertisements/${f.dataset.id}`, { method: 'PUT', body: new FormData(f) });
          await renderImageManagement();
        });
      });
      body.querySelectorAll('[data-del-ad-img]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await request(`/api/admin/advertisements/${btn.dataset.delAdImg}/image`, { method: 'DELETE' });
          await renderImageManagement();
        });
      });
      return;
    }

    // Featured & Businesses image manager
    const list = tab === 'featured' ? state.businesses.filter((b) => b.is_featured === 1) : state.businesses;
    const slots = tab === 'featured' ? ['featured', 'logo', 'photo1', 'photo2'] : ['logo', 'photo1', 'photo2'];
    body.innerHTML = list.length
      ? list
          .map(
            (b) => `
        <div style="border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:14px;">
          <h4 style="margin:0 0 10px;">${escapeHtml(b.business_name)} (${escapeHtml(b.status)})</h4>
          <div class="img-mgr-grid">
            ${slots
              .map((slot) => {
                const col = slot === 'featured' ? 'featured_image_url' : `${slot}_url`;
                const url = b[col];
                return `
                <div class="img-card">
                  <img src="${escapeHtml(url || '/assets/defaults/site/promo-1.svg')}" class="img-card-media" data-preview-img="${escapeHtml(url || '')}">
                  <div class="img-card-body">
                    <strong>${slot.toUpperCase()}</strong>
                    <form class="replace-biz-slot-img" data-id="${b.id}" data-slot="${slot}" enctype="multipart/form-data">
                      <input type="file" name="image" accept="image/*" class="form-control" required style="margin-bottom:6px;">
                      <div class="btn-row">
                        <button type="submit" class="btn btn-primary btn-sm">Upload/Replace</button>
                        <button type="button" class="btn btn-danger-outline btn-sm" data-del-biz-slot="${b.id}" data-slot="${slot}">Delete</button>
                      </div>
                    </form>
                  </div>
                </div>
              `;
              })
              .join('')}
          </div>
        </div>
      `
          )
          .join('')
      : '<p>No businesses found for this view.</p>';

    wirePreviewClicks();
    body.querySelectorAll('.replace-biz-slot-img').forEach((f) => {
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        await request(`/api/admin/businesses/${f.dataset.id}/image/${f.dataset.slot}`, {
          method: 'POST',
          body: new FormData(f)
        });
        await renderImageManagement();
      });
    });
    body.querySelectorAll('[data-del-biz-slot]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await request(`/api/admin/businesses/${btn.dataset.delBizSlot}/image/${btn.dataset.slot}`, {
          method: 'DELETE'
        });
        await renderImageManagement();
      });
    });
  }

  // ---------- 8. Advertisements ----------
  async function renderAdvertisements() {
    const ads = await request('/api/admin/advertisements');
    state.advertisements = ads;

    document.getElementById('adminContent').innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0;">Create Advertisement</h3>
        <form id="createAdForm" enctype="multipart/form-data">
          <div class="form-grid-2">
            <div class="form-group"><label>Ad Title *</label><input type="text" name="title" class="form-control" required></div>
            <div class="form-group"><label>Advertiser Name</label><input type="text" name="advertiser_name" class="form-control"></div>
            <div class="form-group"><label>Start Date</label><input type="date" name="start_date" class="form-control"></div>
            <div class="form-group"><label>End Date</label><input type="date" name="end_date" class="form-control"></div>
            <div class="form-group"><label>Target URL</label><input type="text" name="target_url" class="form-control" placeholder="https://..."></div>
            <div class="form-group"><label>Ad Banner Image *</label><input type="file" name="image" accept="image/*" class="form-control" required></div>
            <div class="form-group full"><label>Description</label><textarea name="description" rows="2" class="form-textarea"></textarea></div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm" style="margin-top:10px;">Publish Advertisement</button>
        </form>
      </div>

      <div class="panel-card">
        <h3 style="margin-top:0;">All Advertisements (${ads.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Image</th><th>Title</th><th>Schedule</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${ads
                .map(
                  (a) => `
                <tr>
                  <td><img src="${escapeHtml(a.image_url)}" class="thumb-sm" data-preview-img="${escapeHtml(a.image_url)}"></td>
                  <td><strong>${escapeHtml(a.title)}</strong><br><small>${escapeHtml(a.advertiser_name)}</small></td>
                  <td><small>${escapeHtml(a.start_date || 'Immediate')} → ${escapeHtml(a.end_date || 'No End')}</small></td>
                  <td><span class="status-pill ${a.is_published ? 'status-approved' : 'status-hidden'}">${a.is_published ? 'Published' : 'Unpublished'}</span></td>
                  <td>
                    <div class="btn-row">
                      <button type="button" class="btn btn-outline btn-sm" data-toggle-ad="${a.id}" data-pub="${a.is_published}">${a.is_published ? 'Unpublish' : 'Approve & Publish'}</button>
                      <button type="button" class="btn btn-danger-outline btn-sm" data-del-ad="${a.id}">${escapeHtml(t('action_delete'))}</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    wirePreviewClicks();
    document.getElementById('createAdForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await request('/api/admin/advertisements', { method: 'POST', body: new FormData(e.target) });
      await renderAdvertisements();
    });
    document.querySelectorAll('[data-toggle-ad]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const next = btn.dataset.pub === '1' ? 0 : 1;
        await request(`/api/admin/advertisements/${btn.dataset.toggleAd}`, {
          method: 'PUT',
          body: JSON.stringify({ is_published: next })
        });
        await renderAdvertisements();
      });
    });
    document.querySelectorAll('[data-del-ad]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this advertisement?')) return;
        await request(`/api/admin/advertisements/${btn.dataset.delAd}`, { method: 'DELETE' });
        await renderAdvertisements();
      });
    });
  }

  // ---------- 9. Featured Businesses ----------
  async function renderFeatured() {
    const allApproved = await request('/api/admin/businesses?status=approved');
    const featured = allApproved.filter((b) => b.is_featured === 1);
    const nonFeatured = allApproved.filter((b) => b.is_featured === 0);

    document.getElementById('adminContent').innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0;">Add Approved Business to Featured</h3>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <select id="featSelectBiz" class="form-select" style="max-width:360px;">
            ${nonFeatured.map((b) => `<option value="${b.id}">${escapeHtml(b.business_name)} (${escapeHtml(b.district_en)})</option>`).join('')}
          </select>
          <input type="number" id="featOrderInput" class="form-control" style="max-width:120px;" value="1" placeholder="Order">
          <button type="button" id="addFeaturedBtn" class="btn btn-accent btn-sm">Add to Featured</button>
        </div>
      </div>

      <div class="panel-card">
        <h3 style="margin-top:0;">Currently Featured (${featured.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Logo</th><th>Business</th><th>Order</th><th>Actions</th></tr></thead>
            <tbody>
              ${featured
                .map(
                  (b) => `
                <tr>
                  <td><img src="${escapeHtml(b.logo_url)}" class="thumb-sm"></td>
                  <td><strong>${escapeHtml(b.business_name)}</strong><br><small>${escapeHtml(b.town_en)}, ${escapeHtml(b.district_en)}</small></td>
                  <td>${b.featured_order}</td>
                  <td><button type="button" class="btn btn-danger-outline btn-sm" data-unfeat="${b.id}">Remove</button></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('addFeaturedBtn')?.addEventListener('click', async () => {
      const id = document.getElementById('featSelectBiz').value;
      if (!id) return;
      await request(`/api/admin/businesses/${id}/featured`, {
        method: 'PATCH',
        body: JSON.stringify({ is_featured: 1, featured_order: Number(document.getElementById('featOrderInput').value) || 1 })
      });
      await renderFeatured();
    });

    document.querySelectorAll('[data-unfeat]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await request(`/api/admin/businesses/${btn.dataset.unfeat}/featured`, {
          method: 'PATCH',
          body: JSON.stringify({ is_featured: 0, featured_order: 0 })
        });
        await renderFeatured();
      });
    });
  }

  // ---------- 10. Reviews ----------
  async function renderReviews() {
    const reviews = await request('/api/admin/reviews');
    document.getElementById('adminContent').innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0;">Customer Reviews (${reviews.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Business</th><th>Reviewer</th><th>Rating</th><th>Comment</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${reviews
                .map(
                  (r) => `
                <tr>
                  <td><strong>${escapeHtml(r.business_name)}</strong></td>
                  <td>${escapeHtml(r.reviewer_name)}</td>
                  <td>${'★'.repeat(r.rating)}</td>
                  <td>${escapeHtml(r.comment)}</td>
                  <td><span class="status-pill status-${r.status}">${escapeHtml(r.status)}</span></td>
                  <td>
                    <div class="btn-row">
                      <button type="button" class="btn btn-outline btn-sm" data-rev-toggle="${r.id}" data-next="${r.status === 'published' ? 'hidden' : 'published'}">
                        ${r.status === 'published' ? 'Hide' : 'Publish'}
                      </button>
                      <button type="button" class="btn btn-danger-outline btn-sm" data-rev-del="${r.id}">${escapeHtml(t('action_delete'))}</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.querySelectorAll('[data-rev-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await request(`/api/admin/reviews/${btn.dataset.revToggle}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: btn.dataset.next })
        });
        await renderReviews();
      });
    });
    document.querySelectorAll('[data-rev-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await request(`/api/admin/reviews/${btn.dataset.revDel}`, { method: 'DELETE' });
        await renderReviews();
      });
    });
  }

  // ---------- 11. Reports ----------
  async function renderReports() {
    const reports = await request('/api/admin/reports');
    document.getElementById('adminContent').innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0;">Business Reports (${reports.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Business</th><th>Reporter</th><th>Reason &amp; Details</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${reports
                .map(
                  (rp) => `
                <tr>
                  <td><strong>${escapeHtml(rp.business_name)}</strong><br><small>Status: ${escapeHtml(rp.business_status)}</small></td>
                  <td>${escapeHtml(rp.reporter_name)}<br><small>${escapeHtml(rp.reporter_contact)}</small></td>
                  <td><strong>${escapeHtml(rp.reason)}</strong><br><small>${escapeHtml(rp.details)}</small></td>
                  <td><span class="status-pill status-${rp.status}">${escapeHtml(rp.status)}</span></td>
                  <td>
                    <div class="btn-row">
                      <button type="button" class="btn btn-primary btn-sm" data-rp-status="${rp.id}" data-st="resolved">Resolve</button>
                      <button type="button" class="btn btn-outline btn-sm" data-rp-status="${rp.id}" data-st="dismissed">Dismiss</button>
                      <button type="button" class="btn btn-danger-outline btn-sm" data-suspend-biz="${rp.business_id}">Suspend Business</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.querySelectorAll('[data-rp-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await request(`/api/admin/reports/${btn.dataset.rpStatus}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: btn.dataset.st })
        });
        await refreshDashboardBadges();
        await renderReports();
      });
    });
    document.querySelectorAll('[data-suspend-biz]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await handleBusinessStatusAction(btn.dataset.suspendBiz, 'suspend');
      });
    });
  }

  // ---------- 12. Notifications (WhatsApp) ----------
  async function renderNotifications() {
    const notifs = await request('/api/admin/notifications');
    document.getElementById('adminContent').innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0;">WhatsApp &amp; System Notifications (${notifs.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Event</th><th>Recipient</th><th>Message</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${notifs
                .map(
                  (n) => `
                <tr>
                  <td><strong>${escapeHtml(n.event_type)}</strong><br><small>${escapeHtml(n.created_at)}</small></td>
                  <td>${escapeHtml(n.recipient_role)}<br><small>${escapeHtml(n.recipient_whatsapp)}</small></td>
                  <td style="max-width:380px;"><small>${escapeHtml(n.message_text)}</small></td>
                  <td><span class="status-pill status-${n.status}">${escapeHtml(n.status)}</span></td>
                  <td>
                    <div class="btn-row">
                      ${n.whatsapp_url ? `<a href="${escapeHtml(n.whatsapp_url)}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm" data-mark-sent="${n.id}">Send WhatsApp</a>` : ''}
                      ${n.status === 'pending' ? `<button type="button" class="btn btn-outline btn-sm" data-mark-sent="${n.id}">Mark Sent</button>` : ''}
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.querySelectorAll('[data-mark-sent]').forEach((el) => {
      el.addEventListener('click', async () => {
        await request(`/api/admin/notifications/${el.dataset.markSent}/mark-sent`, { method: 'PATCH' });
        await refreshDashboardBadges();
        if (el.tagName === 'BUTTON') await renderNotifications();
      });
    });
  }

  // ---------- 13. Admin Settings ----------
  async function renderSettings() {
    const data = await request('/api/admin/settings');
    const a = data.admin;
    const s = data.settings;

    document.getElementById('adminContent').innerHTML = `
      <div class="form-grid-2">
        <div class="panel-card">
          <h3 style="margin-top:0;">Admin Profile &amp; WhatsApp Settings</h3>
          <div id="settingsAlert"></div>
          <form id="settingsForm">
            <div class="form-group" style="margin-bottom:10px;"><label>Admin Name</label><input type="text" name="name" class="form-control" value="${escapeHtml(a.name)}" required></div>
            <div class="form-group" style="margin-bottom:10px;"><label>Phone</label><input type="text" name="phone" class="form-control" value="${escapeHtml(a.phone)}" required></div>
            <div class="form-group" style="margin-bottom:10px;"><label>WhatsApp</label><input type="text" name="whatsapp" class="form-control" value="${escapeHtml(a.whatsapp)}" required></div>
            <div class="form-group" style="margin-bottom:10px;"><label>Email</label><input type="email" name="email" class="form-control" value="${escapeHtml(a.email)}" required></div>
            <div class="form-group" style="margin-bottom:12px;">
              <label><input type="checkbox" id="waEnabledChk" ${s.whatsapp_notifications_enabled === '1' ? 'checked' : ''}> Enable WhatsApp Event Notifications</label>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">${escapeHtml(t('action_save'))}</button>
          </form>
          <div class="alert alert-info" style="margin-top:14px;">
            SMTP Email Delivery: ${data.smtpConfigured ? 'Configured' : 'Local mail-outbox log fallback (configure SMTP_* in .env for live email)'}<br>
            WhatsApp Auto Webhook/API: ${data.whatsappWebhookConfigured ? 'Configured' : 'One-click WhatsApp Web links active (configure WHATSAPP_* in .env for auto-send)'}
          </div>
        </div>

        <div class="panel-card">
          <h3 style="margin-top:0;">Change Admin Password</h3>
          <div id="pwdAlert"></div>
          <form id="changePwdForm">
            <div class="form-group" style="margin-bottom:10px;"><label>Current Password</label><input type="password" id="curPwd" class="form-control" required></div>
            <div class="form-group" style="margin-bottom:12px;"><label>New Password (min 8 characters)</label><input type="password" id="newPwd" class="form-control" minlength="8" required></div>
            <button type="submit" class="btn btn-primary btn-sm">Update Password</button>
          </form>
        </div>
      </div>
    `;

    document.getElementById('settingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await request('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          name: fd.get('name'),
          phone: fd.get('phone'),
          whatsapp: fd.get('whatsapp'),
          email: fd.get('email'),
          settings: {
            whatsapp_notifications_enabled: document.getElementById('waEnabledChk').checked ? '1' : '0'
          }
        })
      });
      document.getElementById('settingsAlert').innerHTML = '<div class="alert alert-success">Settings saved.</div>';
    });

    document.getElementById('changePwdForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await request('/api/admin/settings/password', {
          method: 'PUT',
          body: JSON.stringify({
            currentPassword: document.getElementById('curPwd').value,
            newPassword: document.getElementById('newPwd').value
          })
        });
        e.target.reset();
        document.getElementById('pwdAlert').innerHTML = '<div class="alert alert-success">Password updated successfully.</div>';
      } catch (err) {
        document.getElementById('pwdAlert').innerHTML = `<div class="alert alert-error">${escapeHtml(translateError(err))}</div>`;
      }
    });
  }

  function wirePreviewClicks() {
    document.querySelectorAll('[data-preview-img]').forEach((el) => {
      el.addEventListener('click', () => previewImage(el.dataset.previewImg));
    });
  }

  // ---------- Auth & Boot ----------
  function showAuthView(mode) {
    document.getElementById('authScreen').style.display = 'grid';
    document.getElementById('adminShell').style.display = 'none';
    document.getElementById('adminLoginForm').style.display = mode === 'login' ? 'block' : 'none';
    document.getElementById('forgotPasswordForm').style.display = mode === 'forgot' ? 'block' : 'none';
    document.getElementById('resetPasswordForm').style.display = mode === 'reset' ? 'block' : 'none';
  }

  async function enterDashboard(admin) {
    state.admin = admin;
    document.getElementById('authScreen').style.display = 'none';
    document.getElementById('adminShell').style.display = 'flex';
    document.getElementById('sidebarAdminInfo').textContent = `${admin.name} • ${admin.email}`;
    await refreshDashboardBadges();
    await switchSection(state.section);
  }

  async function init() {
    apply();

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });

    document.getElementById('closeAdminModalBtn').addEventListener('click', closeAdminModal);

    document.getElementById('showForgotBtn').addEventListener('click', () => {
      showAuthAlert('', '');
      showAuthView('forgot');
    });

    document.getElementById('backToLoginBtn').addEventListener('click', () => {
      showAuthAlert('', '');
      showAuthView('login');
    });

    document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await request('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({
            identifier: document.getElementById('loginIdentifier').value,
            password: document.getElementById('loginPassword').value
          })
        });
        await enterDashboard(res.admin);
      } catch (err) {
        showAuthAlert('error', translateError(err));
      }
    });

    document.getElementById('forgotPasswordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await request('/api/admin/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: document.getElementById('forgotEmail').value })
        });
        showAuthAlert('success', res.message);
      } catch (err) {
        showAuthAlert('error', translateError(err));
      }
    });

    const params = new URLSearchParams(window.location.search);
    const resetToken = params.get('resetToken');

    document.getElementById('resetPasswordForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await request('/api/admin/reset-password', {
          method: 'POST',
          body: JSON.stringify({
            token: resetToken,
            newPassword: document.getElementById('resetNewPassword').value
          })
        });
        showAuthAlert('success', res.message);
        showAuthView('login');
      } catch (err) {
        showAuthAlert('error', translateError(err));
      }
    });

    document.querySelectorAll('#adminNav .nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchSection(btn.dataset.section));
    });

    document.getElementById('adminLogoutBtn').addEventListener('click', async () => {
      await request('/api/admin/logout', { method: 'POST' });
      state.admin = null;
      showAuthView('login');
    });

    onChange(() => {
      if (state.admin) switchSection(state.section);
    });

    if (resetToken) {
      showAuthView('reset');
      return;
    }

    try {
      const me = await request('/api/admin/me');
      await enterDashboard(me.admin);
    } catch {
      showAuthView('login');
    }
  }

  init().catch((err) => {
    console.error('Admin init failed:', err);
    try {
      showAuthView('login');
      showAuthAlert('error', translateError(err));
    } catch {
      const auth = document.getElementById('authScreen');
      if (auth) auth.style.display = 'grid';
    }
  });
})();

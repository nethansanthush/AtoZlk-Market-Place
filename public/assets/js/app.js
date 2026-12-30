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
    selectedHeroIdx: 0,
    heroTimerId: null,
    heroKeyHandler: null,
    heroMouseMoveHandler: null,
    heroMouseUpHandler: null,
    isSearchActive: false,
    isSearchPage: false,
    filterMode: 'none',
    directoryRequestSeq: 0,
    resetAllFilters: null,
    filters: {
      q: '',
      categoryId: '',
      subcategoryId: '',
      provinceId: '',
      districtId: '',
      dsDivisionId: '',
      townId: '',
      gnDivisionId: '',
      sort: 'featured'
    },
    ownerData: null,
    isAdmin: false,
    editingSubcat: {
      catId: null,
      subId: null,
      objectUrl: ''
    },
    lightbox: {
      items: [],
      index: 0
    }
  };

  function getBusinessGalleryItems(biz) {
    const logoUrl = biz.logo_url || '/assets/defaults/categories/shops-stores.svg';
    const items = [
      { url: logoUrl, labelKey: 'slot_logo', bizName: biz.business_name, isLogo: true }
    ];
    if (biz.photo1_url) {
      items.push({ url: biz.photo1_url, labelKey: 'slot_photo1', bizName: biz.business_name, isLogo: false });
    } else {
      items.push({ url: '/assets/defaults/site/promo-1.svg', labelKey: 'slot_photo1', bizName: biz.business_name, isLogo: false });
    }
    if (biz.photo2_url) {
      items.push({ url: biz.photo2_url, labelKey: 'slot_photo2', bizName: biz.business_name, isLogo: false });
    } else {
      items.push({ url: '/assets/defaults/site/promo-2.svg', labelKey: 'slot_photo2', bizName: biz.business_name, isLogo: false });
    }
    return items;
  }

  function renderLightboxImage() {
    const box = document.getElementById('imageLightbox');
    const imgEl = document.getElementById('lightboxImg');
    const wrapEl = document.getElementById('lightboxImgWrap');
    const capEl = document.getElementById('lightboxCaption');
    const cntEl = document.getElementById('lightboxCounter');
    const prevBtn = document.getElementById('lightboxPrevBtn');
    const nextBtn = document.getElementById('lightboxNextBtn');
    const items = state.lightbox.items || [];
    if (!box || !imgEl || !items.length) return;

    const total = items.length;
    const idx = ((state.lightbox.index % total) + total) % total;
    state.lightbox.index = idx;
    const item = items[idx];

    imgEl.src = item.url;
    const slotText = t(item.labelKey);
    imgEl.alt = `${item.bizName} — ${slotText}`;
    if (wrapEl) wrapEl.classList.toggle('is-logo', Boolean(item.isLogo));
    if (capEl) capEl.textContent = `${item.bizName} — ${slotText}`;
    if (cntEl) cntEl.textContent = `${idx + 1} / ${total}`;
    if (prevBtn) prevBtn.hidden = total <= 1;
    if (nextBtn) nextBtn.hidden = total <= 1;
  }

  function openImageLightbox(items, startIndex = 0) {
    const box = document.getElementById('imageLightbox');
    if (!box || !items || !items.length) return;
    state.lightbox.items = items;
    state.lightbox.index = Number(startIndex) || 0;
    renderLightboxImage();
    box.classList.add('open');
    document.getElementById('lightboxCloseBtn')?.focus();
  }

  function closeImageLightbox() {
    const box = document.getElementById('imageLightbox');
    if (!box) return;
    box.classList.remove('open');
  }

  function stepImageLightbox(delta) {
    if (!state.lightbox.items.length) return;
    state.lightbox.index = (state.lightbox.index + delta + state.lightbox.items.length) % state.lightbox.items.length;
    renderLightboxImage();
  }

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

  function resetSelectElement(selectEl, placeholderKey) {
    if (!selectEl) return;
    selectEl.dataset.locToken = String((Number(selectEl.dataset.locToken) || 0) + 1);
    selectEl._locRows = [];
    selectEl.innerHTML = `<option value="">${escapeHtml(t(placeholderKey))}</option>`;
    selectEl.value = '';
    selectEl.disabled = true;
  }

  function renderSelectOptions(selectEl, rows, placeholderKey, labelFn, preserveValue = '') {
    if (!selectEl) return;
    selectEl._locRows = rows || [];
    const nameEnCounts = new Map();
    for (const row of selectEl._locRows) {
      const k = (row.name_en || '').trim().toLowerCase();
      if (k) nameEnCounts.set(k, (nameEnCounts.get(k) || 0) + 1);
    }
    selectEl.innerHTML = `<option value="">${escapeHtml(t(placeholderKey))}</option>`;
    for (const row of selectEl._locRows) {
      const opt = document.createElement('option');
      opt.value = row.id;
      opt.dataset.nameEn = row.name_en || '';
      if (row.gn_code) opt.dataset.gnCode = row.gn_code;
      const k = (row.name_en || '').trim().toLowerCase();
      if (k && nameEnCounts.get(k) > 1) opt.dataset.ambiguous = '1';
      opt.textContent = labelFn ? labelFn(row, selectEl._locRows) : row.name_en;
      selectEl.appendChild(opt);
    }
    const targetVal = preserveValue ? String(preserveValue) : '';
    const hasMatch = targetVal && selectEl._locRows.some((r) => String(r.id) === targetVal);
    selectEl.value = hasMatch ? targetVal : '';
    selectEl.disabled = selectEl._locRows.length === 0;
  }

  function buildGnOptionLabel(gn, rows) {
    const label = localizedField(gn, 'name');
    if (!Array.isArray(rows) || !gn?.gn_code) return label;
    const dupCount = rows.filter((r) => localizedField(r, 'name') === label).length;
    return dupCount > 1 ? `${label} (${gn.gn_code})` : label;
  }

  async function loadDependentSelect(url, selectEl, placeholderKey, labelFn) {
    if (!selectEl) return [];
    const token = (Number(selectEl.dataset.locToken) || 0) + 1;
    resetSelectElement(selectEl, placeholderKey);
    selectEl.dataset.locToken = String(token);
    const rows = await request(url);
    if (selectEl.dataset.locToken !== String(token)) return [];
    renderSelectOptions(selectEl, rows, placeholderKey, labelFn);
    return rows;
  }

  function createLocationChain({ provinceId, districtId, dsDivisionId, townId, gnDivisionId, mirrorProvinceId, placeholders = {}, onSync }) {
    const ph = {
      provinceEmpty: placeholders.provinceEmpty || 'select_province',
      districtLocked: placeholders.districtLocked || 'select_district',
      districtEmpty: placeholders.districtEmpty || 'select_district',
      dsLocked: placeholders.dsLocked || 'select_ds_division',
      dsEmpty: placeholders.dsEmpty || 'select_ds_division',
      townLocked: placeholders.townLocked || 'select_town',
      townEmpty: placeholders.townEmpty || 'select_town',
      gnLocked: placeholders.gnLocked || 'select_gn_division',
      gnEmpty: placeholders.gnEmpty || 'select_gn_division'
    };
    const provEl = document.getElementById(provinceId);
    const distEl = document.getElementById(districtId);
    const dsEl = document.getElementById(dsDivisionId);
    const townEl = townId ? document.getElementById(townId) : null;
    const gnEl = gnDivisionId ? document.getElementById(gnDivisionId) : null;
    const mirrorEl = mirrorProvinceId ? document.getElementById(mirrorProvinceId) : null;

    const emitSync = () => {
      if (onSync) {
        onSync({
          provinceId: provEl?.value || '',
          districtId: distEl?.value || '',
          dsDivisionId: dsEl?.value || '',
          townId: townEl?.value || '',
          gnDivisionId: gnEl?.value || ''
        });
      }
    };

    const populateProvinces = (forcedValue) => {
      const currentVal = forcedValue !== undefined ? String(forcedValue) : provEl?.value || '';
      if (provEl) {
        provEl.innerHTML = `<option value="">${escapeHtml(t(ph.provinceEmpty))}</option>`;
        for (const prov of state.provinces) {
          const opt = new Option(localizedField(prov, 'name'), prov.id);
          opt.dataset.nameEn = prov.name_en || '';
          provEl.appendChild(opt);
        }
        const hasMatch = currentVal && state.provinces.some((p) => String(p.id) === currentVal);
        provEl.value = hasMatch ? currentVal : '';
      }
      if (mirrorEl) {
        mirrorEl.innerHTML = `<option value="">${escapeHtml(t('hdr_location_label'))} (${escapeHtml(t('hdr_location_sub'))})</option>`;
        for (const prov of state.provinces) {
          const opt = new Option(localizedField(prov, 'name'), prov.id);
          opt.dataset.nameEn = prov.name_en || '';
          mirrorEl.appendChild(opt);
        }
        mirrorEl.value = provEl?.value || '';
      }
    };

    const refreshLanguage = (forcedProvinceValue) => {
      populateProvinces(forcedProvinceValue);
      const refreshLevel = (el, lockedKey, loadedKey, labelFn) => {
        if (!el) return;
        const rows = el._locRows || [];
        if (rows.length > 0 && !el.disabled) {
          renderSelectOptions(el, rows, loadedKey, labelFn, el.value);
        } else {
          resetSelectElement(el, lockedKey);
        }
      };
      refreshLevel(distEl, ph.districtLocked, ph.districtEmpty, (d) => localizedField(d, 'name'));
      refreshLevel(dsEl, ph.dsLocked, ph.dsEmpty, (ds) => localizedField(ds, 'name'));
      refreshLevel(townEl, ph.townLocked, ph.townEmpty, (tw) => localizedField(tw, 'name'));
      refreshLevel(gnEl, ph.gnLocked, ph.gnEmpty, buildGnOptionLabel);
    };

    const setProvince = async (val) => {
      const provVal = val ? String(val) : '';
      if (provEl) provEl.value = provVal;
      if (mirrorEl) mirrorEl.value = provVal;
      resetSelectElement(distEl, ph.districtLocked);
      resetSelectElement(dsEl, ph.dsLocked);
      resetSelectElement(townEl, ph.townLocked);
      resetSelectElement(gnEl, ph.gnLocked);
      emitSync();
      if (!provVal) return;
      await loadDependentSelect(
        `/api/public/locations/districts?provinceId=${encodeURIComponent(provVal)}`,
        distEl,
        ph.districtEmpty,
        (d) => localizedField(d, 'name')
      );
      emitSync();
    };

    const setDistrict = async (val) => {
      const distVal = val ? String(val) : '';
      if (distEl) distEl.value = distVal;
      resetSelectElement(dsEl, ph.dsLocked);
      resetSelectElement(townEl, ph.townLocked);
      resetSelectElement(gnEl, ph.gnLocked);
      emitSync();
      if (!distVal) return;
      await loadDependentSelect(
        `/api/public/locations/ds-divisions?districtId=${encodeURIComponent(distVal)}`,
        dsEl,
        ph.dsEmpty,
        (ds) => localizedField(ds, 'name')
      );
      emitSync();
    };

    const setDsDivision = async (val) => {
      const dsVal = val ? String(val) : '';
      if (dsEl) dsEl.value = dsVal;
      resetSelectElement(townEl, ph.townLocked);
      resetSelectElement(gnEl, ph.gnLocked);
      emitSync();
      if (!dsVal) return;
      const tasks = [];
      if (townEl) {
        tasks.push(
          loadDependentSelect(
            `/api/public/locations/towns?dsDivisionId=${encodeURIComponent(dsVal)}`,
            townEl,
            ph.townEmpty,
            (tw) => localizedField(tw, 'name')
          )
        );
      }
      if (gnEl) {
        tasks.push(
          loadDependentSelect(
            `/api/public/locations/gn-divisions?dsDivisionId=${encodeURIComponent(dsVal)}`,
            gnEl,
            ph.gnEmpty,
            buildGnOptionLabel
          )
        );
      }
      await Promise.all(tasks);
      emitSync();
    };

    const reset = () => {
      if (provEl) provEl.value = '';
      if (mirrorEl) mirrorEl.value = '';
      resetSelectElement(distEl, ph.districtLocked);
      resetSelectElement(dsEl, ph.dsLocked);
      resetSelectElement(townEl, ph.townLocked);
      resetSelectElement(gnEl, ph.gnLocked);
      emitSync();
    };

    const setChildValue = (selectEl, val) => {
      const targetVal = val ? String(val) : '';
      if (selectEl) {
        const hasMatch = targetVal && Array.from(selectEl.options).some((o) => String(o.value) === targetVal);
        selectEl.value = hasMatch ? targetVal : '';
      }
      emitSync();
    };

    const matchOptionValue = (selectEl, rawVal, stripProvince = false) => {
      if (!selectEl || !rawVal) return '';
      const raw = String(rawVal).trim();
      const needle = raw.toLowerCase();
      const stripProv = (s) => String(s || '').trim().toLowerCase().replace(/\s+province$/, '');
      for (const opt of selectEl.options) {
        if (!opt.value) continue;
        if (String(opt.value) === raw) return opt.value;
        if (opt.dataset.gnCode && opt.dataset.gnCode.toLowerCase() === needle) return opt.value;
        if ((opt.dataset.nameEn || '').trim().toLowerCase() === needle) return opt.value;
        if (opt.textContent.trim().toLowerCase() === needle) return opt.value;
        if (stripProvince && opt.dataset.nameEn && stripProv(opt.dataset.nameEn) === stripProv(needle)) {
          return opt.value;
        }
      }
      return '';
    };

    const restoreFromParams = async (params) => {
      reset();
      if (!params) return;
      const provParam = params.get('provinceId') || params.get('province');
      const matchedProv = matchOptionValue(provEl, provParam, true);
      if (!matchedProv) return;
      await setProvince(matchedProv);

      const distParam = params.get('districtId') || params.get('district');
      const matchedDist = matchOptionValue(distEl, distParam, false);
      if (!matchedDist) return;
      await setDistrict(matchedDist);

      const dsParam = params.get('dsDivisionId') || params.get('dsDivision') || params.get('ds_division');
      const matchedDs = matchOptionValue(dsEl, dsParam, false);
      if (!matchedDs) return;
      await setDsDivision(matchedDs);

      const townParam = params.get('townId') || params.get('town');
      const matchedTown = matchOptionValue(townEl, townParam, false);
      if (matchedTown) setChildValue(townEl, matchedTown);

      const gnParam = params.get('gnDivisionId') || params.get('gnDivision') || params.get('gn_division');
      const matchedGn = matchOptionValue(gnEl, gnParam, false);
      if (matchedGn) setChildValue(gnEl, matchedGn);
    };

    provEl?.addEventListener('change', (e) => setProvince(e.target.value));
    distEl?.addEventListener('change', (e) => setDistrict(e.target.value));
    dsEl?.addEventListener('change', (e) => setDsDivision(e.target.value));
    townEl?.addEventListener('change', () => emitSync());
    gnEl?.addEventListener('change', () => emitSync());

    return { populateProvinces, refreshLanguage, setProvince, reset, restoreFromParams };
  }

  const MAX_BIZ_CATEGORIES = 3;
  const MAX_BIZ_SUBCATEGORIES = 3;

  function findSubcategoryById(subId) {
    const sid = Number(subId);
    for (const cat of state.categories) {
      const found = (cat.subcategories || []).find((s) => Number(s.id) === sid);
      if (found) return { cat, sub: found };
    }
    return { cat: null, sub: null };
  }

  function formatBizCategoriesText(biz) {
    if (Array.isArray(biz.categories) && biz.categories.length > 0) {
      return biz.categories.map((c) => localizedField(c, 'name')).join(', ');
    }
    return localizedField(biz, 'category');
  }

  function formatBizSubcategoriesText(biz) {
    if (Array.isArray(biz.subcategories) && biz.subcategories.length > 0) {
      return biz.subcategories.map((s) => localizedField(s, 'name')).join(', ');
    }
    return localizedField(biz, 'subcategory');
  }

  /**
   * Shared controller for enforcing up to 3 main categories and 3 subcategories
   * (used by Business Registration and Owner Portal, with optional cross-business counts).
   */
  function createCategoryLimitController({
    catSelectEl,
    addCatBtnEl,
    catCounterEl,
    catTagsEl,
    catMsgEl,
    subSelectEl,
    addSubBtnEl,
    subCounterEl,
    subTagsEl,
    subMsgEl,
    initialCategoryIds = [],
    initialSubcategoryIds = [],
    externalUsedCatIds = [],
    externalUsedSubIds = [],
    onChangeSelection = null
  }) {
    let selectedCatIds = Array.from(new Set(initialCategoryIds.map(Number).filter(Boolean)));
    let selectedSubIds = Array.from(new Set(initialSubcategoryIds.map(Number).filter(Boolean)));
    const externalCats = externalUsedCatIds.map(Number).filter(Boolean);
    const externalSubs = externalUsedSubIds.map(Number).filter(Boolean);
    let catWarning = '';
    let subWarning = '';

    const getCombinedCatCount = () => new Set([...externalCats, ...selectedCatIds]).size;
    const getCombinedSubCount = () => new Set([...externalSubs, ...selectedSubIds]).size;

    const render = () => {
      const catCount = getCombinedCatCount();
      const subCount = getCombinedSubCount();
      const catAtLimit = catCount >= MAX_BIZ_CATEGORIES;
      const subAtLimit = subCount >= MAX_BIZ_SUBCATEGORIES;

      if (catCounterEl) {
        catCounterEl.textContent = `${t('categories_limit_label')}: ${catCount} / ${MAX_BIZ_CATEGORIES}`;
        catCounterEl.classList.toggle('at-limit', catAtLimit);
      }
      if (subCounterEl) {
        subCounterEl.textContent = `${t('subcategories_limit_label')}: ${subCount} / ${MAX_BIZ_SUBCATEGORIES}`;
        subCounterEl.classList.toggle('at-limit', subAtLimit);
      }

      if (catSelectEl) {
        catSelectEl.innerHTML = `<option value="">${escapeHtml(t('filter_all_categories'))}</option>`;
        for (const cat of state.categories) {
          const opt = new Option(localizedField(cat, 'name'), cat.id);
          if (selectedCatIds.includes(Number(cat.id))) opt.disabled = true;
          catSelectEl.appendChild(opt);
        }
        catSelectEl.value = '';
        catSelectEl.disabled = catAtLimit;
      }
      if (addCatBtnEl) {
        addCatBtnEl.disabled = catAtLimit;
      }

      if (catMsgEl) {
        const msg = catWarning || (catAtLimit ? t('max_categories_msg') : '');
        catMsgEl.textContent = msg;
        catMsgEl.hidden = !msg;
      }

      if (catTagsEl) {
        catTagsEl.innerHTML = selectedCatIds
          .map((cid) => {
            const cat = state.categories.find((c) => Number(c.id) === cid);
            if (!cat) return '';
            const label = localizedField(cat, 'name');
            return `<span class="selected-tag-chip" data-cat-chip="${cid}"><span>${escapeHtml(label)}</span><button type="button" class="selected-tag-remove" data-remove-cat="${cid}" aria-label="Remove ${escapeHtml(label)}">&times;</button></span>`;
          })
          .join('');
        catTagsEl.querySelectorAll('[data-remove-cat]').forEach((btn) => {
          btn.addEventListener('click', () => removeCategory(Number(btn.getAttribute('data-remove-cat'))));
        });
      }

      if (subSelectEl) {
        subSelectEl.innerHTML = `<option value="">${escapeHtml(t('filter_all_subcategories'))}</option>`;
        let availableCount = 0;
        for (const cid of selectedCatIds) {
          const cat = state.categories.find((c) => Number(c.id) === cid);
          if (!cat || !cat.subcategories?.length) continue;
          const group = document.createElement('optgroup');
          group.label = localizedField(cat, 'name');
          for (const sub of cat.subcategories) {
            const opt = new Option(localizedField(sub, 'name'), sub.id);
            if (selectedSubIds.includes(Number(sub.id))) {
              opt.disabled = true;
            } else {
              availableCount += 1;
            }
            group.appendChild(opt);
          }
          subSelectEl.appendChild(group);
        }
        subSelectEl.value = '';
        const subDisabled = selectedCatIds.length === 0 || availableCount === 0 || subAtLimit;
        subSelectEl.disabled = subDisabled;
        if (addSubBtnEl) addSubBtnEl.disabled = subDisabled;
      }

      if (subMsgEl) {
        const msg = subWarning || (subAtLimit ? t('max_subcategories_msg') : '');
        subMsgEl.textContent = msg;
        subMsgEl.hidden = !msg;
      }

      if (subTagsEl) {
        subTagsEl.innerHTML = selectedSubIds
          .map((sid) => {
            const { cat, sub } = findSubcategoryById(sid);
            if (!sub) return '';
            const subLabel = localizedField(sub, 'name');
            const catLabel = cat ? localizedField(cat, 'name') : '';
            return `<span class="selected-tag-chip" data-sub-chip="${sid}"><span>${escapeHtml(subLabel)}${catLabel ? ` <small>(${escapeHtml(catLabel)})</small>` : ''}</span><button type="button" class="selected-tag-remove" data-remove-sub="${sid}" aria-label="Remove ${escapeHtml(subLabel)}">&times;</button></span>`;
          })
          .join('');
        subTagsEl.querySelectorAll('[data-remove-sub]').forEach((btn) => {
          btn.addEventListener('click', () => removeSubcategory(Number(btn.getAttribute('data-remove-sub'))));
        });
      }
    };

    const addCategory = (rawId) => {
      const cid = Number(rawId);
      if (!cid) return false;
      if (selectedCatIds.includes(cid)) {
        if (catSelectEl) catSelectEl.value = '';
        return false;
      }
      if (!new Set([...externalCats, ...selectedCatIds]).has(cid) && getCombinedCatCount() >= MAX_BIZ_CATEGORIES) {
        catWarning = t('max_categories_msg');
        render();
        return false;
      }
      selectedCatIds.push(cid);
      catWarning = '';
      render();
      onChangeSelection?.({ categoryIds: [...selectedCatIds], subcategoryIds: [...selectedSubIds] });
      return true;
    };

    const removeCategory = (cid) => {
      selectedCatIds = selectedCatIds.filter((id) => id !== Number(cid));
      selectedSubIds = selectedSubIds.filter((sid) => {
        const { cat } = findSubcategoryById(sid);
        return cat && selectedCatIds.includes(Number(cat.id));
      });
      catWarning = '';
      subWarning = '';
      render();
      onChangeSelection?.({ categoryIds: [...selectedCatIds], subcategoryIds: [...selectedSubIds] });
    };

    const addSubcategory = (rawId) => {
      const sid = Number(rawId);
      if (!sid) return false;
      if (selectedSubIds.includes(sid)) {
        if (subSelectEl) subSelectEl.value = '';
        return false;
      }
      const { cat } = findSubcategoryById(sid);
      if (!cat || !selectedCatIds.includes(Number(cat.id))) {
        return false;
      }
      if (!new Set([...externalSubs, ...selectedSubIds]).has(sid) && getCombinedSubCount() >= MAX_BIZ_SUBCATEGORIES) {
        subWarning = t('max_subcategories_msg');
        render();
        return false;
      }
      selectedSubIds.push(sid);
      subWarning = '';
      render();
      onChangeSelection?.({ categoryIds: [...selectedCatIds], subcategoryIds: [...selectedSubIds] });
      return true;
    };

    const removeSubcategory = (sid) => {
      selectedSubIds = selectedSubIds.filter((id) => id !== Number(sid));
      subWarning = '';
      render();
      onChangeSelection?.({ categoryIds: [...selectedCatIds], subcategoryIds: [...selectedSubIds] });
    };

    catSelectEl?.addEventListener('change', (e) => {
      if (e.target.value) addCategory(e.target.value);
    });
    addCatBtnEl?.addEventListener('click', () => {
      if (getCombinedCatCount() >= MAX_BIZ_CATEGORIES) {
        catWarning = t('max_categories_msg');
        render();
        return;
      }
      if (catSelectEl?.value) addCategory(catSelectEl.value);
    });

    subSelectEl?.addEventListener('change', (e) => {
      if (e.target.value) addSubcategory(e.target.value);
    });
    addSubBtnEl?.addEventListener('click', () => {
      if (getCombinedSubCount() >= MAX_BIZ_SUBCATEGORIES) {
        subWarning = t('max_subcategories_msg');
        render();
        return;
      }
      if (subSelectEl?.value) addSubcategory(subSelectEl.value);
    });

    render();

    return {
      getCategoryIds: () => [...selectedCatIds],
      getSubcategoryIds: () => [...selectedSubIds],
      reset: () => {
        selectedCatIds = [];
        selectedSubIds = [];
        catWarning = '';
        subWarning = '';
        render();
      },
      refresh: render
    };
  }

  let filterLocationChain = null;
  let regLocationChain = null;
  let regCatController = null;

  function populateCategoryDropdowns() {
    const filterCat = document.getElementById('filterCategory');
    const hdrCat = document.getElementById('hdrCategoryQuick');
    const currentFilterCat = state.filters.categoryId;

    filterCat.innerHTML = `<option value="">${escapeHtml(t('select_category'))}</option>`;
    if (hdrCat) hdrCat.innerHTML = `<option value="">${escapeHtml(t('filter_all_categories'))}</option>`;

    for (const cat of state.categories) {
      const label = localizedField(cat, 'name');
      filterCat.appendChild(new Option(label, cat.id));
      if (hdrCat) hdrCat.appendChild(new Option(label, cat.id));
    }

    filterCat.value = currentFilterCat || '';
    if (hdrCat) hdrCat.value = currentFilterCat || '';
    syncSubcategoryDropdown('filterCategory', 'filterSubcategory', state.filters.subcategoryId);

    if (regCatController) {
      regCatController.refresh();
    } else {
      regCatController = createCategoryLimitController({
        catSelectEl: document.getElementById('regCategory'),
        addCatBtnEl: document.getElementById('regAddCategoryBtn'),
        catCounterEl: document.getElementById('regCatCounter'),
        catTagsEl: document.getElementById('regSelectedCategories'),
        catMsgEl: document.getElementById('regCatLimitMsg'),
        subSelectEl: document.getElementById('regSubcategory'),
        addSubBtnEl: document.getElementById('regAddSubcategoryBtn'),
        subCounterEl: document.getElementById('regSubcatCounter'),
        subTagsEl: document.getElementById('regSelectedSubcategories'),
        subMsgEl: document.getElementById('regSubcatLimitMsg')
      });
    }
  }

  function syncProgressiveFilters() {
    // Unified filter panel keeps all filter controls visible together.
  }

  function syncSubcategoryDropdown(catSelectId, subSelectId, preserveVal = '') {
    const catId = Number(document.getElementById(catSelectId).value);
    const subSelect = document.getElementById(subSelectId);
    const subPlaceholderKey = subSelectId === 'filterSubcategory' ? 'select_subcategory' : 'filter_all_subcategories';
    subSelect.innerHTML = `<option value="">${escapeHtml(t(subPlaceholderKey))}</option>`;
    const cat = state.categories.find((c) => c.id === catId);
    if (!cat || !cat.subcategories?.length) {
      subSelect.disabled = true;
      return;
    }
    for (const sub of cat.subcategories) {
      subSelect.appendChild(new Option(localizedField(sub, 'name'), sub.id));
    }
    subSelect.disabled = false;
    if (preserveVal) subSelect.value = String(preserveVal);
  }

  function populateProvinceDropdowns() {
    if (filterLocationChain) filterLocationChain.refreshLanguage(state.filters.provinceId);
    if (regLocationChain) regLocationChain.refreshLanguage();
  }

  function stopHeroAutoSlide() {
    if (state.heroTimerId) {
      clearInterval(state.heroTimerId);
      state.heroTimerId = null;
    }
  }

  function renderHero() {
    const heroContainer = document.getElementById('heroContainer');
    if (!heroContainer) return;

    stopHeroAutoSlide();
    if (state.heroKeyHandler) {
      document.removeEventListener('keydown', state.heroKeyHandler);
      state.heroKeyHandler = null;
    }
    if (state.heroMouseMoveHandler) {
      window.removeEventListener('mousemove', state.heroMouseMoveHandler);
      state.heroMouseMoveHandler = null;
    }
    if (state.heroMouseUpHandler) {
      window.removeEventListener('mouseup', state.heroMouseUpHandler);
      state.heroMouseUpHandler = null;
    }

    const rawHeroes = state.siteImages.filter((i) => i.section === 'hero' && i.image_url);
    const slides = rawHeroes.length
      ? rawHeroes
      : [{ title_en: 'AtoZlk Market Place', caption_en: t('brand_tagline'), image_url: '' }];
    const total = slides.length;
    if (state.selectedHeroIdx >= total || state.selectedHeroIdx < 0) state.selectedHeroIdx = 0;

    heroContainer.innerHTML = `
      <div class="hero-carousel" id="heroCarousel" tabindex="0" role="region" aria-roledescription="carousel" aria-label="AtoZlk Hero Gallery">
        <div class="hero-carousel-track" id="heroCarouselTrack" style="transform: translateX(-${state.selectedHeroIdx * 100}%);">
          ${slides
            .map(
              (h, idx) => `
            <div class="hero-carousel-slide">
              ${
                h.image_url
                  ? `<img class="hero-slide-bg" src="${escapeHtml(h.image_url)}" alt="" aria-hidden="true" draggable="false" loading="${idx === state.selectedHeroIdx ? 'eager' : 'lazy'}" decoding="async">
                     <div class="hero-slide-scrim" aria-hidden="true"></div>
                     <img class="hero-slide-fg" src="${escapeHtml(h.image_url)}" alt="${escapeHtml(localizedField(h, 'title') || 'AtoZlk Market Place')}" draggable="false" loading="${idx === state.selectedHeroIdx ? 'eager' : 'lazy'}" decoding="async" ${idx === state.selectedHeroIdx ? 'fetchpriority="high"' : ''}>`
                  : ''
              }
            </div>
          `
            )
            .join('')}
        </div>
        <button type="button" class="hero-carousel-btn hero-carousel-prev" id="heroPrevBtn" aria-label="Previous image" ${total <= 1 ? 'hidden' : ''}>&#10094;</button>
        <button type="button" class="hero-carousel-btn hero-carousel-next" id="heroNextBtn" aria-label="Next image" ${total <= 1 ? 'hidden' : ''}>&#10095;</button>
        <div class="hero-carousel-dots" id="heroCarouselDots" ${total <= 1 ? 'hidden' : ''}>
          ${slides
            .map(
              (h, idx) => `
            <button type="button" class="hero-carousel-dot ${idx === state.selectedHeroIdx ? 'active' : ''}" data-hero-idx="${idx}" aria-label="${escapeHtml(localizedField(h, 'title') || `Slide ${idx + 1}`)}" aria-pressed="${idx === state.selectedHeroIdx ? 'true' : 'false'}"></button>
          `
            )
            .join('')}
        </div>
      </div>
    `;

    const carouselEl = document.getElementById('heroCarousel');
    const trackEl = document.getElementById('heroCarouselTrack');
    const dots = Array.from(heroContainer.querySelectorAll('.hero-carousel-dot'));
    if (!carouselEl || !trackEl || total <= 1) return;

    let isHovered = false;
    let isDragging = false;
    let activePointerId = null;
    let horizontalLock = false;
    let verticalAbort = false;
    let startX = 0;
    let startY = 0;
    let dragDeltaX = 0;

    const applySlidePosition = (offsetPx = 0) => {
      const basePct = -(state.selectedHeroIdx * 100);
      trackEl.style.transform = offsetPx
        ? `translateX(calc(${basePct}% + ${offsetPx}px))`
        : `translateX(${basePct}%)`;
    };

    const updateDots = () => {
      dots.forEach((dot, idx) => {
        const isActive = idx === state.selectedHeroIdx;
        dot.classList.toggle('active', isActive);
        dot.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    };

    const startAutoSlide = () => {
      stopHeroAutoSlide();
      state.heroTimerId = setInterval(() => {
        if (!document.body.contains(carouselEl)) {
          stopHeroAutoSlide();
          return;
        }
        if (isHovered || isDragging || document.hidden) return;
        state.selectedHeroIdx = (state.selectedHeroIdx + 1) % total;
        applySlidePosition(0);
        updateDots();
      }, 4500);
    };

    const goToSlide = (nextIdx, userInitiated = false) => {
      state.selectedHeroIdx = ((nextIdx % total) + total) % total;
      trackEl.classList.remove('is-dragging');
      applySlidePosition(0);
      updateDots();
      if (userInitiated) startAutoSlide();
    };

    document.getElementById('heroPrevBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      goToSlide(state.selectedHeroIdx - 1, true);
    });

    document.getElementById('heroNextBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      goToSlide(state.selectedHeroIdx + 1, true);
    });

    dots.forEach((dot) => {
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        goToSlide(Number(dot.getAttribute('data-hero-idx')) || 0, true);
      });
    });

    carouselEl.addEventListener('mouseenter', () => {
      isHovered = true;
    });
    carouselEl.addEventListener('mouseleave', () => {
      isHovered = false;
    });

    // Prevent native browser image drag
    carouselEl.addEventListener('dragstart', (e) => e.preventDefault());

    // Unified Pointer Events for mouse drag and touch swipe
    const finishPointerDrag = (e) => {
      if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      isDragging = false;
      activePointerId = null;
      trackEl.classList.remove('is-dragging');
      if (carouselEl.hasPointerCapture?.(e.pointerId)) {
        try {
          carouselEl.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
      const threshold = Math.max(45, Math.min(60, (carouselEl.clientWidth || 360) * 0.14));
      if (!verticalAbort && dragDeltaX <= -threshold) {
        goToSlide(state.selectedHeroIdx + 1, true);
      } else if (!verticalAbort && dragDeltaX >= threshold) {
        goToSlide(state.selectedHeroIdx - 1, true);
      } else {
        applySlidePosition(0);
        if (horizontalLock) startAutoSlide();
      }
      horizontalLock = false;
      verticalAbort = false;
      dragDeltaX = 0;
    };

    carouselEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest('.hero-carousel-btn, .hero-carousel-dot')) return;
      isDragging = true;
      activePointerId = e.pointerId;
      horizontalLock = e.pointerType === 'mouse';
      verticalAbort = false;
      startX = e.clientX;
      startY = e.clientY;
      dragDeltaX = 0;
      trackEl.classList.add('is-dragging');
      carouselEl.setPointerCapture?.(e.pointerId);
    });

    carouselEl.addEventListener('pointermove', (e) => {
      if (!isDragging || e.pointerId !== activePointerId || verticalAbort) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!horizontalLock) {
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
          verticalAbort = true;
          trackEl.classList.remove('is-dragging');
          applySlidePosition(0);
          return;
        }
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
          horizontalLock = true;
        } else {
          return;
        }
      }
      dragDeltaX = dx;
      applySlidePosition(dragDeltaX);
    });

    carouselEl.addEventListener('pointerup', finishPointerDrag);
    carouselEl.addEventListener('pointercancel', finishPointerDrag);

    // Prevent vertical page scroll on touchscreens while actively swiping horizontally
    carouselEl.addEventListener(
      'touchmove',
      (e) => {
        if (isDragging && horizontalLock && e.cancelable) {
          e.preventDefault();
        }
      },
      { passive: false }
    );

    // Keyboard Left / Right arrow support (when lightbox/modals/inputs are inactive)
    state.heroKeyHandler = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (document.getElementById('imageLightbox')?.classList.contains('open')) return;
      if (document.querySelector('.modal-backdrop.open')) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const focusedInsideHero = carouselEl.contains(document.activeElement);
      const isHeroInView = carouselEl.getBoundingClientRect().bottom > 80;
      if (!focusedInsideHero && !isHeroInView) return;
      e.preventDefault();
      goToSlide(e.key === 'ArrowRight' ? state.selectedHeroIdx + 1 : state.selectedHeroIdx - 1, true);
    };
    document.addEventListener('keydown', state.heroKeyHandler);

    startAutoSlide();
  }

  function getSubcategoryImageUrl(cat, sub) {
    const raw = sub?.image_url || '';
    if (raw && !raw.startsWith('/assets/defaults/subcategories/')) {
      return raw;
    }
    if (cat?.slug && sub?.slug) {
      return `/assets/images/subcategories/${cat.slug}--${sub.slug}.svg`;
    }
    return raw || cat?.image_url || '/assets/defaults/categories/shops-stores.svg';
  }

  function renderCategories() {
    const grid = document.getElementById('categoriesGrid');
    grid.innerHTML = state.categories
      .map((cat) => {
        const activeCat = String(state.filters.categoryId) === String(cat.id);
        const catName = localizedField(cat, 'name');
        const subTiles = (cat.subcategories || [])
          .slice(0, 4)
          .map((sub) => {
            const activeSub = String(state.filters.subcategoryId) === String(sub.id);
            const subName = localizedField(sub, 'name');
            const subImg = getSubcategoryImageUrl(cat, sub);
            return `
              <div class="subcat-tile ${activeSub ? 'active' : ''}" role="button" tabindex="0" data-cat="${cat.id}" data-sub="${sub.id}" aria-pressed="${activeSub ? 'true' : 'false'}">
                <img class="subcat-thumb" src="${escapeHtml(subImg)}" alt="${escapeHtml(subName)}" loading="lazy" decoding="async">
                <span class="subcat-tile-title">${escapeHtml(subName)}</span>
                ${state.isAdmin ? `<button type="button" class="subcat-edit-btn" data-edit-cat="${cat.id}" data-edit-sub="${sub.id}" title="Edit subcategory image" aria-label="Edit image for ${escapeHtml(subName)}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg></button>` : ''}
              </div>
            `;
          })
          .join('');
        return `
          <div class="category-card ${activeCat ? 'active' : ''}" data-select-cat="${cat.id}" role="button" tabindex="0" aria-pressed="${activeCat ? 'true' : 'false'}">
            <div class="category-head">
              <div class="category-title-row">
                <span class="category-title">${escapeHtml(catName)}</span>
              </div>
              <span class="count-pill">${cat.business_count || 0}</span>
            </div>
            <div class="subcat-grid">${subTiles}</div>
            <button type="button" class="category-view-all" data-view-all-cat="${cat.id}">
              <span>${escapeHtml(t('cat_view_all'))} ${escapeHtml(catName)}</span>
              <span class="view-all-arrow" aria-hidden="true">→</span>
            </button>
          </div>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-select-cat]').forEach((el) => {
      el.addEventListener('click', () => {
        selectCategoryFilter(el.getAttribute('data-select-cat'), '');
      });
      el.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === el) {
          e.preventDefault();
          selectCategoryFilter(el.getAttribute('data-select-cat'), '');
        }
      });
    });

    grid.querySelectorAll('.subcat-tile').forEach((tile) => {
      tile.addEventListener('click', (e) => {
        if (e.target.closest('.subcat-edit-btn')) return;
        e.stopPropagation();
        selectCategoryFilter(tile.getAttribute('data-cat'), tile.getAttribute('data-sub'));
      });
      tile.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === tile) {
          e.preventDefault();
          e.stopPropagation();
          selectCategoryFilter(tile.getAttribute('data-cat'), tile.getAttribute('data-sub'));
        }
      });
    });

    grid.querySelectorAll('.subcat-edit-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openSubcategoryImageModal(btn.getAttribute('data-edit-cat'), btn.getAttribute('data-edit-sub'));
      });
    });

    grid.querySelectorAll('.category-view-all').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectCategoryFilter(btn.getAttribute('data-view-all-cat'), '');
      });
    });
  }

  function isSearchResultsPath() {
    return window.location.pathname.replace(/\/+$/, '') === '/search-results';
  }

  function getSelectedOptionCanonicalLabel(selectEl) {
    if (!selectEl || !selectEl.value) return '';
    const opt = selectEl.options[selectEl.selectedIndex];
    if (!opt) return '';
    return (opt.dataset.nameEn || opt.textContent || '').trim();
  }

  function buildSearchResultsUrl() {
    const params = new URLSearchParams();
    const cat = state.categories.find((c) => String(c.id) === String(state.filters.categoryId));
    const sub = cat?.subcategories?.find((s) => String(s.id) === String(state.filters.subcategoryId));

    if (cat) params.set('category', cat.name_en);
    else if (state.filters.categoryId) params.set('categoryId', state.filters.categoryId);

    if (sub) params.set('subcategory', sub.name_en);
    else if (state.filters.subcategoryId) params.set('subcategoryId', state.filters.subcategoryId);

    if (state.filters.q && state.filters.q.trim()) {
      params.set('q', state.filters.q.trim());
    }

    const locParams = [
      ['province', 'filterProvince', state.filters.provinceId],
      ['district', 'filterDistrict', state.filters.districtId],
      ['dsDivision', 'filterDsDivision', state.filters.dsDivisionId],
      ['gnDivision', 'filterGnDivision', state.filters.gnDivisionId]
    ];
    for (const [paramKey, selectId, idVal] of locParams) {
      if (!idVal) continue;
      const selectEl = document.getElementById(selectId);
      const selectedOpt = selectEl?.options[selectEl.selectedIndex];
      if (selectedOpt?.dataset?.ambiguous === '1') {
        params.set(`${paramKey}Id`, idVal);
      } else {
        const canonical = getSelectedOptionCanonicalLabel(selectEl);
        if (canonical) params.set(paramKey, canonical);
        else params.set(`${paramKey}Id`, idVal);
      }
    }
    if (state.filters.townId) {
      params.set('townId', state.filters.townId);
    }

    if (state.filters.sort && state.filters.sort !== 'featured') {
      params.set('sort', state.filters.sort);
    }

    const qs = params.toString();
    return qs ? `/search-results?${qs}` : '/search-results';
  }

  function syncSearchResultsUrl({ replace = false } = {}) {
    const nextUrl = buildSearchResultsUrl();
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl === currentUrl) return;
    if (replace) {
      window.history.replaceState({ view: 'search-results' }, '', nextUrl);
    } else {
      window.history.pushState({ view: 'search-results' }, '', nextUrl);
    }
  }

  function findCategoryMatch(paramVal) {
    if (!paramVal) return null;
    const raw = String(paramVal).trim();
    const needle = raw.toLowerCase();
    return (
      state.categories.find((c) => String(c.id) === raw) ||
      state.categories.find(
        (c) =>
          (c.slug || '').toLowerCase() === needle ||
          (c.name_en || '').trim().toLowerCase() === needle ||
          (c.name_si || '').trim().toLowerCase() === needle ||
          (c.name_ta || '').trim().toLowerCase() === needle
      ) ||
      null
    );
  }

  function findSubcategoryMatch(cat, paramVal) {
    if (!cat || !paramVal || !cat.subcategories?.length) return null;
    const raw = String(paramVal).trim();
    const needle = raw.toLowerCase();
    return (
      cat.subcategories.find((s) => String(s.id) === raw) ||
      cat.subcategories.find(
        (s) =>
          (s.slug || '').toLowerCase() === needle ||
          (s.name_en || '').trim().toLowerCase() === needle ||
          (s.name_si || '').trim().toLowerCase() === needle ||
          (s.name_ta || '').trim().toLowerCase() === needle
      ) ||
      null
    );
  }

  async function selectCategoryFilter(catId, subId, { pushHistory = true } = {}) {
    const keywordEl = document.getElementById('filterKeyword');
    const hdrSearchEl = document.getElementById('hdrSearchInput');
    const sortEl = document.getElementById('filterSort');
    if (keywordEl) {
      state.filters.q = keywordEl.value.trim();
      if (hdrSearchEl) hdrSearchEl.value = state.filters.q;
    }
    if (sortEl && sortEl.value) {
      state.filters.sort = sortEl.value;
    }
    state.filterMode = 'category';
    state.isSearchPage = true;
    state.filters.categoryId = catId ? String(catId) : '';
    state.filters.subcategoryId = subId ? String(subId) : '';
    document.getElementById('filterCategory').value = state.filters.categoryId;
    const hdrCat = document.getElementById('hdrCategoryQuick');
    if (hdrCat) hdrCat.value = state.filters.categoryId;
    syncSubcategoryDropdown('filterCategory', 'filterSubcategory', state.filters.subcategoryId);
    renderCategories();
    if (pushHistory) syncSearchResultsUrl();
    window.scrollTo({ top: 0, behavior: 'auto' });
    await loadDirectoryBusinesses();
  }

  function hasActiveSearchFilter() {
    const f = state.filters;
    return Boolean(
      (f.q && f.q.trim()) ||
      f.categoryId ||
      f.subcategoryId ||
      f.provinceId ||
      f.districtId ||
      f.dsDivisionId ||
      f.townId ||
      f.gnDivisionId
    );
  }

  function getSelectedLocationLabels() {
    const raw = ['filterProvince', 'filterDistrict', 'filterDsDivision', 'filterGnDivision']
      .map((id) => {
        const el = document.getElementById(id);
        if (!el || !el.value) return '';
        return el.options[el.selectedIndex]?.textContent?.trim() || '';
      })
      .filter(Boolean);
    return raw.filter((val, idx) => idx === 0 || val !== raw[idx - 1]);
  }

  function formatResultsHeading(catLabel, subLabel, deepestLoc) {
    const titleCat = subLabel ? `${catLabel} • ${subLabel}` : catLabel;
    const lang = document.documentElement.lang || 'en';
    if (titleCat && deepestLoc) {
      if (lang === 'si') return `${deepestLoc} — ${titleCat} ${t('category_businesses_suffix')}`;
      if (lang === 'ta') return `${deepestLoc} — ${titleCat} ${t('category_businesses_suffix')}`;
      return `${titleCat} ${t('category_businesses_suffix')} in ${deepestLoc}`;
    }
    if (titleCat) {
      return `${titleCat} ${t('category_businesses_suffix')}`;
    }
    if (deepestLoc) {
      if (lang === 'si' || lang === 'ta') return `${deepestLoc} — ${t('category_businesses_suffix')}`;
      return `Businesses in ${deepestLoc}`;
    }
    return t('filtered_results_title');
  }

  function updateDirectoryHeader(resultCount = null) {
    const directorySec = document.getElementById('directory');
    const topbarEl = document.getElementById('searchResultsTopbar');
    const badgeEl = document.getElementById('directoryResultsBadge');
    const headingEl = document.getElementById('directoryHeading');
    const subheadingEl = document.getElementById('directorySubheading');
    const summaryEl = document.getElementById('directoryFilterSummary');
    const resultsSortEl = document.getElementById('resultsSortSelect');
    const clearBtn = document.getElementById('clearFiltersQuickBtn');
    const isResultsView = state.isSearchPage || state.isSearchActive;

    if (clearBtn) clearBtn.textContent = t('btn_clear_filters');
    if (resultsSortEl) resultsSortEl.value = state.filters.sort || 'featured';
    if (topbarEl) topbarEl.hidden = !isResultsView;
    if (directorySec) directorySec.classList.toggle('search-results-active', isResultsView);
    if (badgeEl) {
      badgeEl.hidden = !isResultsView;
      badgeEl.textContent = t('search_results_badge');
    }

    if (!isResultsView) {
      if (headingEl) headingEl.textContent = t('filtered_results_title');
      if (subheadingEl) subheadingEl.textContent = '';
      if (summaryEl) {
        summaryEl.hidden = true;
        summaryEl.innerHTML = '';
      }
      document.title = 'AtoZlk Market Place — Sri Lankan Business Discovery & Promotion';
      const canonicalEl = document.getElementById('canonicalLink');
      if (canonicalEl) canonicalEl.setAttribute('href', 'https://atozlk.com/');
      return;
    }

    const cat = state.categories.find((c) => String(c.id) === String(state.filters.categoryId));
    const sub = cat?.subcategories?.find((s) => String(s.id) === String(state.filters.subcategoryId));
    const catName = cat ? localizedField(cat, 'name') : '';
    const subName = sub ? localizedField(sub, 'name') : '';
    const locLabels = getSelectedLocationLabels();
    const deepestLoc = locLabels.length ? locLabels[locLabels.length - 1] : '';
    const resultsHeading = formatResultsHeading(catName, subName, deepestLoc);

    if (headingEl) {
      headingEl.textContent = resultsHeading;
    }
    document.title = `${resultsHeading} — AtoZlk Market Place`;
    const canonicalEl = document.getElementById('canonicalLink');
    if (canonicalEl) {
      canonicalEl.setAttribute('href', `https://atozlk.com${buildSearchResultsUrl()}`);
    }

    if (subheadingEl) {
      const parts = [];
      if (catName) {
        parts.push(subName ? `${catName} • ${subName}` : catName);
      }
      if (locLabels.length) parts.push(...locLabels);
      if (state.filters.q && state.filters.q.trim()) parts.push(`"${state.filters.q.trim()}"`);
      if (typeof resultCount === 'number') {
        parts.push(`${resultCount} ${t(resultCount === 1 ? 'filtered_count_single' : 'filtered_count_plural')}`);
      } else if (!hasActiveSearchFilter()) {
        parts.push(t('search_no_active_filters'));
      }
      subheadingEl.textContent = parts.length ? parts.join(' • ') : t('section_directory_sub');
    }

    if (summaryEl) {
      const items = [];
      if (catName) items.push({ label: t('search_label_category'), value: catName });
      if (subName) items.push({ label: t('search_label_subcategory'), value: subName });
      if (state.filters.q && state.filters.q.trim()) {
        items.push({ label: t('search_label_keyword'), value: state.filters.q.trim() });
      }
      const locSelects = [
        ['search_label_province', 'filterProvince'],
        ['search_label_district', 'filterDistrict'],
        ['search_label_ds_division', 'filterDsDivision'],
        ['search_label_gn_division', 'filterGnDivision']
      ];
      for (const [labelKey, selId] of locSelects) {
        const el = document.getElementById(selId);
        if (el && el.value) {
          const valText = el.options[el.selectedIndex]?.textContent?.trim();
          if (valText) items.push({ label: t(labelKey), value: valText });
        }
      }
      if (items.length > 0) {
        summaryEl.hidden = false;
        summaryEl.innerHTML = `<span class="search-active-prefix">${escapeHtml(t('search_showing_matching'))}</span>${items
          .map(
            (item) =>
              `<span class="search-filter-pill"><strong>${escapeHtml(item.label)}:</strong> ${escapeHtml(item.value)}</span>`
          )
          .join('')}`;
      } else {
        summaryEl.hidden = true;
        summaryEl.innerHTML = '';
      }
    }
  }

  function syncSearchSectionsVisibility(resultCount = null) {
    if (!state.isSearchActive && !state.isSearchPage) state.filterMode = 'none';
    const isResultsView = state.isSearchPage || state.isSearchActive;
    document.body.classList.toggle('search-results-view', isResultsView);

    const homeSelectors = ['.hero-section', '#benefits', '#register-promo', '#about', '#contact'];
    homeSelectors.forEach((sel) => {
      const el = document.querySelector(sel);
      if (el) el.style.display = isResultsView ? 'none' : '';
    });

    const adsSec = document.getElementById('ads');
    if (adsSec) {
      adsSec.hidden = true;
      adsSec.style.display = 'none';
    }

    const categoriesSec = document.getElementById('categories');
    if (categoriesSec) {
      categoriesSec.hidden = true;
      categoriesSec.style.display = 'none';
    }

    const directorySec = document.getElementById('directory');
    if (directorySec) {
      directorySec.hidden = !isResultsView;
      directorySec.style.display = isResultsView ? '' : 'none';
    }
    updateDirectoryHeader(resultCount);
  }

  function renderBusinessCards(businesses, containerId, emptyKey = 'no_businesses_found') {
    const container = document.getElementById(containerId);
    if (!container) return;
    if (!businesses || businesses.length === 0) {
      if (containerId === 'directoryGrid' && state.isSearchActive) {
        container.innerHTML = `<div class="alert alert-info" style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;"><span>${escapeHtml(t('no_search_results'))}</span><button type="button" class="btn btn-primary btn-sm" id="inlineClearSearchBtn">${escapeHtml(t('btn_clear_filters'))}</button></div>`;
        document.getElementById('inlineClearSearchBtn')?.addEventListener('click', () => state.resetAllFilters?.());
      } else {
        container.innerHTML = `<div class="alert alert-info" style="grid-column:1/-1;">${escapeHtml(t(emptyKey))}</div>`;
      }
      return;
    }

    container.innerHTML = businesses
      .map((biz) => {
        const catLabel = formatBizCategoriesText(biz);
        const subLabel = formatBizSubcategoriesText(biz);
        const districtLabel = localizedField(biz, 'district');
        const dsLabel = localizedField(biz, 'ds_division');
        const gnLabel = biz.gn_division_en ? localizedField(biz, 'gn_division') : '';
        const cardLocParts = [gnLabel || biz.town_en, dsLabel, districtLabel].filter(Boolean);
        const cover = biz.featured_image_url || biz.photo1_url || biz.photo2_url || '/assets/defaults/site/promo-1.svg';
        const logo = biz.logo_url || '/assets/defaults/categories/shops-stores.svg';
        const ratingBadge = biz.review_count > 0 ? `★ ${biz.avg_rating} (${biz.review_count})` : `★ ${t('verified_badge')}`;

        return `
          <article class="biz-card">
            <div class="biz-cover">
              <img class="cover-img" src="${escapeHtml(cover)}" alt="${escapeHtml(biz.business_name)}" loading="lazy" decoding="async" data-card-lightbox="${biz.id}" data-lightbox-start="${biz.photo1_url ? 1 : biz.photo2_url ? 2 : 1}">
              <img class="biz-logo" src="${escapeHtml(logo)}" alt="${escapeHtml(biz.business_name)}" loading="lazy" decoding="async" data-card-lightbox="${biz.id}" data-lightbox-start="0">
              ${biz.is_featured ? `<span class="featured-badge">✓ ${escapeHtml(t('verified_badge'))}</span>` : ''}
            </div>
            <div class="biz-body">
              <div class="biz-meta">
                <span>${escapeHtml(catLabel)}${subLabel ? ` • ${escapeHtml(subLabel)}` : ''}</span>
                <span>${escapeHtml(ratingBadge)}</span>
              </div>
              <h3 class="biz-title">${escapeHtml(biz.business_name)}</h3>
              <p class="biz-desc">${escapeHtml(biz.description)}</p>
              <div class="biz-location">📍 ${escapeHtml(cardLocParts.join(', '))}</div>
              <div class="biz-actions">
                <a href="tel:${escapeHtml(biz.phone)}" class="btn btn-outline btn-sm">📞 ${escapeHtml(t('btn_call'))}</a>
                <a href="${escapeHtml(biz.whatsapp_url)}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">💬 ${escapeHtml(t('btn_whatsapp'))}</a>
                ${biz.website_url ? `<a href="${escapeHtml(biz.website_url)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">🌐 ${escapeHtml(t('btn_website'))}</a>` : ''}
                <a href="${escapeHtml(biz.google_maps_url)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">🧭 ${escapeHtml(t('btn_directions'))}</a>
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

    container.querySelectorAll('[data-card-lightbox]').forEach((img) => {
      img.addEventListener('click', () => {
        const bizId = Number(img.getAttribute('data-card-lightbox'));
        const startIdx = Number(img.getAttribute('data-lightbox-start')) || 0;
        const matched = businesses.find((b) => b.id === bizId);
        if (matched) openImageLightbox(getBusinessGalleryItems(matched), startIdx);
      });
    });
  }

  function renderPromosAndAds() {
    const adsSec = document.getElementById('ads');
    const promoGrid = document.getElementById('promoGrid');
    const adsGrid = document.getElementById('adsGrid');

    if (adsSec?.hidden) {
      if (promoGrid) promoGrid.innerHTML = '';
      if (adsGrid) adsGrid.innerHTML = '';
    } else {
      const promos = state.siteImages.filter((i) => i.section === 'promo');
      if (promoGrid) {
        promoGrid.innerHTML = promos
          .map(
            (p) => `
      <div class="promo-card">
        ${p.image_url ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(localizedField(p, 'title'))}" loading="lazy" decoding="async">` : ''}
        <div class="promo-card-body">
          <h3 style="margin:0 0 4px;font-size:16px;">${escapeHtml(localizedField(p, 'title'))}</h3>
          <p style="margin:0;color:var(--muted);font-size:13.5px;">${escapeHtml(localizedField(p, 'caption'))}</p>
        </div>
      </div>
    `
          )
          .join('');
      }

      if (adsGrid) {
        if (!state.advertisements.length) {
          adsGrid.innerHTML = '';
        } else {
          adsGrid.innerHTML = state.advertisements
            .map(
              (ad) => `
        <div class="ad-card">
          ${ad.image_url ? `<img src="${escapeHtml(ad.image_url)}" alt="${escapeHtml(ad.title)}" loading="lazy" decoding="async">` : ''}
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
      }
    }

    if (state.adminContact) {
      const adBtn = document.getElementById('contactAdminAdBtn');
      if (adBtn) adBtn.href = state.adminContact.adWhatsAppUrl;

      const contactWa = document.getElementById('contactWaBtn');
      if (contactWa) contactWa.href = state.adminContact.adWhatsAppUrl;
      const contactCall = document.getElementById('contactCallBtn');
      if (contactCall) contactCall.href = `tel:${state.adminContact.phone}`;
      const publicContactEmail = 'atozgroup.lk@gmail.com';
      const contactEmail = document.getElementById('contactEmailBtn');
      if (contactEmail) contactEmail.href = `mailto:${publicContactEmail}`;

      document.getElementById('footerAdminName').textContent = state.adminContact.name;
      const waLink = document.getElementById('footerAdminWa');
      waLink.textContent = state.adminContact.whatsapp;
      waLink.href = state.adminContact.adWhatsAppUrl;
      const emailLink = document.getElementById('footerAdminEmail');
      emailLink.textContent = publicContactEmail;
      emailLink.href = `mailto:${publicContactEmail}`;
    }
  }

  function renderAbout() {
    const aboutItems = state.siteImages.filter((i) => i.section === 'about');
    const gallery = document.getElementById('aboutGallery');
    gallery.innerHTML = aboutItems
      .map(
        (item) => `
      <div class="about-img-card">
        ${item.image_url ? `<img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(localizedField(item, 'title'))}" loading="lazy" decoding="async">` : ''}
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
    const reqId = ++state.directoryRequestSeq;
    state.isSearchActive = hasActiveSearchFilter();
    syncSearchSectionsVisibility(null);
    const grid = document.getElementById('directoryGrid');
    if (!state.isSearchActive) {
      state.directoryBusinesses = [];
      if (grid) {
        grid.innerHTML = state.isSearchPage
          ? `<div class="alert alert-info" style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;"><span>${escapeHtml(t('search_no_active_filters'))}</span><button type="button" class="btn btn-primary btn-sm" id="inlineBrowseCategoriesBtn">${escapeHtml(t('btn_browse_categories'))}</button></div>`
          : '';
        document.getElementById('inlineBrowseCategoriesBtn')?.addEventListener('click', () => {
          state.resetAllFilters?.({ pushHistory: true, scrollTarget: '#categories' });
        });
      }
      return;
    }
    if (grid) {
      grid.innerHTML = `<div class="alert alert-info" style="grid-column:1/-1;">${escapeHtml(t('loading'))}</div>`;
    }
    const params = new URLSearchParams();
    Object.entries(state.filters).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    const rows = await request(`/api/public/businesses?${params.toString()}`);
    if (reqId !== state.directoryRequestSeq) return;
    state.directoryBusinesses = rows;
    updateDirectoryHeader(rows.length);
    renderBusinessCards(rows, 'directoryGrid');
  }

  async function applyRouteFromLocation() {
    if (!isSearchResultsPath()) {
      if (state.isSearchPage || state.isSearchActive || hasActiveSearchFilter()) {
        await state.resetAllFilters?.({ pushHistory: false });
      } else {
        state.isSearchPage = false;
        await loadDirectoryBusinesses();
      }
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const catParam = params.get('categoryId') || params.get('category');
    const subParam = params.get('subcategoryId') || params.get('subcategory');
    const matchedCat = findCategoryMatch(catParam);
    const matchedSub = findSubcategoryMatch(matchedCat, subParam);
    const q = (params.get('q') || '').trim();
    const rawSort = params.get('sort') || 'featured';
    const validSort = ['featured', 'newest', 'rating'].includes(rawSort) ? rawSort : 'featured';

    state.isSearchPage = true;
    state.filters.q = q;
    state.filters.categoryId = matchedCat ? String(matchedCat.id) : catParam && /^\d+$/.test(catParam) ? catParam : '';
    state.filters.subcategoryId = matchedSub ? String(matchedSub.id) : subParam && /^\d+$/.test(subParam) ? subParam : '';
    state.filters.sort = validSort;
    state.filterMode =
      matchedCat && !q && !params.get('province') && !params.get('provinceId') ? 'category' : 'search';

    document.getElementById('filterKeyword').value = q;
    const hdrSearchEl = document.getElementById('hdrSearchInput');
    if (hdrSearchEl) hdrSearchEl.value = q;
    document.getElementById('filterCategory').value = state.filters.categoryId;
    const hdrCat = document.getElementById('hdrCategoryQuick');
    if (hdrCat) hdrCat.value = state.filters.categoryId;
    syncSubcategoryDropdown('filterCategory', 'filterSubcategory', state.filters.subcategoryId);
    document.getElementById('filterSort').value = validSort;
    const resSort = document.getElementById('resultsSortSelect');
    if (resSort) resSort.value = validSort;

    await filterLocationChain?.restoreFromParams(params);
    const rawTownId = params.get('townId');
    if (rawTownId && /^\d+$/.test(rawTownId)) {
      state.filters.townId = rawTownId;
    }
    syncProgressiveFilters();
    renderCategories();
    window.scrollTo({ top: 0, behavior: 'auto' });
    await loadDirectoryBusinesses();
  }

  async function openBusinessDetails(id) {
    openModal('businessDetailModal');
    const body = document.getElementById('detailModalBody');
    body.innerHTML = `<p>${escapeHtml(t('loading'))}</p>`;

    try {
      const biz = await request(`/api/public/businesses/${id}`);
      const detailCatLabel = formatBizCategoriesText(biz);
      const detailSubLabel = formatBizSubcategoriesText(biz);
      document.getElementById('detailBizName').textContent = biz.business_name;
      document.getElementById('detailBizMeta').textContent = `${detailCatLabel}${detailSubLabel ? ` • ${detailSubLabel}` : ''} • ★ ${biz.avg_rating} (${biz.review_count})`;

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

      const galleryItems = getBusinessGalleryItems(biz);
      body.innerHTML = `
        <div class="gallery-row">
          <img class="gallery-logo" src="${escapeHtml(galleryItems[0].url)}" alt="${escapeHtml(t('slot_logo'))}" data-detail-lightbox="0" tabindex="0" role="button" aria-label="${escapeHtml(t('slot_logo'))}">
          <img src="${escapeHtml(galleryItems[1].url)}" alt="${escapeHtml(t('slot_photo1'))}" data-detail-lightbox="1" tabindex="0" role="button" aria-label="${escapeHtml(t('slot_photo1'))}">
          <img src="${escapeHtml(galleryItems[2].url)}" alt="${escapeHtml(t('slot_photo2'))}" data-detail-lightbox="2" tabindex="0" role="button" aria-label="${escapeHtml(t('slot_photo2'))}">
        </div>

        <p style="font-size:15px;margin-top:0;">${escapeHtml(biz.description)}</p>

        <div class="form-grid-2" style="background:var(--surface-2);padding:14px;border-radius:12px;border:1px solid var(--border);font-size:13.5px;margin-bottom:14px;">
          <div><strong>${escapeHtml(t('label_owner'))}:</strong> ${escapeHtml(biz.owner_name)}</div>
          <div><strong>${escapeHtml(t('label_views'))}:</strong> ${biz.views_count}</div>
          <div class="full"><strong>${escapeHtml(t('label_location'))}:</strong> ${escapeHtml([biz.gn_division_en ? localizedField(biz, 'gn_division') : '', biz.town_en, localizedField(biz, 'ds_division'), localizedField(biz, 'district'), localizedField(biz, 'province')].filter(Boolean).join(', '))}</div>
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

        <form id="reviewForm" style="margin-top:16px;background:var(--surface-2);padding:14px;border-radius:12px;border:1px solid var(--border);">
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

      body.querySelectorAll('[data-detail-lightbox]').forEach((img) => {
        const openAt = () => openImageLightbox(galleryItems, Number(img.getAttribute('data-detail-lightbox')) || 0);
        img.addEventListener('click', openAt);
        img.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openAt();
          }
        });
      });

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

  function clearSubcatPreviewObjectUrl() {
    if (state.editingSubcat.objectUrl) {
      URL.revokeObjectURL(state.editingSubcat.objectUrl);
      state.editingSubcat.objectUrl = '';
    }
  }

  function findCategoryAndSub(catId, subId) {
    const cat = state.categories.find((c) => String(c.id) === String(catId));
    const sub = cat?.subcategories?.find((s) => String(s.id) === String(subId));
    return { cat, sub };
  }

  function openSubcategoryImageModal(catId, subId) {
    if (!state.isAdmin) return;
    const { cat, sub } = findCategoryAndSub(catId, subId);
    if (!cat || !sub) return;

    clearSubcatPreviewObjectUrl();
    state.editingSubcat.catId = cat.id;
    state.editingSubcat.subId = sub.id;

    const catName = localizedField(cat, 'name');
    const subName = localizedField(sub, 'name');
    const currentUrl = getSubcategoryImageUrl(cat, sub);
    const hasCustom = Boolean(sub.image_url && !sub.image_url.startsWith('/assets/defaults/subcategories/'));

    document.getElementById('subcatEditMeta').textContent = `${subName} · ${catName}`;
    document.getElementById('subcatCurrentImg').src = currentUrl;
    const previewEl = document.getElementById('subcatNewPreview');
    previewEl.src = currentUrl;
    previewEl.style.opacity = '0.55';
    document.getElementById('subcatPreviewStatus').textContent = 'Select a new image to preview';
    document.getElementById('subcatImageFile').value = '';
    document.getElementById('saveSubcatImgBtn').disabled = true;
    document.getElementById('resetSubcatImgBtn').disabled = !hasCustom;
    document.getElementById('resetSubcatImgBtn').title = hasCustom
      ? 'Remove custom image and restore default'
      : 'Already using default image';
    document.getElementById('subcatResetConfirm').hidden = true;
    showAlert('subcatImageAlert', '', '');
    openModal('subcatImageModal');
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
            <input type="text" id="ownerLoginEmail" class="form-control" placeholder="${escapeHtml(t('owner_identifier_placeholder'))}" autocomplete="username" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('owner_password'))}</label>
            <input type="password" id="ownerLoginPass" class="form-control" autocomplete="current-password" required>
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
            identifier: document.getElementById('ownerLoginEmail').value,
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
    const limits = data.identityLimits || {
      maxCategories: MAX_BIZ_CATEGORIES,
      maxSubcategories: MAX_BIZ_SUBCATEGORIES,
      usedCategoryIds: [],
      usedSubcategoryIds: []
    };

    const bizCards = data.businesses
      .map((b) => {
        const statusText = t(`status_${b.status}`);
        const canUpdate = b.status === 'approved';
        const canEditCats = b.status !== 'rejected' && b.status !== 'suspended';
        const catText = formatBizCategoriesText(b);
        const subText = formatBizSubcategoriesText(b);
        return `
        <div style="border:1px solid var(--border);border-radius:14px;padding:16px;margin-bottom:14px;background:var(--surface-2);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              <strong>${escapeHtml(b.business_name)}</strong>
              <div style="font-size:12.5px;color:var(--muted);margin-top:2px;">${escapeHtml(catText)}${subText ? ` • ${escapeHtml(subText)}` : ''}</div>
            </div>
            <span class="count-pill">${escapeHtml(statusText)}</span>
          </div>
          <div class="gallery-row" style="margin-top:10px;">
            <div>
              <div style="font-size:12px;font-weight:700;margin-bottom:4px;">${escapeHtml(t('slot_logo'))}</div>
              <img class="gallery-logo" src="${escapeHtml(b.logo_url)}" alt="Logo">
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
            canEditCats
              ? `
            <div class="owner-cat-box" data-owner-cat-box="${b.id}">
              <h4>${escapeHtml(t('owner_manage_categories'))}</h4>
              <div class="form-grid-2">
                <div class="form-group">
                  <div class="cat-limit-label-row">
                    <label>${escapeHtml(t('categories_limit_label'))}</label>
                    <span class="cat-limit-counter" id="ownerCatCounter-${b.id}"></span>
                  </div>
                  <div class="cat-picker-row">
                    <select id="ownerCatSelect-${b.id}" class="form-select"></select>
                    <button type="button" id="ownerAddCatBtn-${b.id}" class="btn btn-outline btn-sm">${escapeHtml(t('owner_add_category'))}</button>
                  </div>
                  <div class="selected-tag-list" id="ownerCatTags-${b.id}"></div>
                  <div class="cat-limit-msg" id="ownerCatMsg-${b.id}" hidden></div>
                </div>
                <div class="form-group">
                  <div class="cat-limit-label-row">
                    <label>${escapeHtml(t('subcategories_limit_label'))}</label>
                    <span class="cat-limit-counter" id="ownerSubCounter-${b.id}"></span>
                  </div>
                  <div class="cat-picker-row">
                    <select id="ownerSubSelect-${b.id}" class="form-select"></select>
                    <button type="button" id="ownerAddSubBtn-${b.id}" class="btn btn-outline btn-sm">${escapeHtml(t('owner_add_subcategory'))}</button>
                  </div>
                  <div class="selected-tag-list" id="ownerSubTags-${b.id}"></div>
                  <div class="cat-limit-msg" id="ownerSubMsg-${b.id}" hidden></div>
                </div>
              </div>
              <div style="margin-top:10px;display:flex;justify-content:flex-end;">
                <button type="button" id="ownerSaveCatsBtn-${b.id}" class="btn btn-primary btn-sm">${escapeHtml(t('owner_save_categories'))}</button>
              </div>
            </div>
          `
              : ''
          }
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
          <img src="${escapeHtml(r.new_image_url)}" alt="Requested" style="width:48px;height:48px;object-fit:contain;object-position:center;border-radius:8px;border:1px solid var(--border);background:#ffffff;padding:2px;display:block;flex-shrink:0;">
          <span class="count-pill">${escapeHtml(t(`status_${r.status}`))}</span>
        </div>
      </div>
    `
      )
      .join('');

    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <strong>${escapeHtml(data.ownerDisplay || data.ownerEmail)}</strong>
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

    data.businesses.forEach((b) => {
      const box = container.querySelector(`[data-owner-cat-box="${b.id}"]`);
      if (!box) return;
      const ownCats = Array.isArray(b.category_ids) && b.category_ids.length ? b.category_ids : b.category_id ? [b.category_id] : [];
      const ownSubs = Array.isArray(b.subcategory_ids) && b.subcategory_ids.length ? b.subcategory_ids : b.subcategory_id ? [b.subcategory_id] : [];
      const externalUsedCatIds = (limits.usedCategoryIds || []).filter((id) => !ownCats.includes(id));
      const externalUsedSubIds = (limits.usedSubcategoryIds || []).filter((id) => !ownSubs.includes(id));

      const ctrl = createCategoryLimitController({
        catSelectEl: document.getElementById(`ownerCatSelect-${b.id}`),
        addCatBtnEl: document.getElementById(`ownerAddCatBtn-${b.id}`),
        catCounterEl: document.getElementById(`ownerCatCounter-${b.id}`),
        catTagsEl: document.getElementById(`ownerCatTags-${b.id}`),
        catMsgEl: document.getElementById(`ownerCatMsg-${b.id}`),
        subSelectEl: document.getElementById(`ownerSubSelect-${b.id}`),
        addSubBtnEl: document.getElementById(`ownerAddSubBtn-${b.id}`),
        subCounterEl: document.getElementById(`ownerSubCounter-${b.id}`),
        subTagsEl: document.getElementById(`ownerSubTags-${b.id}`),
        subMsgEl: document.getElementById(`ownerSubMsg-${b.id}`),
        initialCategoryIds: ownCats,
        initialSubcategoryIds: ownSubs,
        externalUsedCatIds,
        externalUsedSubIds
      });

      document.getElementById(`ownerSaveCatsBtn-${b.id}`)?.addEventListener('click', async () => {
        const nextCats = ctrl.getCategoryIds();
        const nextSubs = ctrl.getSubcategoryIds();
        if (nextCats.length === 0) {
          showAlert('ownerPortalAlert', 'error', t('cat_required_msg'));
          return;
        }
        try {
          await request(`/api/owner/businesses/${b.id}/categories`, {
            method: 'PUT',
            body: JSON.stringify({ category_ids: nextCats, subcategory_ids: nextSubs })
          });
          await loadOwnerPortal();
          showAlert('ownerPortalAlert', 'success', t('owner_categories_saved'));
        } catch (err) {
          showAlert('ownerPortalAlert', 'error', translateError(err));
        }
      });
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
    filterLocationChain = createLocationChain({
      provinceId: 'filterProvince',
      districtId: 'filterDistrict',
      dsDivisionId: 'filterDsDivision',
      gnDivisionId: 'filterGnDivision',
      mirrorProvinceId: 'hdrProvinceQuick',
      placeholders: {
        provinceEmpty: 'filter_all_provinces',
        districtLocked: 'select_province_first',
        districtEmpty: 'select_district',
        dsLocked: 'select_district_first',
        dsEmpty: 'select_ds_division',
        gnLocked: 'select_ds_first',
        gnEmpty: 'filter_all_gn_divisions'
      },
      onSync: ({ provinceId, districtId, dsDivisionId, gnDivisionId }) => {
        state.filters.provinceId = provinceId;
        state.filters.districtId = districtId;
        state.filters.dsDivisionId = dsDivisionId;
        state.filters.gnDivisionId = gnDivisionId;
      }
    });

    regLocationChain = createLocationChain({
      provinceId: 'regProvince',
      districtId: 'regDistrict',
      dsDivisionId: 'regDsDivision',
      townId: 'regTown',
      gnDivisionId: 'regGnDivision',
      placeholders: {
        gnLocked: 'select_gn_division',
        gnEmpty: 'select_gn_division'
      }
    });

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modalId = btn.getAttribute('data-close-modal');
        if (modalId === 'subcatImageModal') clearSubcatPreviewObjectUrl();
        closeModal(modalId);
      });
    });

    const subcatFileInput = document.getElementById('subcatImageFile');
    subcatFileInput?.addEventListener('change', () => {
      showAlert('subcatImageAlert', '', '');
      document.getElementById('subcatResetConfirm').hidden = true;
      const file = subcatFileInput.files?.[0];
      const { cat, sub } = findCategoryAndSub(state.editingSubcat.catId, state.editingSubcat.subId);
      const fallbackUrl = cat && sub ? getSubcategoryImageUrl(cat, sub) : '';
      const previewEl = document.getElementById('subcatNewPreview');
      const saveBtn = document.getElementById('saveSubcatImgBtn');
      const statusEl = document.getElementById('subcatPreviewStatus');

      if (!file) {
        clearSubcatPreviewObjectUrl();
        previewEl.src = fallbackUrl;
        previewEl.style.opacity = '0.55';
        statusEl.textContent = 'Select a new image to preview';
        saveBtn.disabled = true;
        return;
      }

      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        clearSubcatPreviewObjectUrl();
        subcatFileInput.value = '';
        previewEl.src = fallbackUrl;
        previewEl.style.opacity = '0.55';
        statusEl.textContent = 'Invalid file format';
        saveBtn.disabled = true;
        showAlert('subcatImageAlert', 'error', 'Only JPG, PNG, and WEBP images are allowed.');
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        clearSubcatPreviewObjectUrl();
        subcatFileInput.value = '';
        previewEl.src = fallbackUrl;
        previewEl.style.opacity = '0.55';
        statusEl.textContent = 'File exceeds 5 MB limit';
        saveBtn.disabled = true;
        showAlert('subcatImageAlert', 'error', 'Image must be smaller than 5 MB.');
        return;
      }

      clearSubcatPreviewObjectUrl();
      state.editingSubcat.objectUrl = URL.createObjectURL(file);
      previewEl.src = state.editingSubcat.objectUrl;
      previewEl.style.opacity = '1';
      statusEl.textContent = file.name;
      saveBtn.disabled = false;
    });

    document.getElementById('subcatImageForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.isAdmin) return;
      const { sub } = findCategoryAndSub(state.editingSubcat.catId, state.editingSubcat.subId);
      const file = subcatFileInput?.files?.[0];
      if (!sub || !file) {
        showAlert('subcatImageAlert', 'error', 'Please select a valid image first.');
        return;
      }

      const saveBtn = document.getElementById('saveSubcatImgBtn');
      saveBtn.disabled = true;
      try {
        const fd = new FormData();
        fd.append('image', file);
        const res = await request(`/api/admin/subcategories/${sub.id}`, {
          method: 'PUT',
          body: fd
        });
        sub.image_url = res.image_url || sub.image_url;
        renderCategories();
        clearSubcatPreviewObjectUrl();
        closeModal('subcatImageModal');
      } catch (err) {
        showAlert('subcatImageAlert', 'error', translateError(err));
        saveBtn.disabled = false;
      }
    });

    document.getElementById('resetSubcatImgBtn')?.addEventListener('click', () => {
      if (!state.isAdmin) return;
      const { sub } = findCategoryAndSub(state.editingSubcat.catId, state.editingSubcat.subId);
      if (!sub) return;
      const subName = localizedField(sub, 'name');
      document.getElementById('subcatResetConfirmText').textContent = `Restore the default image for ${subName}?`;
      document.getElementById('subcatResetConfirm').hidden = false;
    });

    document.getElementById('cancelResetSubcatImgBtn')?.addEventListener('click', () => {
      document.getElementById('subcatResetConfirm').hidden = true;
    });

    document.getElementById('confirmResetSubcatImgBtn')?.addEventListener('click', async () => {
      if (!state.isAdmin) return;
      const { sub } = findCategoryAndSub(state.editingSubcat.catId, state.editingSubcat.subId);
      if (!sub) return;
      const confirmBtn = document.getElementById('confirmResetSubcatImgBtn');
      confirmBtn.disabled = true;
      try {
        await request(`/api/admin/subcategories/${sub.id}/image`, { method: 'DELETE' });
        sub.image_url = '';
        renderCategories();
        clearSubcatPreviewObjectUrl();
        closeModal('subcatImageModal');
      } catch (err) {
        showAlert('subcatImageAlert', 'error', translateError(err));
      } finally {
        confirmBtn.disabled = false;
      }
    });

    document.getElementById('lightboxCloseBtn')?.addEventListener('click', closeImageLightbox);
    document.getElementById('lightboxPrevBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stepImageLightbox(-1);
    });
    document.getElementById('lightboxNextBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stepImageLightbox(1);
    });
    document.getElementById('imageLightbox')?.addEventListener('click', (e) => {
      if (e.target.id === 'imageLightbox' || e.target.id === 'lightboxStage' || e.target.id === 'lightboxImgWrap') {
        closeImageLightbox();
      }
    });
    document.addEventListener('keydown', (e) => {
      const box = document.getElementById('imageLightbox');
      if (!box || !box.classList.contains('open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeImageLightbox();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepImageLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepImageLightbox(1);
      }
    });

    const openReg = () => {
      showAlert('regAlert', '', '');
      openModal('registerModal');
    };
    const openOwner = () => {
      openModal('ownerPortalModal');
      loadOwnerPortal();
    };

    document.getElementById('openRegisterBtn')?.addEventListener('click', openReg);
    document.getElementById('heroRegisterBtn')?.addEventListener('click', openReg);
    document.getElementById('registerSectionCtaBtn')?.addEventListener('click', openReg);
    document.getElementById('footerRegisterBtn')?.addEventListener('click', openReg);

    document.getElementById('footerPrivacyBtn')?.addEventListener('click', () => {
      document.getElementById('policyModalTitle').textContent = t('footer_privacy');
      document.getElementById('policyModalBody').textContent = t('privacy_body');
      openModal('policyModal');
    });

    document.getElementById('footerTermsBtn')?.addEventListener('click', () => {
      document.getElementById('policyModalTitle').textContent = t('footer_terms');
      document.getElementById('policyModalBody').textContent = t('terms_body');
      openModal('policyModal');
    });

    document.getElementById('openOwnerPortalBtn')?.addEventListener('click', openOwner);
    document.getElementById('hdrSignInBtn')?.addEventListener('click', openOwner);

    document.getElementById('pillarFindBtn')?.addEventListener('click', () => {
      document.getElementById('find-near-you')?.scrollIntoView({ behavior: 'smooth' });
    });
    document.getElementById('pillarGrowBtn')?.addEventListener('click', () => {
      document.getElementById('ads')?.scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('mobileNavToggle')?.addEventListener('click', (e) => {
      const nav = document.getElementById('mainNavLinks');
      const isOpen = nav.classList.toggle('open');
      e.currentTarget.setAttribute('aria-expanded', String(isOpen));
    });

    document.getElementById('navAgriTourismLink')?.addEventListener('click', (e) => {
      const agriCat = state.categories.find(
        (c) => c.slug === 'agricultural-equipment' || /agri/i.test(c.name_en || '')
      );
      if (agriCat) {
        e.preventDefault();
        selectCategoryFilter(agriCat.id, '');
      }
      document.getElementById('mainNavLinks')?.classList.remove('open');
      document.getElementById('mobileNavToggle')?.setAttribute('aria-expanded', 'false');
    });

    document.getElementById('mainNavLinks')?.querySelectorAll('a:not(#navAgriTourismLink)').forEach((link) => {
      link.addEventListener('click', () => {
        document.getElementById('mainNavLinks')?.classList.remove('open');
        document.getElementById('mobileNavToggle')?.setAttribute('aria-expanded', 'false');
      });
    });

    document.querySelectorAll('a[href="#directory"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        if (state.isSearchPage || state.isSearchActive) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById('find-near-you')?.scrollIntoView({ behavior: 'smooth' });
          document.getElementById('filterCategory')?.focus({ preventScroll: true });
        }
      });
    });

    document.querySelectorAll('a[href="#top"], a[href="#categories"]:not(#navAgriTourismLink), a[href="#ads"], a[href="#about"], a[href="#contact"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        const targetHash = link.getAttribute('href');
        const resolvedTarget =
          targetHash === '#categories' ? '#find-near-you' : targetHash === '#ads' ? '#contact' : targetHash;
        if (!state.isSearchPage && !state.isSearchActive) {
          if (targetHash === '#categories' || targetHash === '#ads') {
            e.preventDefault();
            document.querySelector(resolvedTarget)?.scrollIntoView({ behavior: 'smooth' });
            if (targetHash === '#categories') {
              document.getElementById('filterCategory')?.focus({ preventScroll: true });
            }
          }
          return;
        }
        e.preventDefault();
        state.resetAllFilters?.({
          pushHistory: true,
          scrollTarget: resolvedTarget && resolvedTarget !== '#top' ? resolvedTarget : ''
        });
      });
    });

    document.getElementById('hdrProvinceQuick')?.addEventListener('change', async (e) => {
      state.filterMode = 'search';
      state.isSearchPage = true;
      await filterLocationChain?.setProvince(e.target.value);
      syncSearchResultsUrl();
      window.scrollTo({ top: 0, behavior: 'auto' });
      await loadDirectoryBusinesses();
    });

    document.getElementById('headerSearchForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = document.getElementById('hdrSearchInput').value.trim();
      const catId = document.getElementById('hdrCategoryQuick').value;
      state.filterMode = 'search';
      state.isSearchPage = true;
      state.filters.q = q;
      state.filters.categoryId = catId;
      state.filters.subcategoryId = '';
      document.getElementById('filterKeyword').value = q;
      document.getElementById('filterCategory').value = catId;
      syncSubcategoryDropdown('filterCategory', 'filterSubcategory');
      renderCategories();
      syncSearchResultsUrl();
      window.scrollTo({ top: 0, behavior: 'auto' });
      await loadDirectoryBusinesses();
    });

    // Dependent category filter
    document.getElementById('filterCategory').addEventListener('change', (e) => {
      state.filters.categoryId = e.target.value;
      state.filters.subcategoryId = '';
      const hdrCat = document.getElementById('hdrCategoryQuick');
      if (hdrCat) hdrCat.value = e.target.value;
      syncSubcategoryDropdown('filterCategory', 'filterSubcategory');
    });

    document.getElementById('filterSubcategory')?.addEventListener('change', (e) => {
      state.filters.subcategoryId = e.target.value;
    });

    document.getElementById('searchForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      state.filterMode = 'search';
      state.filters.q = document.getElementById('filterKeyword').value.trim();
      state.filters.categoryId = document.getElementById('filterCategory').value;
      state.filters.subcategoryId = document.getElementById('filterSubcategory').value;
      state.filters.provinceId = document.getElementById('filterProvince').value;
      state.filters.districtId = document.getElementById('filterDistrict').value;
      state.filters.dsDivisionId = document.getElementById('filterDsDivision').value;
      state.filters.townId = '';
      state.filters.gnDivisionId = document.getElementById('filterGnDivision').value;
      state.filters.sort = document.getElementById('filterSort').value;
      const hdrSearchEl = document.getElementById('hdrSearchInput');
      if (hdrSearchEl) hdrSearchEl.value = state.filters.q;
      const hdrCat = document.getElementById('hdrCategoryQuick');
      if (hdrCat) hdrCat.value = state.filters.categoryId;
      state.isSearchPage = true;
      renderCategories();
      syncSearchResultsUrl();
      window.scrollTo({ top: 0, behavior: 'auto' });
      await loadDirectoryBusinesses();
      const headEl = document.getElementById('directoryHeading');
      if (headEl) {
        headEl.setAttribute('tabindex', '-1');
        headEl.focus({ preventScroll: true });
      }
    });

    const resetAllFilters = async ({ pushHistory = true, scrollTarget = '' } = {}) => {
      state.filterMode = 'none';
      state.isSearchPage = false;
      state.filters = {
        q: '',
        categoryId: '',
        subcategoryId: '',
        provinceId: '',
        districtId: '',
        dsDivisionId: '',
        townId: '',
        gnDivisionId: '',
        sort: 'featured'
      };
      document.getElementById('filterKeyword').value = '';
      const hdrSearchResetEl = document.getElementById('hdrSearchInput');
      if (hdrSearchResetEl) hdrSearchResetEl.value = '';
      document.getElementById('filterCategory').value = '';
      const hdrCat = document.getElementById('hdrCategoryQuick');
      if (hdrCat) hdrCat.value = '';
      syncSubcategoryDropdown('filterCategory', 'filterSubcategory');
      filterLocationChain?.reset();
      document.getElementById('filterSort').value = 'featured';
      const resSort = document.getElementById('resultsSortSelect');
      if (resSort) resSort.value = 'featured';
      syncProgressiveFilters();
      if (pushHistory && (window.location.pathname !== '/' || window.location.search)) {
        window.history.pushState({ view: 'home' }, '', '/');
      }
      renderCategories();
      await loadDirectoryBusinesses();
      if (scrollTarget) {
        document.querySelector(scrollTarget)?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };

    state.resetAllFilters = resetAllFilters;
    document.getElementById('resetFiltersBtn').addEventListener('click', () => resetAllFilters({ pushHistory: true }));
    document.getElementById('clearFiltersQuickBtn').addEventListener('click', () => resetAllFilters({ pushHistory: true }));
    document.getElementById('backToHomeBtn')?.addEventListener('click', (e) => {
      e.preventDefault();
      resetAllFilters({ pushHistory: true });
    });
    document.getElementById('browseCategoriesBtn')?.addEventListener('click', () => {
      resetAllFilters({ pushHistory: true, scrollTarget: '#find-near-you' });
    });
    document.getElementById('resultsSortSelect')?.addEventListener('change', async (e) => {
      const nextSort = e.target.value || 'featured';
      state.filters.sort = nextSort;
      const filterSortEl = document.getElementById('filterSort');
      if (filterSortEl) filterSortEl.value = nextSort;
      if (state.isSearchPage) syncSearchResultsUrl({ replace: true });
      await loadDirectoryBusinesses();
    });
    window.addEventListener('popstate', () => {
      applyRouteFromLocation();
    });

    // Registration previews & multi-category limit submission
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
      const catIds = regCatController ? regCatController.getCategoryIds() : [];
      const subIds = regCatController ? regCatController.getSubcategoryIds() : [];

      if (catIds.length === 0) {
        showAlert('regAlert', 'error', t('cat_required_msg'));
        return;
      }
      if (catIds.length > MAX_BIZ_CATEGORIES) {
        showAlert('regAlert', 'error', t('max_categories_msg'));
        return;
      }
      if (subIds.length > MAX_BIZ_SUBCATEGORIES) {
        showAlert('regAlert', 'error', t('max_subcategories_msg'));
        return;
      }

      const fd = new FormData(form);
      fd.set('category_id', String(catIds[0]));
      fd.set('category_ids', JSON.stringify(catIds));
      fd.set('subcategory_id', subIds.length ? String(subIds[0]) : '');
      fd.set('subcategory_ids', JSON.stringify(subIds));

      try {
        await request('/api/public/businesses/register', { method: 'POST', body: fd });
        form.reset();
        regCatController?.reset();
        regLocationChain?.reset();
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

  function isStandalonePwa() {
    return (
      Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true
    );
  }

  function isIosSafariBrowser() {
    const ua = window.navigator.userAgent || '';
    const isIosDevice =
      /iP(hone|ad|od)/i.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const isSafariEngine = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
    return isIosDevice && isSafariEngine;
  }

  function initPwa() {
    if ('serviceWorker' in navigator) {
      const registerSw = () => {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
          console.warn('Service worker registration failed:', err);
        });
      };
      if (document.readyState === 'complete') {
        registerSw();
      } else {
        window.addEventListener('load', registerSw, { once: true });
      }
    }

    const installBtns = [
      document.getElementById('heroInstallAppBtn'),
      document.getElementById('footerInstallAppBtn')
    ].filter(Boolean);

    if (!installBtns.length) return;

    let deferredPrompt = null;
    const iosFallback = isIosSafariBrowser();

    function syncInstallButtons() {
      const canShow = !isStandalonePwa() && (Boolean(deferredPrompt) || iosFallback);
      installBtns.forEach((btn) => {
        btn.hidden = !canShow;
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      syncInstallButtons();
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      syncInstallButtons();
    });

    installBtns.forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (deferredPrompt) {
          const promptEvent = deferredPrompt;
          deferredPrompt = null;
          syncInstallButtons();
          try {
            await promptEvent.prompt();
            await promptEvent.userChoice;
          } catch (_err) {
            // User dismissed or prompt unavailable
          }
          syncInstallButtons();
        } else if (iosFallback) {
          openModal('pwaInstallModal');
        }
      });
    });

    syncInstallButtons();
  }

  async function init() {
    if (isSearchResultsPath()) {
      state.isSearchPage = true;
      document.body.classList.add('search-results-view');
    }
    apply();
    setupEvents();
    initPwa();

    const boot = await request('/api/public/bootstrap');
    state.isAdmin = Boolean(boot.isAdmin);
    state.categories = boot.categories;
    state.provinces = boot.provinces;
    state.siteImages = boot.siteImages;
    state.advertisements = boot.advertisements;
    state.featuredBusinesses = boot.featuredBusinesses;
    state.adminContact = boot.adminContact;

    populateCategoryDropdowns();
    filterLocationChain?.reset();
    regLocationChain?.reset();
    populateProvinceDropdowns();
    syncProgressiveFilters();

    renderHero();
    renderCategories();
    renderPromosAndAds();
    renderAbout();
    await applyRouteFromLocation();

    onChange(() => {
      populateCategoryDropdowns();
      populateProvinceDropdowns();
      syncProgressiveFilters();
      renderHero();
      renderCategories();
      if (state.isSearchActive) renderBusinessCards(state.directoryBusinesses, 'directoryGrid');
      renderPromosAndAds();
      renderAbout();
      syncSearchSectionsVisibility(state.directoryBusinesses.length);
      if (state.ownerData) renderOwnerPortalLoggedIn(state.ownerData);
    });
  }

  init().catch((err) => {
    console.error('Initialization failed:', err);
  });
})();

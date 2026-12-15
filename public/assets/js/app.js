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
      sort: 'featured'
    },
    ownerData: null,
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
    selectEl.innerHTML = `<option value="">${escapeHtml(t(placeholderKey))}</option>`;
    for (const row of selectEl._locRows) {
      const opt = document.createElement('option');
      opt.value = row.id;
      opt.textContent = labelFn ? labelFn(row) : row.name_en;
      selectEl.appendChild(opt);
    }
    const targetVal = preserveValue ? String(preserveValue) : '';
    const hasMatch = targetVal && selectEl._locRows.some((r) => String(r.id) === targetVal);
    selectEl.value = hasMatch ? targetVal : '';
    selectEl.disabled = selectEl._locRows.length === 0;
  }

  async function loadDependentSelect(url, selectEl, placeholderKey, labelFn) {
    const token = (Number(selectEl.dataset.locToken) || 0) + 1;
    resetSelectElement(selectEl, placeholderKey);
    selectEl.dataset.locToken = String(token);
    const rows = await request(url);
    if (selectEl.dataset.locToken !== String(token)) return [];
    renderSelectOptions(selectEl, rows, placeholderKey, labelFn);
    return rows;
  }

  function createLocationChain({ provinceId, districtId, dsDivisionId, townId, mirrorProvinceId, onSync }) {
    const provEl = document.getElementById(provinceId);
    const distEl = document.getElementById(districtId);
    const dsEl = document.getElementById(dsDivisionId);
    const townEl = document.getElementById(townId);
    const mirrorEl = mirrorProvinceId ? document.getElementById(mirrorProvinceId) : null;

    const emitSync = () => {
      if (onSync) {
        onSync({
          provinceId: provEl?.value || '',
          districtId: distEl?.value || '',
          dsDivisionId: dsEl?.value || '',
          townId: townEl?.value || ''
        });
      }
    };

    const populateProvinces = (forcedValue) => {
      const currentVal = forcedValue !== undefined ? String(forcedValue) : provEl?.value || '';
      if (provEl) {
        provEl.innerHTML = `<option value="">${escapeHtml(t('select_province'))}</option>`;
        for (const prov of state.provinces) {
          provEl.appendChild(new Option(localizedField(prov, 'name'), prov.id));
        }
        const hasMatch = currentVal && state.provinces.some((p) => String(p.id) === currentVal);
        provEl.value = hasMatch ? currentVal : '';
      }
      if (mirrorEl) {
        mirrorEl.innerHTML = `<option value="">${escapeHtml(t('hdr_location_label'))} (${escapeHtml(t('hdr_location_sub'))})</option>`;
        for (const prov of state.provinces) {
          mirrorEl.appendChild(new Option(localizedField(prov, 'name'), prov.id));
        }
        mirrorEl.value = provEl?.value || '';
      }
    };

    const refreshLanguage = (forcedProvinceValue) => {
      populateProvinces(forcedProvinceValue);
      const refreshLevel = (el, key, labelFn) => {
        if (!el) return;
        const rows = el._locRows || [];
        if (rows.length > 0 && !el.disabled) {
          renderSelectOptions(el, rows, key, labelFn, el.value);
        } else {
          resetSelectElement(el, key);
        }
      };
      refreshLevel(distEl, 'select_district', (d) => localizedField(d, 'name'));
      refreshLevel(dsEl, 'select_ds_division', (ds) => localizedField(ds, 'name'));
      refreshLevel(townEl, 'select_town', (tw) => localizedField(tw, 'name'));
    };

    const setProvince = async (val) => {
      const provVal = val ? String(val) : '';
      if (provEl) provEl.value = provVal;
      if (mirrorEl) mirrorEl.value = provVal;
      resetSelectElement(distEl, 'select_district');
      resetSelectElement(dsEl, 'select_ds_division');
      resetSelectElement(townEl, 'select_town');
      emitSync();
      if (!provVal) return;
      await loadDependentSelect(
        `/api/public/locations/districts?provinceId=${encodeURIComponent(provVal)}`,
        distEl,
        'select_district',
        (d) => localizedField(d, 'name')
      );
    };

    const setDistrict = async (val) => {
      const distVal = val ? String(val) : '';
      resetSelectElement(dsEl, 'select_ds_division');
      resetSelectElement(townEl, 'select_town');
      emitSync();
      if (!distVal) return;
      await loadDependentSelect(
        `/api/public/locations/ds-divisions?districtId=${encodeURIComponent(distVal)}`,
        dsEl,
        'select_ds_division',
        (ds) => localizedField(ds, 'name')
      );
    };

    const setDsDivision = async (val) => {
      const dsVal = val ? String(val) : '';
      resetSelectElement(townEl, 'select_town');
      emitSync();
      if (!dsVal) return;
      await loadDependentSelect(
        `/api/public/locations/towns?dsDivisionId=${encodeURIComponent(dsVal)}`,
        townEl,
        'select_town',
        (tw) => localizedField(tw, 'name')
      );
    };

    const reset = () => {
      if (provEl) provEl.value = '';
      if (mirrorEl) mirrorEl.value = '';
      resetSelectElement(distEl, 'select_district');
      resetSelectElement(dsEl, 'select_ds_division');
      resetSelectElement(townEl, 'select_town');
      emitSync();
    };

    provEl?.addEventListener('change', (e) => setProvince(e.target.value));
    distEl?.addEventListener('change', (e) => setDistrict(e.target.value));
    dsEl?.addEventListener('change', (e) => setDsDivision(e.target.value));
    townEl?.addEventListener('change', () => emitSync());

    return { populateProvinces, refreshLanguage, setProvince, reset };
  }

  let filterLocationChain = null;
  let regLocationChain = null;

  function populateCategoryDropdowns() {
    const filterCat = document.getElementById('filterCategory');
    const regCat = document.getElementById('regCategory');
    const hdrCat = document.getElementById('hdrCategoryQuick');
    const currentFilterCat = state.filters.categoryId;
    const currentRegCat = regCat.value;

    filterCat.innerHTML = `<option value="">${escapeHtml(t('filter_all_categories'))}</option>`;
    regCat.innerHTML = `<option value="">${escapeHtml(t('filter_all_categories'))}</option>`;
    if (hdrCat) hdrCat.innerHTML = `<option value="">${escapeHtml(t('filter_all_categories'))}</option>`;

    for (const cat of state.categories) {
      const label = localizedField(cat, 'name');
      filterCat.appendChild(new Option(label, cat.id));
      regCat.appendChild(new Option(label, cat.id));
      if (hdrCat) hdrCat.appendChild(new Option(label, cat.id));
    }

    filterCat.value = currentFilterCat || '';
    if (hdrCat) hdrCat.value = currentFilterCat || '';
    regCat.value = currentRegCat || '';
    syncSubcategoryDropdown('filterCategory', 'filterSubcategory', state.filters.subcategoryId);
    syncSubcategoryDropdown('regCategory', 'regSubcategory', document.getElementById('regSubcategory')?.value || '');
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
              (h) => `
            <div class="hero-carousel-slide">
              ${h.image_url ? `<img src="${escapeHtml(h.image_url)}" alt="${escapeHtml(localizedField(h, 'title') || 'AtoZlk Market Place')}" draggable="false">` : ''}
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
    let dragMode = '';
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

    // Mouse drag support
    carouselEl.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('.hero-carousel-btn, .hero-carousel-dot')) return;
      isDragging = true;
      dragMode = 'mouse';
      startX = e.clientX;
      dragDeltaX = 0;
      trackEl.classList.add('is-dragging');
    });

    state.heroMouseMoveHandler = (e) => {
      if (!isDragging || dragMode !== 'mouse') return;
      dragDeltaX = e.clientX - startX;
      applySlidePosition(dragDeltaX);
    };
    window.addEventListener('mousemove', state.heroMouseMoveHandler);

    state.heroMouseUpHandler = () => {
      if (!isDragging || dragMode !== 'mouse') return;
      isDragging = false;
      dragMode = '';
      trackEl.classList.remove('is-dragging');
      const threshold = Math.min(50, (carouselEl.clientWidth || 400) * 0.14);
      if (dragDeltaX <= -threshold) {
        goToSlide(state.selectedHeroIdx + 1, true);
      } else if (dragDeltaX >= threshold) {
        goToSlide(state.selectedHeroIdx - 1, true);
      } else {
        applySlidePosition(0);
      }
      dragDeltaX = 0;
    };
    window.addEventListener('mouseup', state.heroMouseUpHandler);

    // Touch swipe support
    carouselEl.addEventListener(
      'touchstart',
      (e) => {
        if (!e.touches || e.touches.length !== 1) return;
        if (e.target.closest('.hero-carousel-btn, .hero-carousel-dot')) return;
        isDragging = true;
        dragMode = 'touch';
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        dragDeltaX = 0;
        trackEl.classList.add('is-dragging');
      },
      { passive: true }
    );

    carouselEl.addEventListener(
      'touchmove',
      (e) => {
        if (!isDragging || dragMode !== 'touch' || !e.touches || !e.touches.length) return;
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dx) < 12) return;
        dragDeltaX = dx;
        applySlidePosition(dragDeltaX);
      },
      { passive: true }
    );

    const endTouchDrag = () => {
      if (!isDragging || dragMode !== 'touch') return;
      isDragging = false;
      dragMode = '';
      trackEl.classList.remove('is-dragging');
      const threshold = Math.min(45, (carouselEl.clientWidth || 320) * 0.14);
      if (dragDeltaX <= -threshold) {
        goToSlide(state.selectedHeroIdx + 1, true);
      } else if (dragDeltaX >= threshold) {
        goToSlide(state.selectedHeroIdx - 1, true);
      } else {
        applySlidePosition(0);
      }
      dragDeltaX = 0;
    };

    carouselEl.addEventListener('touchend', endTouchDrag, { passive: true });
    carouselEl.addEventListener('touchcancel', endTouchDrag, { passive: true });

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
          <div class="category-card ${activeCat ? 'active' : ''}" data-select-cat="${cat.id}" role="button" tabindex="0" aria-pressed="${activeCat ? 'true' : 'false'}">
            ${cat.image_url ? `<img class="category-thumb" src="${escapeHtml(cat.image_url)}" alt="${escapeHtml(catName)}">` : `<div class="category-thumb" style="display:grid;place-items:center;font-weight:800;color:var(--primary);">${escapeHtml(catName)}</div>`}
            <div class="category-body">
              <div class="category-title-row">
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
        selectCategoryFilter(el.getAttribute('data-select-cat'), '');
      });
      el.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === el) {
          e.preventDefault();
          selectCategoryFilter(el.getAttribute('data-select-cat'), '');
        }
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
    state.filters.categoryId = catId ? String(catId) : '';
    state.filters.subcategoryId = subId ? String(subId) : '';
    document.getElementById('filterCategory').value = state.filters.categoryId;
    const hdrCat = document.getElementById('hdrCategoryQuick');
    if (hdrCat) hdrCat.value = state.filters.categoryId;
    syncSubcategoryDropdown('filterCategory', 'filterSubcategory', state.filters.subcategoryId);
    renderCategories();
    loadDirectoryBusinesses();
    document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth' });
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
      f.townId
    );
  }

  function getSelectedLocationLabels() {
    const raw = ['filterProvince', 'filterDistrict', 'filterDsDivision', 'filterTown']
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
    const badgeEl = document.getElementById('directoryResultsBadge');
    const headingEl = document.getElementById('directoryHeading');
    const subheadingEl = document.getElementById('directorySubheading');
    const clearBtn = document.getElementById('clearFiltersQuickBtn');
    if (clearBtn) clearBtn.textContent = t('btn_clear_filters');
    if (directorySec) directorySec.classList.toggle('search-results-active', state.isSearchActive);
    if (badgeEl) {
      badgeEl.hidden = !state.isSearchActive;
      badgeEl.textContent = t('search_results_badge');
    }

    if (!state.isSearchActive) {
      if (headingEl) headingEl.textContent = t('section_directory');
      if (subheadingEl) subheadingEl.textContent = t('section_directory_sub');
      return;
    }

    const cat = state.categories.find((c) => String(c.id) === String(state.filters.categoryId));
    const sub = cat?.subcategories?.find((s) => String(s.id) === String(state.filters.subcategoryId));
    const catName = cat ? localizedField(cat, 'name') : '';
    const subName = sub ? localizedField(sub, 'name') : '';
    const locLabels = getSelectedLocationLabels();
    const deepestLoc = locLabels.length ? locLabels[locLabels.length - 1] : '';

    if (headingEl) {
      headingEl.textContent = formatResultsHeading(catName, subName, deepestLoc);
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
      }
      subheadingEl.textContent = parts.length ? parts.join(' • ') : t('section_directory_sub');
    }
  }

  function syncSearchSectionsVisibility(resultCount = null) {
    if (!state.isSearchActive) state.filterMode = 'none';
    const categoriesSec = document.getElementById('categories');
    const featuredSec = document.getElementById('featured');
    const adsSec = document.getElementById('ads');
    if (categoriesSec) {
      categoriesSec.style.display = state.isSearchActive && state.filterMode === 'search' ? 'none' : '';
    }
    if (featuredSec) featuredSec.style.display = state.isSearchActive ? 'none' : '';
    if (adsSec) adsSec.style.display = state.isSearchActive ? 'none' : '';
    updateDirectoryHeader(resultCount);
  }

  function renderBusinessCards(businesses, containerId, emptyKey = 'no_businesses_found') {
    const container = document.getElementById(containerId);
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
        const catLabel = localizedField(biz, 'category');
        const subLabel = localizedField(biz, 'subcategory');
        const districtLabel = localizedField(biz, 'district');
        const cover = biz.featured_image_url || biz.photo1_url || biz.photo2_url || '/assets/defaults/site/promo-1.svg';
        const logo = biz.logo_url || '/assets/defaults/categories/shops-stores.svg';
        const ratingBadge = biz.review_count > 0 ? `★ ${biz.avg_rating} (${biz.review_count})` : `★ ${t('verified_badge')}`;

        return `
          <article class="biz-card">
            <div class="biz-cover">
              <img class="cover-img" src="${escapeHtml(cover)}" alt="${escapeHtml(biz.business_name)}" data-card-lightbox="${biz.id}" data-lightbox-start="${biz.photo1_url ? 1 : biz.photo2_url ? 2 : 1}">
              <img class="biz-logo" src="${escapeHtml(logo)}" alt="${escapeHtml(biz.business_name)}" data-card-lightbox="${biz.id}" data-lightbox-start="0">
              ${biz.is_featured ? `<span class="featured-badge">✓ ${escapeHtml(t('verified_badge'))}</span>` : ''}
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
    const promos = state.siteImages.filter((i) => i.section === 'promo');
    const promoGrid = document.getElementById('promoGrid');
    promoGrid.innerHTML = promos
      .map(
        (p) => `
      <div class="promo-card">
        ${p.image_url ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(localizedField(p, 'title'))}">` : ''}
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

      const contactWa = document.getElementById('contactWaBtn');
      if (contactWa) contactWa.href = state.adminContact.adWhatsAppUrl;
      const contactCall = document.getElementById('contactCallBtn');
      if (contactCall) contactCall.href = `tel:${state.adminContact.phone}`;
      const contactEmail = document.getElementById('contactEmailBtn');
      if (contactEmail) contactEmail.href = `mailto:${state.adminContact.email}`;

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
        ${item.image_url ? `<img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(localizedField(item, 'title'))}">` : ''}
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

      const galleryItems = getBusinessGalleryItems(biz);
      body.innerHTML = `
        <div class="gallery-row">
          <img class="gallery-logo" src="${escapeHtml(galleryItems[0].url)}" alt="${escapeHtml(t('slot_logo'))}" data-detail-lightbox="0" tabindex="0" role="button" aria-label="${escapeHtml(t('slot_logo'))}">
          <img src="${escapeHtml(galleryItems[1].url)}" alt="${escapeHtml(t('slot_photo1'))}" data-detail-lightbox="1" tabindex="0" role="button" aria-label="${escapeHtml(t('slot_photo1'))}">
          <img src="${escapeHtml(galleryItems[2].url)}" alt="${escapeHtml(t('slot_photo2'))}" data-detail-lightbox="2" tabindex="0" role="button" aria-label="${escapeHtml(t('slot_photo2'))}">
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
      townId: 'filterTown',
      mirrorProvinceId: 'hdrProvinceQuick',
      onSync: ({ provinceId, districtId, dsDivisionId, townId }) => {
        state.filters.provinceId = provinceId;
        state.filters.districtId = districtId;
        state.filters.dsDivisionId = dsDivisionId;
        state.filters.townId = townId;
      }
    });

    regLocationChain = createLocationChain({
      provinceId: 'regProvince',
      districtId: 'regDistrict',
      dsDivisionId: 'regDsDivision',
      townId: 'regTown'
    });

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close-modal')));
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

    document.getElementById('navNewListingsLink')?.addEventListener('click', () => {
      state.filters.sort = 'newest';
      document.getElementById('filterSort').value = 'newest';
      loadDirectoryBusinesses();
    });

    document.getElementById('hdrProvinceQuick')?.addEventListener('change', async (e) => {
      state.filterMode = 'search';
      await filterLocationChain?.setProvince(e.target.value);
      await loadDirectoryBusinesses();
      document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    document.getElementById('headerSearchForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = document.getElementById('hdrSearchInput').value.trim();
      const catId = document.getElementById('hdrCategoryQuick').value;
      state.filterMode = 'search';
      state.filters.q = q;
      state.filters.categoryId = catId;
      state.filters.subcategoryId = '';
      document.getElementById('filterKeyword').value = q;
      document.getElementById('filterCategory').value = catId;
      syncSubcategoryDropdown('filterCategory', 'filterSubcategory');
      renderCategories();
      await loadDirectoryBusinesses();
      document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Dependent category filter
    document.getElementById('filterCategory').addEventListener('change', (e) => {
      state.filters.categoryId = e.target.value;
      state.filters.subcategoryId = '';
      const hdrCat = document.getElementById('hdrCategoryQuick');
      if (hdrCat) hdrCat.value = e.target.value;
      syncSubcategoryDropdown('filterCategory', 'filterSubcategory');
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
      state.filters.townId = document.getElementById('filterTown').value;
      state.filters.sort = document.getElementById('filterSort').value;
      document.getElementById('hdrSearchInput').value = state.filters.q;
      const hdrCat = document.getElementById('hdrCategoryQuick');
      if (hdrCat) hdrCat.value = state.filters.categoryId;
      renderCategories();
      await loadDirectoryBusinesses();
      const dirEl = document.getElementById('directory');
      const headEl = document.getElementById('directoryHeading');
      if (headEl) {
        headEl.setAttribute('tabindex', '-1');
        headEl.focus({ preventScroll: true });
      }
      dirEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const resetAllFilters = () => {
      state.filterMode = 'none';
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
      document.getElementById('hdrSearchInput').value = '';
      document.getElementById('filterCategory').value = '';
      const hdrCat = document.getElementById('hdrCategoryQuick');
      if (hdrCat) hdrCat.value = '';
      syncSubcategoryDropdown('filterCategory', 'filterSubcategory');
      filterLocationChain?.reset();
      document.getElementById('filterSort').value = 'featured';
      renderCategories();
      loadDirectoryBusinesses();
    };

    state.resetAllFilters = resetAllFilters;
    document.getElementById('resetFiltersBtn').addEventListener('click', resetAllFilters);
    document.getElementById('clearFiltersQuickBtn').addEventListener('click', resetAllFilters);

    // Registration dependent selects & previews
    document.getElementById('regCategory').addEventListener('change', () => {
      syncSubcategoryDropdown('regCategory', 'regSubcategory');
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
        syncSubcategoryDropdown('regCategory', 'regSubcategory');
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
    filterLocationChain?.reset();
    regLocationChain?.reset();
    populateProvinceDropdowns();

    renderHero();
    renderCategories();
    renderBusinessCards(state.featuredBusinesses, 'featuredGrid', 'no_featured_yet');
    renderPromosAndAds();
    renderAbout();
    await loadDirectoryBusinesses();

    onChange(() => {
      populateCategoryDropdowns();
      populateProvinceDropdowns();
      renderHero();
      renderCategories();
      renderBusinessCards(state.featuredBusinesses, 'featuredGrid', 'no_featured_yet');
      renderBusinessCards(state.directoryBusinesses, 'directoryGrid');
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

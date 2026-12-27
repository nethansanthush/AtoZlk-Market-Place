const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'atozlk-test-'));
process.env.DB_PATH = path.join(tmpRoot, 'test.db');
process.env.UPLOADS_DIR = path.join(tmpRoot, 'uploads');
process.env.ADMIN_INITIAL_PASSWORD = 'TestAdminPassword#2026';

const { createApp } = require('../server');
const { getDb, closeDb } = require('../src/db/database');
const config = require('../src/config');

// 1x1 transparent PNG bytes
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

let server;
let baseUrl;

function extractCookie(res, name) {
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of setCookie) {
    if (c.startsWith(`${name}=`)) {
      return c.split(';')[0];
    }
  }
  return '';
}

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  closeDb();
  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

test('1. Seeds 22 categories, 9 provinces, 25 districts, and admin contact', async () => {
  const res = await fetch(`${baseUrl}/api/public/bootstrap`);
  assert.equal(res.status, 200);
  const data = await res.json();

  assert.equal(data.categories.length, 22);
  assert.equal(data.provinces.length, 9);
  assert.ok(data.siteImages.length >= 6);
  assert.equal(data.adminContact.name, 'D.M.J.Nilanpriya');
  assert.equal(data.adminContact.whatsapp, '0775554515');
  assert.equal(data.adminContact.email, 'nilan1616@gmail.com');
  assert.ok(data.adminContact.adWhatsAppUrl.startsWith('https://wa.me/94775554515?text='));

  const db = getDb();
  const distCount = db.prepare('SELECT COUNT(*) AS c FROM districts').get().c;
  assert.equal(distCount, 25);
});

test('2. Admin login, forgot-password, and security checks', async () => {
  const bad = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nilan1616@gmail.com', password: 'WrongPassword' })
  });
  assert.equal(bad.status, 401);

  const ok = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nilan1616@gmail.com', password: config.admin.initialPassword })
  });
  assert.equal(ok.status, 200);
  const adminCookie = extractCookie(ok, 'atozlk_admin_session');
  assert.ok(adminCookie.startsWith('atozlk_admin_session='));

  const forgot = await fetch(`${baseUrl}/api/admin/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nilan1616@gmail.com' })
  });
  assert.equal(forgot.status, 200);
  const forgotData = await forgot.json();
  assert.equal(forgotData.token, undefined); // Never leak reset token in HTTP response!
});

test('3. Full business registration -> pending -> admin approve -> hide -> reactivate -> search filters', async () => {
  // Login as admin first
  const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nilan1616@gmail.com', password: config.admin.initialPassword })
  });
  const adminCookie = extractCookie(loginRes, 'atozlk_admin_session');

  // Get category + dependent locations (Western -> Colombo -> Maharagama -> Maharagama)
  const boot = await (await fetch(`${baseUrl}/api/public/bootstrap`)).json();
  const category = boot.categories.find((c) => c.slug === 'electronics');
  const subcategory = category.subcategories[0];
  const province = boot.provinces.find((p) => p.name_en === 'Western Province');
  const districts = await (await fetch(`${baseUrl}/api/public/locations/districts?provinceId=${province.id}`)).json();
  const colombo = districts.find((d) => d.name_en === 'Colombo');
  const dsList = await (await fetch(`${baseUrl}/api/public/locations/ds-divisions?districtId=${colombo.id}`)).json();
  const maharagamaDs = dsList.find((ds) => ds.name_en === 'Maharagama');
  const towns = await (await fetch(`${baseUrl}/api/public/locations/towns?dsDivisionId=${maharagamaDs.id}`)).json();
  const maharagamaTown = towns[0];

  // Submit registration
  const form = new FormData();
  form.set('owner_name', 'Kasun Perera');
  form.set('phone', '0712345678');
  form.set('whatsapp', '0712345678');
  form.set('email', 'kasun@lankatech.lk');
  form.set('owner_password', 'OwnerPass123');
  form.set('category_id', String(category.id));
  form.set('subcategory_id', String(subcategory.id));
  form.set('business_name', 'LankaTech Electronics');
  form.set('description', 'Trusted electronics and solar solutions in Maharagama.');
  form.set('province_id', String(province.id));
  form.set('district_id', String(colombo.id));
  form.set('ds_division_id', String(maharagamaDs.id));
  form.set('town_id', String(maharagamaTown.id));
  form.set('full_address', 'No. 45, High Level Road, Maharagama');
  form.set('google_maps_location', '6.848, 79.926');
  form.set('website_url', 'https://lankatech.lk');
  form.set('logo', new Blob([TINY_PNG], { type: 'image/png' }), 'logo.png');
  form.set('photo1', new Blob([TINY_PNG], { type: 'image/png' }), 'photo1.png');
  form.set('photo2', new Blob([TINY_PNG], { type: 'image/png' }), 'photo2.png');

  const regRes = await fetch(`${baseUrl}/api/public/businesses/register`, { method: 'POST', body: form });
  assert.equal(regRes.status, 201);
  const regJson = await regRes.json();
  assert.equal(regJson.status, 'pending');
  const bizId = regJson.id;

  // Must NOT appear publicly while pending
  const pubBefore = await (await fetch(`${baseUrl}/api/public/businesses`)).json();
  assert.equal(pubBefore.some((b) => b.id === bizId), false);

  // Admin approves business
  const approveRes = await fetch(`${baseUrl}/api/admin/businesses/${bizId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ action: 'approve' })
  });
  assert.equal(approveRes.status, 200);

  // Now appears publicly and matches location + category filters
  const pubAfter = await (
    await fetch(
      `${baseUrl}/api/public/businesses?categoryId=${category.id}&provinceId=${province.id}&districtId=${colombo.id}&dsDivisionId=${maharagamaDs.id}&townId=${maharagamaTown.id}`
    )
  ).json();
  assert.equal(pubAfter.length, 1);
  assert.equal(pubAfter[0].business_name, 'LankaTech Electronics');
  assert.equal(pubAfter[0].owner_password_hash, undefined);

  // Admin hides business -> disappears publicly
  await fetch(`${baseUrl}/api/admin/businesses/${bizId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ action: 'hide' })
  });
  const pubHidden = await (await fetch(`${baseUrl}/api/public/businesses`)).json();
  assert.equal(pubHidden.some((b) => b.id === bizId), false);

  // Admin reactivates -> reappears publicly
  await fetch(`${baseUrl}/api/admin/businesses/${bizId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ action: 'reactivate' })
  });
  const pubReactivated = await (await fetch(`${baseUrl}/api/public/businesses`)).json();
  assert.equal(pubReactivated.some((b) => b.id === bizId), true);
});

test('4. Owner image permission: pending until Admin approves, and blocked from other businesses or site slots', async () => {
  const loginAdmin = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nilan1616@gmail.com', password: config.admin.initialPassword })
  });
  const adminCookie = extractCookie(loginAdmin, 'atozlk_admin_session');

  const ownerLogin = await fetch(`${baseUrl}/api/owner/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'kasun@lankatech.lk', password: 'OwnerPass123' })
  });
  assert.equal(ownerLogin.status, 200);
  const ownerCookie = extractCookie(ownerLogin, 'atozlk_owner_session');

  const me = await (await fetch(`${baseUrl}/api/owner/me`, { headers: { Cookie: ownerCookie } })).json();
  const biz = me.businesses[0];
  const originalLogo = biz.logo_url;

  // Owner cannot upload invalid slot
  const badSlotForm = new FormData();
  badSlotForm.set('slot', 'hero');
  badSlotForm.set('image', new Blob([TINY_PNG], { type: 'image/png' }), 'hero.png');
  const badSlotRes = await fetch(`${baseUrl}/api/owner/businesses/${biz.id}/image-request`, {
    method: 'POST',
    headers: { Cookie: ownerCookie },
    body: badSlotForm
  });
  assert.equal(badSlotRes.status, 400);

  // Owner cannot call admin endpoints
  const forbiddenAdminRes = await fetch(`${baseUrl}/api/admin/site-images`, {
    headers: { Cookie: ownerCookie }
  });
  assert.equal(forbiddenAdminRes.status, 401);

  // Owner submits valid logo update -> pending Admin approval
  const reqForm = new FormData();
  reqForm.set('slot', 'logo');
  reqForm.set('image', new Blob([TINY_PNG], { type: 'image/png' }), 'newlogo.png');
  const reqRes = await fetch(`${baseUrl}/api/owner/businesses/${biz.id}/image-request`, {
    method: 'POST',
    headers: { Cookie: ownerCookie },
    body: reqForm
  });
  assert.equal(reqRes.status, 201);
  const reqData = await reqRes.json();
  assert.equal(reqData.status, 'pending');

  // Public logo has NOT changed yet!
  const pubDetailBefore = await (await fetch(`${baseUrl}/api/public/businesses/${biz.id}`)).json();
  assert.equal(pubDetailBefore.logo_url, originalLogo);

  // Admin approves the image update request
  const approveImgRes = await fetch(`${baseUrl}/api/admin/image-requests/${reqData.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ action: 'approve' })
  });
  assert.equal(approveImgRes.status, 200);

  // Public logo NOW updated!
  const pubDetailAfter = await (await fetch(`${baseUrl}/api/public/businesses/${biz.id}`)).json();
  assert.equal(pubDetailAfter.logo_url, reqData.new_image_url);
  assert.notEqual(pubDetailAfter.logo_url, originalLogo);
});

test('5. Admin Ads, Image Management, Reviews, Reports, and WhatsApp Notifications', async () => {
  const loginAdmin = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nilan1616@gmail.com', password: config.admin.initialPassword })
  });
  const adminCookie = extractCookie(loginAdmin, 'atozlk_admin_session');

  // Create published ad
  const adForm = new FormData();
  adForm.set('title', 'Colombo Electronics Expo');
  adForm.set('advertiser_name', 'Expo LK');
  adForm.set('is_published', '1');
  adForm.set('image', new Blob([TINY_PNG], { type: 'image/png' }), 'ad.png');
  const adRes = await fetch(`${baseUrl}/api/admin/advertisements`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: adForm
  });
  assert.equal(adRes.status, 201);

  const boot = await (await fetch(`${baseUrl}/api/public/bootstrap`)).json();
  assert.equal(boot.advertisements.some((a) => a.title === 'Colombo Electronics Expo'), true);

  // Customer review & report on approved business
  const biz = (await (await fetch(`${baseUrl}/api/public/businesses`)).json())[0];
  const revRes = await fetch(`${baseUrl}/api/public/businesses/${biz.id}/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reviewer_name: 'Nimal', rating: 5, comment: 'Great service!' })
  });
  assert.equal(revRes.status, 201);

  const repRes = await fetch(`${baseUrl}/api/public/businesses/${biz.id}/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reporter_name: 'Saman', reason: 'Wrong hours' })
  });
  assert.equal(repRes.status, 201);

  // Verify WhatsApp notifications were logged
  const notifs = await (await fetch(`${baseUrl}/api/admin/notifications`, { headers: { Cookie: adminCookie } })).json();
  assert.ok(notifs.some((n) => n.event_type === 'new_business_submission'));
  assert.ok(notifs.some((n) => n.event_type === 'business_approved'));
  assert.ok(notifs.some((n) => n.event_type === 'owner_image_update_request'));
  assert.ok(notifs.some((n) => n.event_type === 'new_review'));
  assert.ok(notifs.some((n) => n.event_type === 'new_report'));
});

test('6. Subcategory image update & reset require Admin auth and isolate single subcategory', async () => {
  const bootPub = await (await fetch(`${baseUrl}/api/public/bootstrap`)).json();
  assert.equal(bootPub.isAdmin, false);
  const subA = bootPub.categories[0].subcategories[0];
  const subB = bootPub.categories[0].subcategories[1];
  assert.ok(subA && subB);
  const originalSubBImg = subB.image_url;

  // Normal visitor cannot upload or reset subcategory images
  const unauthForm = new FormData();
  unauthForm.append('image', new Blob([TINY_PNG], { type: 'image/png' }), 'unauth.png');
  const unauthPut = await fetch(`${baseUrl}/api/admin/subcategories/${subA.id}`, {
    method: 'PUT',
    body: unauthForm
  });
  assert.equal(unauthPut.status, 401);

  const unauthDel = await fetch(`${baseUrl}/api/admin/subcategories/${subA.id}/image`, {
    method: 'DELETE'
  });
  assert.equal(unauthDel.status, 401);

  // Admin logs in
  const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nilan1616@gmail.com', password: config.admin.initialPassword })
  });
  assert.equal(loginRes.status, 200);
  const adminCookie = extractCookie(loginRes, 'atozlk_admin_session');

  const bootAdmin = await (await fetch(`${baseUrl}/api/public/bootstrap`, {
    headers: { Cookie: adminCookie }
  })).json();
  assert.equal(bootAdmin.isAdmin, true);

  // Admin uploads custom image for subA only
  const adminForm = new FormData();
  adminForm.append('image', new Blob([TINY_PNG], { type: 'image/png' }), 'custom-subcat.png');
  const putRes = await fetch(`${baseUrl}/api/admin/subcategories/${subA.id}`, {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: adminForm
  });
  assert.equal(putRes.status, 200);
  const putJson = await putRes.json();
  assert.ok(putJson.ok);
  assert.match(putJson.image_url, /^\/uploads\/subcategories\/.+\.png$/);

  // Persist check & isolation check
  const bootAfterSave = await (await fetch(`${baseUrl}/api/public/bootstrap`)).json();
  const savedSubA = bootAfterSave.categories[0].subcategories.find((s) => s.id === subA.id);
  const untouchedSubB = bootAfterSave.categories[0].subcategories.find((s) => s.id === subB.id);
  assert.equal(savedSubA.image_url, putJson.image_url);
  assert.equal(untouchedSubB.image_url, originalSubBImg);

  // Uploaded image is publicly readable
  const imgCheck = await fetch(`${baseUrl}${putJson.image_url}`);
  assert.equal(imgCheck.status, 200);

  // Admin resets subA back to default
  const resetRes = await fetch(`${baseUrl}/api/admin/subcategories/${subA.id}/image`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie }
  });
  assert.equal(resetRes.status, 200);

  const bootAfterReset = await (await fetch(`${baseUrl}/api/public/bootstrap`)).json();
  const resetSubA = bootAfterReset.categories[0].subcategories.find((s) => s.id === subA.id);
  assert.equal(resetSubA.image_url, '');
});

test('7. Dedicated /search-results route serves public index shell', async () => {
  const res = await fetch(`${baseUrl}/search-results?category=Footwear`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /id="directory"/);
  assert.match(html, /id="clearFiltersQuickBtn"/);
});

test('8. Strict 3-category & 3-subcategory limit across Email, WhatsApp, and Phone', async () => {
  const boot = await (await fetch(`${baseUrl}/api/public/bootstrap`)).json();
  const c1 = boot.categories[0];
  const c2 = boot.categories[1];
  const c3 = boot.categories[2];
  const c4 = boot.categories[3];
  const s1 = c1.subcategories[0];
  const s2 = c2.subcategories[0];
  const s3 = c3.subcategories[0];
  const s4 = c4.subcategories[0];

  const districts = await (await fetch(`${baseUrl}/api/public/locations/districts?provinceId=${boot.provinces[0].id}`)).json();
  const dsDivs = await (await fetch(`${baseUrl}/api/public/locations/ds-divisions?districtId=${districts[0].id}`)).json();
  const towns = await (await fetch(`${baseUrl}/api/public/locations/towns?dsDivisionId=${dsDivs[0].id}`)).json();

  const buildRegForm = (overrides = {}) => {
    const fd = new FormData();
    const defaults = {
      owner_name: 'Limit Tester',
      business_name: 'Limit Biz',
      phone: '0778889999',
      whatsapp: '0771234567',
      email: 'limitowner@example.com',
      owner_password: 'OwnerPass#2026',
      description: 'Testing category and subcategory limits',
      province_id: String(boot.provinces[0].id),
      district_id: String(districts[0].id),
      ds_division_id: String(dsDivs[0].id),
      town_id: String(towns[0].id),
      full_address: '10 Main Street, Colombo',
      google_maps_location: '6.9271, 79.8612',
      category_id: String(c1.id),
      category_ids: JSON.stringify([c1.id, c2.id, c3.id]),
      subcategory_id: String(s1.id),
      subcategory_ids: JSON.stringify([s1.id, s2.id, s3.id])
    };
    for (const [k, v] of Object.entries({ ...defaults, ...overrides })) {
      fd.append(k, v);
    }
    fd.append('logo', new Blob([TINY_PNG], { type: 'image/png' }), 'logo.png');
    fd.append('photo1', new Blob([TINY_PNG], { type: 'image/png' }), 'p1.png');
    fd.append('photo2', new Blob([TINY_PNG], { type: 'image/png' }), 'p2.png');
    return fd;
  };

  // Direct API attempt with 4 categories -> rejected
  const fourCatRes = await fetch(`${baseUrl}/api/public/businesses/register`, {
    method: 'POST',
    body: buildRegForm({
      email: 'fourcats@example.com',
      phone: '0711111111',
      whatsapp: '0711111111',
      category_ids: JSON.stringify([c1.id, c2.id, c3.id, c4.id]),
      subcategory_ids: JSON.stringify([s1.id])
    })
  });
  assert.equal(fourCatRes.status, 400);
  const fourCatJson = await fourCatRes.json();
  assert.equal(fourCatJson.error, 'MAX_CATEGORIES_EXCEEDED');

  // Direct API attempt with 4 subcategories -> rejected
  const fourSubRes = await fetch(`${baseUrl}/api/public/businesses/register`, {
    method: 'POST',
    body: buildRegForm({
      email: 'foursubs@example.com',
      phone: '0712222222',
      whatsapp: '0712222222',
      category_ids: JSON.stringify([c1.id, c2.id]),
      subcategory_ids: JSON.stringify([
        c1.subcategories[0].id,
        c1.subcategories[1].id,
        c1.subcategories[2].id,
        c2.subcategories[0].id
      ])
    })
  });
  assert.equal(fourSubRes.status, 400);
  const fourSubJson = await fourSubRes.json();
  assert.equal(fourSubJson.error, 'MAX_SUBCATEGORIES_EXCEEDED');

  // Direct API attempt with unrelated subcategory -> rejected
  const badSubRes = await fetch(`${baseUrl}/api/public/businesses/register`, {
    method: 'POST',
    body: buildRegForm({
      email: 'badsub@example.com',
      phone: '0713333333',
      whatsapp: '0713333333',
      category_ids: JSON.stringify([c1.id]),
      subcategory_ids: JSON.stringify([s4.id])
    })
  });
  assert.equal(badSubRes.status, 400);
  assert.equal((await badSubRes.json()).error, 'INVALID_SUBCATEGORY');

  // Valid registration with 3 categories + 3 subcategories -> succeeds
  const validRes = await fetch(`${baseUrl}/api/public/businesses/register`, {
    method: 'POST',
    body: buildRegForm()
  });
  assert.equal(validRes.status, 201);
  const validJson = await validRes.json();
  const bizId = validJson.id;

  // Attempt 4th category using SAME EMAIL (different phone & whatsapp) -> blocked
  const bypassEmailRes = await fetch(`${baseUrl}/api/public/businesses/register`, {
    method: 'POST',
    body: buildRegForm({
      business_name: 'Bypass Email Biz',
      email: 'LIMITOWNER@example.com',
      phone: '0720000001',
      whatsapp: '0720000001',
      category_id: String(c4.id),
      category_ids: JSON.stringify([c4.id]),
      subcategory_id: String(s4.id),
      subcategory_ids: JSON.stringify([s4.id])
    })
  });
  assert.equal(bypassEmailRes.status, 400);
  assert.equal((await bypassEmailRes.json()).error, 'MAX_CATEGORIES_EXCEEDED');

  // Attempt 4th category using SAME WHATSAPP (+94771234567, different email & phone) -> blocked
  const bypassWaRes = await fetch(`${baseUrl}/api/public/businesses/register`, {
    method: 'POST',
    body: buildRegForm({
      business_name: 'Bypass WA Biz',
      email: 'other1@example.com',
      phone: '0720000002',
      whatsapp: '+94771234567',
      category_id: String(c4.id),
      category_ids: JSON.stringify([c4.id]),
      subcategory_id: String(s4.id),
      subcategory_ids: JSON.stringify([s4.id])
    })
  });
  assert.equal(bypassWaRes.status, 400);
  assert.equal((await bypassWaRes.json()).error, 'MAX_CATEGORIES_EXCEEDED');

  // Attempt 4th category using SAME PHONE (0778889999, different email & whatsapp) -> blocked
  const bypassPhoneRes = await fetch(`${baseUrl}/api/public/businesses/register`, {
    method: 'POST',
    body: buildRegForm({
      business_name: 'Bypass Phone Biz',
      email: 'other2@example.com',
      phone: '+94 77 888 9999',
      whatsapp: '0720000003',
      category_id: String(c4.id),
      category_ids: JSON.stringify([c4.id]),
      subcategory_id: String(s4.id),
      subcategory_ids: JSON.stringify([s4.id])
    })
  });
  assert.equal(bypassPhoneRes.status, 400);
  assert.equal((await bypassPhoneRes.json()).error, 'MAX_CATEGORIES_EXCEEDED');

  // Owner Portal login -> remove 1 category & subcategory, then replace with c4 / s4
  const ownerLoginRes = await fetch(`${baseUrl}/api/owner/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '0771234567', password: 'OwnerPass#2026' })
  });
  assert.equal(ownerLoginRes.status, 200);
  const ownerCookie = extractCookie(ownerLoginRes, 'atozlk_owner_session');

  const ownerMe = await (await fetch(`${baseUrl}/api/owner/me`, { headers: { Cookie: ownerCookie } })).json();
  assert.equal(ownerMe.identityLimits.maxCategories, 3);
  assert.equal(ownerMe.identityLimits.usedCategoryIds.length, 3);

  // Attempting 4 via Owner API -> rejected
  const ownerExceedRes = await fetch(`${baseUrl}/api/owner/businesses/${bizId}/categories`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
    body: JSON.stringify({ category_ids: [c1.id, c2.id, c3.id, c4.id], subcategory_ids: [s1.id] })
  });
  assert.equal(ownerExceedRes.status, 400);
  assert.equal((await ownerExceedRes.json()).error, 'MAX_CATEGORIES_EXCEEDED');

  // Remove c3 & s3, replace with c4 & s4 -> allowed (still 3 / 3)
  const ownerReplaceRes = await fetch(`${baseUrl}/api/owner/businesses/${bizId}/categories`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
    body: JSON.stringify({ category_ids: [c1.id, c2.id, c4.id], subcategory_ids: [s1.id, s2.id, s4.id] })
  });
  assert.equal(ownerReplaceRes.status, 200);
  const ownerReplaceJson = await ownerReplaceRes.json();
  assert.deepEqual(ownerReplaceJson.business.category_ids, [c1.id, c2.id, c4.id]);
  assert.deepEqual(ownerReplaceJson.business.subcategory_ids, [s1.id, s2.id, s4.id]);

  // Existing legacy >3 records preserved without deletion
  const db = getDb();
  const c5 = boot.categories[4];
  db.prepare('INSERT OR IGNORE INTO business_categories (business_id, category_id, sort_order) VALUES (?, ?, 99)').run(bizId, c5.id);
  const countAfterDirectInsert = db.prepare('SELECT COUNT(*) AS c FROM business_categories WHERE business_id = ?').get(bizId).c;
  assert.equal(countAfterDirectInsert, 4);
});

test('9. SEO sitemap.xml and robots.txt serve valid public routes only', async () => {
  const robotsRes = await fetch(`${baseUrl}/robots.txt`);
  assert.equal(robotsRes.status, 200);
  assert.match(robotsRes.headers.get('content-type') || '', /text\/plain/i);
  const robotsText = await robotsRes.text();
  assert.match(robotsText, /^User-agent:\s*\*/m);
  assert.match(robotsText, /^Allow:\s*\/$/m);
  assert.match(robotsText, /^Disallow:\s*\/admin$/m);
  assert.match(robotsText, /^Disallow:\s*\/admin\.html$/m);
  assert.match(robotsText, /^Disallow:\s*\/api\/$/m);
  assert.match(robotsText, /^Sitemap:\s*https:\/\/atozlk\.com\/sitemap\.xml$/m);

  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
  assert.equal(sitemapRes.status, 200);
  assert.match(sitemapRes.headers.get('content-type') || '', /xml/i);
  const xml = await sitemapRes.text();
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(xml, /<loc>https:\/\/atozlk\.com\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/atozlk\.com\/search-results<\/loc>/);
  assert.match(xml, /<loc>https:\/\/atozlk\.com\/search-results\?category=Footwear<\/loc>/);
  assert.match(xml, /<loc>https:\/\/atozlk\.com\/search-results\?category=Footwear&amp;subcategory=Casual%20%26%20Sports%20Shoes<\/loc>/);
  assert.equal(xml.includes('/admin'), false);
  assert.equal(xml.includes('/api/'), false);
  assert.equal(xml.includes('localhost'), false);

  const urlMatches = xml.match(/<url>/g) || [];
  // 2 core public pages + 22 categories + 88 subcategories = 112 URLs
  assert.equal(urlMatches.length, 112);

  // Verify public homepage & admin HTML SEO robots tags
  const homeHtml = await (await fetch(`${baseUrl}/`)).text();
  assert.match(homeHtml, /<meta name="robots" content="index, follow">/);
  assert.match(homeHtml, /<link rel="canonical" id="canonicalLink" href="https:\/\/atozlk\.com\/">/);

  const adminHtml = await (await fetch(`${baseUrl}/admin.html`)).text();
  assert.match(adminHtml, /<meta name="robots" content="noindex, nofollow">/);
});

test('10. PWA manifest, service worker, icons, and install markup serve cleanly', async () => {
  const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
  assert.equal(manifestRes.status, 200);
  const manifest = await manifestRes.json();
  assert.equal(manifest.name, 'AtoZlk Market Place');
  assert.equal(manifest.short_name, 'AtoZlk');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.theme_color, '#15803d');
  assert.equal(manifest.background_color, '#ffffff');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4);

  for (const icon of manifest.icons) {
    const iconRes = await fetch(`${baseUrl}${icon.src}`);
    assert.equal(iconRes.status, 200, `Missing PWA icon ${icon.src}`);
    assert.match(iconRes.headers.get('content-type') || '', /image\/png/i);
  }

  const swRes = await fetch(`${baseUrl}/sw.js`);
  assert.equal(swRes.status, 200);
  assert.match(swRes.headers.get('content-type') || '', /javascript/i);
  const swText = await swRes.text();
  assert.ok(swText.includes("pathname.startsWith('/api/')"));
  assert.ok(swText.includes("pathname.startsWith('/admin')"));
  assert.ok(swText.includes("pathname.startsWith('/uploads/')"));

  const homeHtml = await (await fetch(`${baseUrl}/`)).text();
  assert.match(homeHtml, /<link rel="manifest" href="\/manifest\.webmanifest">/);
  assert.match(homeHtml, /<meta name="theme-color" content="#15803d">/);
  assert.ok(homeHtml.includes('id="heroInstallAppBtn"'));
  assert.ok(homeHtml.includes('id="footerInstallAppBtn"'));
  assert.ok(homeHtml.includes('id="pwaInstallModal"'));

  const adminHtml = await (await fetch(`${baseUrl}/admin.html`)).text();
  assert.equal(adminHtml.includes('/sw.js'), false);
});

test('11. Official 340 DS & 14,008 GN Divisions cascading hierarchy, registration, admin edit, and search', async () => {
  const db = getDb();
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM provinces').get().c, 9);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM districts').get().c, 25);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM ds_divisions').get().c, 340);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM gn_divisions').get().c, 14008);
  assert.equal(
    db.prepare('SELECT COUNT(*) AS c FROM ds_divisions WHERE name_si = name_en OR name_ta = name_en').get().c,
    0
  );

  // Empty DS query returns []
  const emptyGnRes = await fetch(`${baseUrl}/api/public/locations/gn-divisions`);
  assert.equal(emptyGnRes.status, 200);
  assert.deepEqual(await emptyGnRes.json(), []);

  // Cascading hierarchy lookup: Colombo -> Colombo -> Colombo DS -> GN Divisions & Towns
  const bootstrap = await (await fetch(`${baseUrl}/api/public/bootstrap`)).json();
  const prov = bootstrap.provinces.find((p) => p.name_en.includes('Western'));
  const dists = await (await fetch(`${baseUrl}/api/public/locations/districts?provinceId=${prov.id}`)).json();
  const colDist = dists.find((d) => d.name_en === 'Colombo');
  const dss = await (await fetch(`${baseUrl}/api/public/locations/ds-divisions?districtId=${colDist.id}`)).json();
  const colDs = dss.find((ds) => ds.name_en === 'Colombo');
  const otherDs = dss.find((ds) => ds.id !== colDs.id);

  assert.ok(colDs.name_si && colDs.name_si !== colDs.name_en);
  assert.ok(colDs.name_ta && colDs.name_ta !== colDs.name_en);

  const gns = await (await fetch(`${baseUrl}/api/public/locations/gn-divisions?dsDivisionId=${colDs.id}`)).json();
  const towns = await (await fetch(`${baseUrl}/api/public/locations/towns?dsDivisionId=${colDs.id}`)).json();
  const otherGns = await (await fetch(`${baseUrl}/api/public/locations/gn-divisions?dsDivisionId=${otherDs.id}`)).json();
  assert.ok(gns.length > 0 && towns.length > 0 && otherGns.length > 0);
  const targetGn = gns[0];
  const altGn = gns[1] || otherGns[0];

  // Mismatched GN division rejected
  const cat = bootstrap.categories[0];
  const badForm = new FormData();
  badForm.set('owner_name', 'GN Mismatch Tester');
  badForm.set('phone', '0771112233');
  badForm.set('whatsapp', '0771112233');
  badForm.set('email', 'gn-mismatch@example.com');
  badForm.set('owner_password', 'TestPass123');
  badForm.set('category_id', String(cat.id));
  badForm.set('business_name', 'GN Mismatch Shop');
  badForm.set('description', 'Testing invalid GN mismatch');
  badForm.set('province_id', String(prov.id));
  badForm.set('district_id', String(colDist.id));
  badForm.set('ds_division_id', String(colDs.id));
  badForm.set('town_id', String(towns[0].id));
  badForm.set('gn_division_id', String(otherGns[0].id));
  badForm.set('full_address', '10 Main St, Colombo');
  badForm.set('google_maps_location', '6.9271, 79.8612');
  badForm.set('logo', new Blob([TINY_PNG], { type: 'image/png' }), 'logo.png');
  badForm.set('photo1', new Blob([TINY_PNG], { type: 'image/png' }), 'p1.png');
  badForm.set('photo2', new Blob([TINY_PNG], { type: 'image/png' }), 'p2.png');
  const badReg = await fetch(`${baseUrl}/api/public/businesses/register`, { method: 'POST', body: badForm });
  assert.equal(badReg.status, 400);
  assert.equal((await badReg.json()).error, 'INVALID_LOCATION_HIERARCHY');

  // Valid registration WITH gn_division_id
  badForm.set('email', 'gn-valid@example.com');
  badForm.set('business_name', 'GN Valid Traders');
  badForm.set('gn_division_id', String(targetGn.id));
  const okReg = await fetch(`${baseUrl}/api/public/businesses/register`, { method: 'POST', body: badForm });
  assert.equal(okReg.status, 201);
  const created = await okReg.json();

  // Admin approves & filters by gnDivisionId and backward-compatible townId
  const adminLogin = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nilan1616@gmail.com', password: config.admin.initialPassword })
  });
  const adminCookie = extractCookie(adminLogin, 'atozlk_admin_session');

  const approveRes = await fetch(`${baseUrl}/api/admin/businesses/${created.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ action: 'approve' })
  });
  assert.equal(approveRes.status, 200);

  // Also confirm earlier businesses without GN division stay intact with gn_division_id = null
  const legacyList = await (await fetch(`${baseUrl}/api/public/businesses`)).json();
  const legacyBiz = legacyList.find((b) => b.business_name === 'LankaTech Electronics');
  assert.ok(legacyBiz && legacyBiz.gn_division_id === null);

  const byGn = await (await fetch(`${baseUrl}/api/public/businesses?gnDivisionId=${targetGn.id}`)).json();
  assert.ok(byGn.some((b) => b.id === created.id && b.gn_division_id === targetGn.id && b.gn_division_en === targetGn.name_en));

  const byWrongGn = await (await fetch(`${baseUrl}/api/public/businesses?gnDivisionId=${otherGns[0].id}`)).json();
  assert.equal(byWrongGn.some((b) => b.id === created.id), false);

  const byTownCompat = await (await fetch(`${baseUrl}/api/public/businesses?townId=${towns[0].id}`)).json();
  assert.ok(byTownCompat.some((b) => b.id === created.id));

  // Admin updates gn_division_id cleanly
  const editFd = new FormData();
  editFd.set('gn_division_id', String(altGn.id));
  const editRes = await fetch(`${baseUrl}/api/admin/businesses/${created.id}`, {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: editFd
  });
  assert.equal(editRes.status, 200);

  const detail = await (await fetch(`${baseUrl}/api/public/businesses/${created.id}`)).json();
  assert.equal(detail.gn_division_id, altGn.id);
  assert.equal(detail.gn_division_en, altGn.name_en);
});

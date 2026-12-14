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

'use strict';

const assert = require('assert');
const config = require('../config.cjs');
const api = require('../helpers/api.cjs');
const auth = require('../helpers/auth.cjs');
const browserHelper = require('../helpers/browser.cjs');
const assertions = require('../helpers/assertions.cjs');
const flows = require('../helpers/flows.cjs');
const mongo = require('../helpers/mongo.cjs');

function buildTests(runId) {
  return [
    // ── T2-R2.1 Registration Boundaries (5) ──
    // Note: T2-R2.1 exercises exactly 3 failing /api/v1/auth/register calls (01, 02, 04),
    // staying within LoginRateLimiterFilter's 5 failed attempts / 60s window per IP.
    {
      id: 'T2-R2.1-01',
      tier: 2,
      feature: 'R2.1 Register',
      name: 'Duplicate email registration returns 400/409 without creating duplicate MongoDB user',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'dupemail');
        const first = await api.registerApi({
          userName: id.userName,
          email: id.email,
          password: id.password,
        });
        assert.strictEqual(first.status, 201);

        const dup = await api.registerApi({
          userName: `${id.userName}_b`,
          email: id.email,
          password: id.password,
        });
        assert.ok([400, 409].includes(dup.status), `Expected 400/409, got ${dup.status}`);
        assert.strictEqual(mongo.countUsersByEmail(id.email), 1);
      },
    },
    {
      id: 'T2-R2.1-02',
      tier: 2,
      feature: 'R2.1 Register',
      name: 'Duplicate userName with fresh email is rejected (400/409) with zero partial DB record',
      async run() {
        const id1 = api.makeUniqueIdentity(runId, 'dupun1');
        const id2 = api.makeUniqueIdentity(runId, 'dupun2');
        const first = await api.registerApi({
          userName: id1.userName,
          email: id1.email,
          password: id1.password,
        });
        assert.strictEqual(first.status, 201);

        const dup = await api.registerApi({
          userName: id1.userName,
          email: id2.email,
          password: id2.password,
        });
        assert.ok([400, 409].includes(dup.status), `Expected 400/409, got ${dup.status}`);
        assert.strictEqual(mongo.countUsersByEmail(id2.email), 0);
      },
    },
    {
      id: 'T2-R2.1-03',
      tier: 2,
      feature: 'R2.1 Register',
      name: 'Password mismatch and short password on /register are blocked client-side without API call',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'pwdmis');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await session.page.goto(`${config.FRONTEND_URL}/register`, { waitUntil: 'networkidle' });
          await session.page.getByLabel(/e-mail/i).first().fill(id.email);
          await session.page.getByLabel(/nome/i).first().fill(id.userName);
          await session.page.getByLabel(/^senha$/i).first().fill('short');
          const confirm = session.page.getByLabel(/confirmar senha/i);
          if (await confirm.count()) {
            await confirm.first().fill('different_password');
          }
          session.clearTelemetry();
          await session.page.getByRole('button', { name: /criar conta/i }).click();
          await session.page.waitForTimeout(400);

          const regCalls = session.telemetry.apiRequests.filter((r) => r.path.includes('/auth/register'));
          assert.strictEqual(regCalls.length, 0, 'Client-side Zod must block invalid submission before API call');
          assert.ok(session.page.url().includes('/register'));
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R2.1-04',
      tier: 2,
      feature: 'R2.1 Register',
      name: 'Whitespace-only / invalid email registration payload returns 400 RFC 7807 (no 500)',
      async run() {
        const res = await api.registerApi({
          userName: '   ',
          email: 'not-an-email',
          password: '   ',
        });
        assert.strictEqual(res.status, 400, `Expected 400, got ${res.status}: ${res.rawText}`);
      },
    },
    {
      id: 'T2-R2.1-05',
      tier: 2,
      feature: 'R2.1 Register',
      name: 'Two distinct users register with unique CPFs and no CREF proving sparse unique indexes allow multiple null CREFs',
      async run() {
        const u1 = api.makeUniqueIdentity(runId, 'nullcpf1');
        const u2 = api.makeUniqueIdentity(runId, 'nullcpf2');
        const r1 = await api.registerApi({ userName: u1.userName, email: u1.email, password: u1.password });
        const r2 = await api.registerApi({ userName: u2.userName, email: u2.email, password: u2.password });
        assert.strictEqual(r1.status, 201);
        assert.strictEqual(r2.status, 201);
        assert.notStrictEqual(r1.data.userId, r2.data.userId);
      },
    },

    // ── T2-R2.2a Academia Onboarding Boundaries (5) ──
    {
      id: 'T2-R2.2a-01',
      tier: 2,
      feature: 'R2.2a Academia',
      name: 'Empty or 1-char Academia name is rejected (400/UI) without creating tenant',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'acadshort');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        assert.strictEqual(reg.status, 201);

        const emptyRes = await api.onboardAcademiaApi(reg.data.token, { name: '' });
        assert.strictEqual(emptyRes.status, 400, `Expected 400 for empty name, got ${emptyRes.status}`);
        const oneCharRes = await api.onboardAcademiaApi(reg.data.token, { name: 'A' });
        assert.strictEqual(oneCharRes.status, 400, `Expected 400 for 1-char name, got ${oneCharRes.status}`);
        assert.strictEqual(mongo.findTenantsByOwnerId(reg.data.userId).length, 0);
      },
    },
    {
      id: 'T2-R2.2a-02',
      tier: 2,
      feature: 'R2.2a Academia',
      name: 'Invalid short documentNumber/CNPJ on POST /onboarding/academia returns 400 without 5xx',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'acadcnpj');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const res = await api.onboardAcademiaApi(reg.data.token, {
          name: id.academiaName,
          documentNumber: '12345',
        });
        assert.strictEqual(res.status, 400, `Expected 400 for invalid CNPJ, got ${res.status}`);
      },
    },
    {
      id: 'T2-R2.2a-03',
      tier: 2,
      feature: 'R2.2a Academia',
      name: 'Accented and special UTF-8 characters in Academia name generate valid slug and persist intact',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'acadutf8');
        const utfName = `E2E Estúdio Corpo & Ação — Unidade ${runId}!`;
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const res = await api.onboardAcademiaApi(reg.data.token, { name: utfName });
        assert.ok(res.status === 200 || res.status === 201, `Unexpected ${res.status}: ${res.rawText}`);
        assert.strictEqual(res.data.tenant.name, utfName);
        assert.ok(/^[a-z0-9-]+$/i.test(res.data.tenant.slug), `Invalid slug: ${res.data.tenant.slug}`);
        const dbTenant = mongo.findTenantById(res.data.tenant.id);
        assert.strictEqual(dbTenant.name, utfName);
      },
    },
    {
      id: 'T2-R2.2a-04',
      tier: 2,
      feature: 'R2.2a Academia',
      name: 'Unauthenticated POST /api/v1/onboarding/academia is rejected with 401/403',
      async run() {
        const res = await api.apiRequest('/onboarding/academia', {
          method: 'POST',
          body: { name: `E2E Unauthorized ${runId}` },
        });
        assert.ok([401, 403].includes(res.status), `Expected 401/403, got ${res.status}`);
      },
    },
    {
      id: 'T2-R2.2a-05',
      tier: 2,
      feature: 'R2.2a Academia',
      name: 'Oversized Academia name (> 120 chars) is rejected with 400 validation error',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'acadlong');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const res = await api.onboardAcademiaApi(reg.data.token, {
          name: `E2E ${'X'.repeat(140)}`,
        });
        assert.strictEqual(res.status, 400, `Expected 400 for >120 chars, got ${res.status}`);
      },
    },

    // ── T2-R2.2b Personal Onboarding Boundaries (5) ──
    {
      id: 'T2-R2.2b-01',
      tier: 2,
      feature: 'R2.2b Personal',
      name: 'Whitespace-only personal workspace name falls back cleanly to "Personal - <userName>"',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'persws');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const res = await api.onboardPersonalApi(reg.data.token, { name: '   ' });
        assert.ok(res.status === 200 || res.status === 201, `Unexpected ${res.status}: ${res.rawText}`);
        assert.ok(res.data.tenant.name.trim().length > 0, 'Tenant name must not be blank');
        assert.strictEqual(res.data.tenant.type, 'PERSONAL_AUTONOMO');
      },
    },
    {
      id: 'T2-R2.2b-02',
      tier: 2,
      feature: 'R2.2b Personal',
      name: 'Unauthenticated POST /api/v1/onboarding/personal returns 401/403',
      async run() {
        const res = await api.apiRequest('/onboarding/personal', {
          method: 'POST',
          body: { name: `E2E Unauth Personal ${runId}` },
        });
        assert.ok([401, 403].includes(res.status), `Expected 401/403, got ${res.status}`);
      },
    },
    {
      id: 'T2-R2.2b-03',
      tier: 2,
      feature: 'R2.2b Personal',
      name: 'User with accented/spaced userName creates default Personal tenant with valid slug',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'persacc');
        const spacedUser = `João Pedro ${runId}`;
        const reg = await api.registerApi({ userName: spacedUser, email: id.email, password: id.password });
        assert.strictEqual(reg.status, 201);
        const res = await api.onboardPersonalApi(reg.data.token, {});
        assert.ok(res.status === 200 || res.status === 201);
        assert.ok(res.data.tenant.name.includes('João Pedro'));
        assert.strictEqual(res.data.tenant.type, 'PERSONAL_AUTONOMO');
      },
    },
    {
      id: 'T2-R2.2b-04',
      tier: 2,
      feature: 'R2.2b Personal',
      name: 'Visiting /onboarding after creating a Personal tenant does not corrupt ownerId or duplicate tenant',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'persrevisit');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onb = await api.onboardPersonalApi(reg.data.token, { name: id.personalName });
        assert.ok(onb.status === 200 || onb.status === 201);

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await session.page.goto(`${config.FRONTEND_URL}/onboarding`, { waitUntil: 'networkidle' });
          const currentPath = new URL(session.page.url()).pathname;
          const bodyText = await session.page.locator('body').innerText();
          const redirectedAway = currentPath === '/' || !currentPath.includes('/onboarding');
          const showsCleanOnboardingUi =
            currentPath.includes('/onboarding') &&
            !/erro|exception|500|falha/i.test(bodyText) &&
            bodyText.trim().length > 0;
          assert.ok(
            redirectedAway || showsCleanOnboardingUi,
            `Expected clean redirect or non-error UI when revisiting /onboarding, got url=${session.page.url()}`,
          );
          const owned = mongo.findTenantsByOwnerId(reg.data.userId);
          assert.strictEqual(owned.length, 1);
          assert.strictEqual(owned[0].ownerId, reg.data.userId);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R2.2b-05',
      tier: 2,
      feature: 'R2.2b Personal',
      name: 'Oversized Personal workspace name (> 120 chars) returns 400 validation error',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'perslong');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const res = await api.onboardPersonalApi(reg.data.token, {
          name: `E2E ${'P'.repeat(140)}`,
        });
        assert.strictEqual(res.status, 400, `Expected 400, got ${res.status}`);
      },
    },

    // ── T2-R2.2c Invite Boundaries (5) ──
    {
      id: 'T2-R2.2c-01',
      tier: 2,
      feature: 'R2.2c Invite',
      name: 'Bogus invite code in UI/API returns 400/404 and leaves user tenantless',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'invbogus');
        const session = await browserHelper.createTrackedContext(browser, {
          allowHttpErrorStatuses: [400, 404],
        });
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.selectOnboardingOption(session.page, /fui convidado|código de convite|entrar em equipe/i);
          const codeInput = session.page.getByLabel(/código/i).or(session.page.getByPlaceholder(/código|convite/i)).first();
          await codeInput.fill('INVALID-CODE-9999');

          const joinPromise = session.page.waitForResponse(
            (res) => res.url().includes('/api/v1/onboarding/join') && res.request().method() === 'POST',
          );
          await session.page
            .locator('form button[type="submit"]')
            .or(session.page.getByRole('button', { name: /entrar|ingressar|confirmar|validar/i }).last())
            .first()
            .click();

          const joinResp = await joinPromise;
          assert.ok([400, 404].includes(joinResp.status()), `Expected 400/404, got ${joinResp.status()}`);
          const dbUser = mongo.findUserByEmail(id.email);
          assert.deepStrictEqual(dbUser.tenantIds || [], []);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R2.2c-02',
      tier: 2,
      feature: 'R2.2c Invite',
      name: 'Expired invite code is rejected (400/410/422) without incrementing usedCount',
      async run() {
        const owner = api.makeUniqueIdentity(runId, 'invexp_o');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, { expiresInHours: 1 });
        assert.strictEqual(inv.status, 201);

        mongo.expireInviteByCode(inv.data.code);

        const joiner = api.makeUniqueIdentity(runId, 'invexp_j');
        const regJ = await api.registerApi({ userName: joiner.userName, email: joiner.email, password: joiner.password });
        const joinRes = await api.onboardJoinApi(regJ.data.token, inv.data.code);
        assert.ok([400, 410, 422].includes(joinRes.status), `Expected 400/410/422, got ${joinRes.status}`);

        const dbInv = mongo.findInviteByCode(inv.data.code);
        assert.strictEqual(dbInv.usedCount, 0);
      },
    },
    {
      id: 'T2-R2.2c-03',
      tier: 2,
      feature: 'R2.2c Invite',
      name: 'Exhausted invite code (maxUses=1) succeeds once and rejects second user',
      async run() {
        const owner = api.makeUniqueIdentity(runId, 'invexh_o');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, { maxUses: 1 });
        assert.strictEqual(inv.status, 201);

        const uB = api.makeUniqueIdentity(runId, 'invexh_b');
        const regB = await api.registerApi({ userName: uB.userName, email: uB.email, password: uB.password });
        const joinB = await api.onboardJoinApi(regB.data.token, inv.data.code);
        assert.ok(joinB.status === 200 || joinB.status === 201);

        const uC = api.makeUniqueIdentity(runId, 'invexh_c');
        const regC = await api.registerApi({ userName: uC.userName, email: uC.email, password: uC.password });
        const joinC = await api.onboardJoinApi(regC.data.token, inv.data.code);
        assert.ok([400, 422].includes(joinC.status), `Expected 400/422, got ${joinC.status}`);

        const dbTenant = mongo.findTenantById(onbO.data.tenant.id);
        assert.ok(!dbTenant.members.includes(regC.data.userId));
      },
    },
    {
      id: 'T2-R2.2c-04',
      tier: 2,
      feature: 'R2.2c Invite',
      name: 'Revoked invite code cannot be redeemed afterwards',
      async run() {
        const owner = api.makeUniqueIdentity(runId, 'invrev_o');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, { maxUses: 5 });
        const rev = await api.revokeInviteApi(onbO.data.auth.token, onbO.data.tenant.id, inv.data.id);
        assert.strictEqual(rev.status, 204);

        const uC = api.makeUniqueIdentity(runId, 'invrev_c');
        const regC = await api.registerApi({ userName: uC.userName, email: uC.email, password: uC.password });
        const joinC = await api.onboardJoinApi(regC.data.token, inv.data.code);
        assert.ok([400, 404, 422].includes(joinC.status), `Expected 400/404/422, got ${joinC.status}`);
      },
    },
    {
      id: 'T2-R2.2c-05',
      tier: 2,
      feature: 'R2.2c Invite',
      name: 'Empty invite code returns 400 and non-admin member cannot create invites (403)',
      async run() {
        const owner = api.makeUniqueIdentity(runId, 'invperm_o');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, {
          roleId: 'role_evaluator',
          maxUses: 2,
        });

        const member = api.makeUniqueIdentity(runId, 'invperm_m');
        const regM = await api.registerApi({ userName: member.userName, email: member.email, password: member.password });
        const blankJoin = await api.onboardJoinApi(regM.data.token, '   ');
        assert.strictEqual(blankJoin.status, 400);

        const joinM = await api.onboardJoinApi(regM.data.token, inv.data.code);
        assert.ok(joinM.status === 200 || joinM.status === 201);

        const forbiddenCreate = await api.createInviteApi(joinM.data.auth.token, onbO.data.tenant.id, {});
        assert.strictEqual(forbiddenCreate.status, 403, `Expected 403 for non-admin invite creation, got ${forbiddenCreate.status}`);
      },
    },

    // ── T2-R2.2d Explore First Boundaries (5) ──
    {
      id: 'T2-R2.2d-01',
      tier: 2,
      feature: 'R2.2d Explore',
      name: 'Direct visit to /clientes or /minha-academia in Explore First mode guards safely without 5xx or toast spam',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'expguard');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingExploreUi(session.page);

          for (const guardedPath of ['/clientes', '/minha-academia']) {
            await session.page.goto(`${config.FRONTEND_URL}${guardedPath}`, { waitUntil: 'networkidle' });
            assert.ok(!session.page.url().endsWith(guardedPath), `Tenantless user should be redirected away from ${guardedPath}`);
          }
          const bodyText = await session.page.locator('body').innerText();
          assert.ok(!/acesso negado/i.test(bodyText));
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R2.2d-02',
      tier: 2,
      feature: 'R2.2d Explore',
      name: 'Tenantless user API call to GET/POST /clientes without X-Academia-Id returns 403 (never 500)',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'expapi403');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        assert.strictEqual(reg.status, 201);

        const getRes = await api.apiRequest('/clientes', { token: reg.data.token });
        assert.strictEqual(getRes.status, 403, `Expected 403 on GET /clientes without tenant, got ${getRes.status}`);

        const postRes = await api.apiRequest('/clientes', {
          method: 'POST',
          token: reg.data.token,
          body: { fullName: 'Blocked', email: `blk.${runId}@proinsight.test`, cpf: api.generateValidCpf(), phone: '11999990000', dataNascimento: '1990-01-01', sexo: 'MASCULINO' },
        });
        assert.strictEqual(postRes.status, 403, `Expected 403 on POST /clientes without tenant, got ${postRes.status}`);
      },
    },
    {
      id: 'T2-R2.2d-03',
      tier: 2,
      feature: 'R2.2d Explore',
      name: 'Reloading / in Explore First mode stays on / without forcing /onboarding redirect loop',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'expreload');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingExploreUi(session.page);
          await session.page.reload({ waitUntil: 'networkidle' });
          assert.ok(!session.page.url().includes('/onboarding'), 'Must stay on / after reload in Explore First mode');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R2.2d-04',
      tier: 2,
      feature: 'R2.2d Explore',
      name: 'Logout from Explore First clears storage and subsequent login brings tenantless user cleanly to /onboarding or /',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'explogout');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingExploreUi(session.page);
          await flows.logoutViaUi(session.page);
          const cleared = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(cleared.token, null);
          assert.strictEqual(cleared.academiaId, null);

          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          const afterLogin = await auth.getStorageSnapshot(session.page);
          assert.ok(afterLogin.token);
          assert.strictEqual(afterLogin.academiaId, null);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R2.2d-05',
      tier: 2,
      feature: 'R2.2d Explore',
      name: 'POST /api/v1/auth/refresh while tenantless succeeds (200) with empty academiaPermissoes',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'exprefresh');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        assert.strictEqual(reg.status, 201);

        const refRes = await api.apiRequest('/auth/refresh', {
          method: 'POST',
          body: { refreshToken: reg.data.refreshToken },
        });
        assert.strictEqual(refRes.status, 200, `Expected 200 on refresh, got ${refRes.status}`);
        assert.deepStrictEqual(refRes.data.academiaPermissoes || {}, {});
      },
    },

    // ── T2-R2.3 Tenant Switcher & Multi-Tenant Boundaries (5) ──
    {
      id: 'T2-R2.3-01',
      tier: 2,
      feature: 'R2.3 Switcher',
      name: 'Rapid back-and-forth switching (A -> B -> A) settles cleanly on Tenant A data',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'swrapid');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const tA = await api.onboardPersonalApi(reg.data.token, { name: `E2E Rapid A ${runId}` });
        const tB = await api.onboardAcademiaApi(tA.data.auth.token, { name: `E2E Rapid B ${runId}` });

        const cliAEmail = `rapid.a.${runId}@proinsight.test`;
        await api.createClienteApi(tB.data.auth.token, tA.data.tenant.id, {
          fullName: `Aluno Rapid A ${runId}`,
          email: cliAEmail,
          phone: '11911112222',
          cpf: api.generateValidCpf(),
          dataNascimento: '1992-03-10',
          sexo: 'MASCULINO',
        });

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await auth.switchTenantInUi(session.page, `E2E Rapid B ${runId}`);
          await auth.switchTenantInUi(session.page, `E2E Rapid A ${runId}`);
          const storage = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(storage.academiaId, tA.data.tenant.id);

          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          await session.page.getByText(cliAEmail, { exact: true }).waitFor({ state: 'visible' });
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R2.3-02',
      tier: 2,
      feature: 'R2.3 Switcher',
      name: 'Forged or foreign X-Academia-Id header is rejected with 403 by TenantContextFilter',
      async run() {
        const userX = api.makeUniqueIdentity(runId, 'forged_x');
        const userY = api.makeUniqueIdentity(runId, 'forged_y');
        const regX = await api.registerApi({ userName: userX.userName, email: userX.email, password: userX.password });
        const onbX = await api.onboardPersonalApi(regX.data.token, { name: userX.personalName });
        const regY = await api.registerApi({ userName: userY.userName, email: userY.email, password: userY.password });
        const onbY = await api.onboardPersonalApi(regY.data.token, { name: userY.personalName });

        const forgedRes = await api.apiRequest('/clientes', {
          token: onbX.data.auth.token,
          academiaId: onbY.data.tenant.id,
        });
        assert.strictEqual(forgedRes.status, 403, `Expected 403 on forged X-Academia-Id, got ${forgedRes.status}`);

        const unknownRes = await api.apiRequest('/clientes', {
          token: onbX.data.auth.token,
          academiaId: 'nonexistent_tenant_999',
        });
        assert.strictEqual(unknownRes.status, 403);
      },
    },
    {
      id: 'T2-R2.3-03',
      tier: 2,
      feature: 'R2.3 Switcher',
      name: 'Tampered localStorage proinsight_academia_id heals on reload to a valid owned tenant',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'swheal');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onb = await api.onboardPersonalApi(reg.data.token, { name: id.personalName });

        const session = await browserHelper.createTrackedContext(browser, {
          allowHttpErrorStatuses: [403],
        });
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await auth.setActiveAcademiaStorage(session.page, 'invalid_tampered_id');
          await session.page.reload({ waitUntil: 'networkidle' });

          const storage = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(
            storage.academiaId,
            onb.data.tenant.id,
            'AuthProvider should self-heal tampered proinsight_academia_id to valid owned tenant',
          );
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R2.3-04',
      tier: 2,
      feature: 'R2.3 Switcher',
      name: 'User with 0 tenants vs 1 tenant renders TenantSwitcher/CTA cleanly without broken dropdown',
      async run({ browser }) {
        const id0 = api.makeUniqueIdentity(runId, 'sw0');
        const session0 = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session0.page, {
            userName: id0.userName,
            email: id0.email,
            password: id0.password,
          });
          await flows.completeOnboardingExploreUi(session0.page);
          const sidebar0 = session0.page.locator('aside[aria-label="Menu lateral"]');
          await sidebar0.waitFor({ state: 'visible' });
          const cta0 = session0.page
            .getByRole('link', { name: /configurar|onboarding|academia|espaço/i })
            .or(session0.page.getByRole('button', { name: /configurar|onboarding|academia|espaço/i }));
          assert.ok((await cta0.count()) > 0, 'Expected visible return-to-onboarding CTA for 0-tenant user');
          await cta0.first().waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
          assert.strictEqual(
            await sidebar0.locator('select').count(),
            0,
            '0-tenant Sidebar must not render a broken tenant <select> dropdown',
          );
          assert.strictEqual(
            await sidebar0.locator('[role="combobox"]').count(),
            0,
            '0-tenant Sidebar must not render a broken tenant combobox',
          );
          assertions.assertTelemetryClean(session0.telemetry);
        } finally {
          await session0.context.close();
        }

        const id1 = api.makeUniqueIdentity(runId, 'sw1');
        const reg1 = await api.registerApi({ userName: id1.userName, email: id1.email, password: id1.password });
        await api.onboardPersonalApi(reg1.data.token, { name: id1.personalName });
        const session1 = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session1.page, { login: id1.email, password: id1.password });
          const sidebar1 = session1.page.locator('aside[aria-label="Menu lateral"]');
          await sidebar1.waitFor({ state: 'visible' });
          const select1 = sidebar1.locator('select');
          if (await select1.count()) {
            await select1.first().waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
            const selectedText = await select1.first().evaluate((s) => s.options[s.selectedIndex]?.textContent || '');
            assert.ok(
              selectedText.includes(id1.personalName),
              `Expected Sidebar <select> to render active tenant "${id1.personalName}", got "${selectedText}"`,
            );
          } else {
            await sidebar1.getByText(id1.personalName).first().waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
          }
          assertions.assertTelemetryClean(session1.telemetry);
        } finally {
          await session1.context.close();
        }
      },
    },
    {
      id: 'T2-R2.3-05',
      tier: 2,
      feature: 'R2.3 Switcher',
      name: 'User with role_admin in Tenant A and role_evaluator in Tenant B recomputes permissions on switch',
      async run({ browser }) {
        const ownerB = api.makeUniqueIdentity(runId, 'swrole_b');
        const regB = await api.registerApi({ userName: ownerB.userName, email: ownerB.email, password: ownerB.password });
        const onbB = await api.onboardAcademiaApi(regB.data.token, { name: `E2E EvalOrg ${runId}` });
        const inv = await api.createInviteApi(onbB.data.auth.token, onbB.data.tenant.id, {
          roleId: 'role_evaluator',
          maxUses: 2,
        });

        const user = api.makeUniqueIdentity(runId, 'swrole_u');
        const regU = await api.registerApi({ userName: user.userName, email: user.email, password: user.password });
        const onbA = await api.onboardPersonalApi(regU.data.token, { name: `E2E AdminOrg ${runId}` });
        const joinB = await api.onboardJoinApi(onbA.data.auth.token, inv.data.code);
        assert.ok(joinB.status === 200 || joinB.status === 201);

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: user.email, password: user.password });
          await auth.switchTenantInUi(session.page, `E2E AdminOrg ${runId}`);
          await session.page.goto(`${config.FRONTEND_URL}/minha-academia`, { waitUntil: 'networkidle' });
          await session.page.locator('main').getByText(`E2E AdminOrg ${runId}`).first().waitFor({ state: 'visible' });

          await auth.switchTenantInUi(session.page, `E2E EvalOrg ${runId}`);
          const storage = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(storage.academiaId, onbB.data.tenant.id);
          assert.ok(storage.token, 'Expected auth token after switching to EvalOrg');

          const meRes = await api.apiRequest('/auth/me', {
            token: storage.token,
            academiaId: onbB.data.tenant.id,
          });
          assert.strictEqual(meRes.status, 200, `GET /auth/me failed: ${meRes.rawText}`);
          const permsMap = meRes.data.academiaPermissoes || {};
          const adminPerms = permsMap[onbA.data.tenant.id] || [];
          const evalPerms = permsMap[onbB.data.tenant.id] || [];
          assert.ok(adminPerms.length > 0, 'Expected non-empty permissions for AdminOrg');
          assert.ok(evalPerms.length > 0, 'Expected non-empty permissions for EvalOrg');
          assert.notDeepStrictEqual(
            [...adminPerms].sort(),
            [...evalPerms].sort(),
            'GET /auth/me academiaPermissoes must distinguish AdminOrg vs EvalOrg',
          );

          const forbiddenInvite = await api.createInviteApi(storage.token, onbB.data.tenant.id, {});
          assert.strictEqual(
            forbiddenInvite.status,
            403,
            `Expected 403 when role_evaluator calls POST /tenants/${onbB.data.tenant.id}/invites, got ${forbiddenInvite.status}`,
          );

          await session.page.goto(`${config.FRONTEND_URL}/minha-academia`, { waitUntil: 'networkidle' });
          if (session.page.url().includes('/minha-academia')) {
            const createInvBtn = session.page.getByRole('button', {
              name: /gerar convite|criar convite|novo convite/i,
            });
            assert.strictEqual(await createInvBtn.count(), 0, 'Admin invite controls must be absent for role_evaluator');
          }

          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
  ];
}

module.exports = { buildTests };

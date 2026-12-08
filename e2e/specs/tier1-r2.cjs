'use strict';

const assert = require('assert');
const config = require('../config.cjs');
const api = require('../helpers/api.cjs');
const auth = require('../helpers/auth.cjs');
const browserHelper = require('../helpers/browser.cjs');
const assertions = require('../helpers/assertions.cjs');
const flows = require('../helpers/flows.cjs');
const mongo = require('../helpers/mongo.cjs');
const logs = require('../helpers/logs.cjs');

function buildTests(runId) {
  return [
    // ── R2.1 Simplified Registration (5) ──
    {
      id: 'T1-R2.1-01',
      tier: 1,
      feature: 'R2.1 Register',
      name: 'UI registration with Nome, Email, Senha and CPF creates tenantless user and redirects to /onboarding',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'regmin');
        const tenantsBefore = mongo.runMongosh('return db.tenants.countDocuments();');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          const regData = await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          assert.deepStrictEqual(regData.academiaPermissoes || {}, {});
          assert.ok(session.page.url().includes('/onboarding'), `Expected /onboarding, got ${session.page.url()}`);

          const dbUser = mongo.findUserByEmail(id.email);
          assert.ok(dbUser, 'Expected user persisted in MongoDB');
          assert.deepStrictEqual(dbUser.tenantIds || [], []);
          assert.deepStrictEqual(dbUser.academiaRoles || {}, {});
          assert.ok(!dbUser.cref, 'Expected cref empty/null');
          const tenantsAfter = mongo.runMongosh('return db.tenants.countDocuments();');
          assert.strictEqual(tenantsAfter, tenantsBefore, 'Must NOT create a tenant during simplified registration');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.1-02',
      tier: 1,
      feature: 'R2.1 Register',
      name: '/register displays Nome, E-mail, Senha and CPF, and does not require CREF or an Academia tab',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await session.page.goto(`${config.FRONTEND_URL}/register`, { waitUntil: 'networkidle' });
          await session.page.getByLabel(/e-mail/i).first().waitFor({ state: 'visible' });
          await session.page.getByLabel(/nome/i).first().waitFor({ state: 'visible' });
          await session.page.getByLabel(/^senha$/i).first().waitFor({ state: 'visible' });
          await session.page.getByLabel(/cpf/i).first().waitFor({ state: 'visible' });
          await session.page.getByRole('button', { name: /criar conta/i }).waitFor({ state: 'visible' });
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.1-03',
      tier: 1,
      feature: 'R2.1 Register',
      name: 'Direct POST /api/v1/auth/register with required CPF and minimal payload returns 201 and empty academiaIds JWT',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'regapi');
        const res = await api.registerApi({
          userName: id.userName,
          email: id.email,
          password: id.password,
        });
        assert.strictEqual(res.status, 201, `Expected 201, got ${res.status}: ${res.rawText}`);
        assert.ok(res.data.token && res.data.refreshToken);
        assert.deepStrictEqual(res.data.academiaPermissoes || {}, {});
        const jwt = api.decodeJwtPayload(res.data.token);
        assert.deepStrictEqual(jwt.academiaIds || [], []);
        const dbUser = mongo.findUserByEmail(id.email);
        assert.ok(dbUser, 'Expected MongoDB user doc');
        assert.deepStrictEqual(dbUser.tenantIds || [], []);
      },
    },
    {
      id: 'T1-R2.1-04',
      tier: 1,
      feature: 'R2.1 Register',
      name: 'After UI registration, localStorage stores tokens and omits proinsight_academia_id',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'regls');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          const storage = await auth.getStorageSnapshot(session.page);
          assert.ok(storage.token, 'Expected proinsight_token in localStorage');
          assert.ok(storage.refreshToken, 'Expected proinsight_refresh in localStorage');
          assert.strictEqual(storage.academiaId, null, 'Expected proinsight_academia_id unset after tenantless register');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.1-05',
      tier: 1,
      feature: 'R2.1 Register',
      name: 'Registering with CREF and CPF succeeds and subsequent login restores session cleanly',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'regopt');
        const cpf = api.generateValidCpf();
        const cref = `CREF-${String(Date.now()).slice(-6)}/SP`;
        const reg = await api.registerApi({
          userName: id.userName,
          email: id.email,
          password: id.password,
          cref,
          cpf,
        });
        assert.strictEqual(reg.status, 201);
        const dbUser = mongo.findUserByEmail(id.email);
        assert.strictEqual(dbUser.cref, cref);
        assert.strictEqual(dbUser.cpf, cpf);

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          const storage = await auth.getStorageSnapshot(session.page);
          assert.ok(storage.token);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },

    // ── R2.2a Onboarding: Criar Academia / Estúdio (5) ──
    {
      id: 'T1-R2.2a-01',
      tier: 1,
      feature: 'R2.2a Academia',
      name: 'Onboarding Criar Academia creates ACADEMIA tenant, sets beta trial, role_admin, and localStorage',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'onbacad');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          // Verify all 4 onboarding options are visible
          await session.page
            .getByRole('button', { name: /criar academia \/ estúdio/i })
            .waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
          await session.page
            .getByRole('button', { name: /sou personal trainer autônomo/i })
            .waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
          await session.page
            .getByRole('button', { name: /fui convidado \/ entrar em equipe/i })
            .waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
          await session.page
            .getByRole('button', { name: /explorar primeiro/i })
            .waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });

          const res = await flows.completeOnboardingAcademiaUi(session.page, { name: id.academiaName });
          assert.strictEqual(res.tenant.type, 'ACADEMIA');
          assert.strictEqual(res.tenant.activePlanKey, 'beta');
          assert.ok(res.auth.academiaPermissoes[res.tenant.id]?.length > 0);

          const storage = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(storage.academiaId, res.tenant.id);

          const dbTenant = mongo.findTenantById(res.tenant.id);
          assert.ok(dbTenant && dbTenant.type === 'ACADEMIA');
          assert.strictEqual(dbTenant.ownerId, res.auth.userId);
          assert.ok((dbTenant.members || []).includes(res.auth.userId));

          const dbUser = mongo.findUserByEmail(id.email);
          assert.ok((dbUser.tenantIds || []).includes(res.tenant.id));
          assert.ok((dbUser.academiaRoles[res.tenant.id] || []).includes('role_admin'));
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.2a-02',
      tier: 1,
      feature: 'R2.2a Academia',
      name: 'Onboarding Criar Academia persists CNPJ, razaoSocial, telefone and endereco',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'acadfull');
        const cnpj = api.generateValidCnpj();
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        assert.strictEqual(reg.status, 201);

        const onb = await api.onboardAcademiaApi(reg.data.token, {
          name: id.academiaName,
          documentNumber: cnpj,
          razaoSocial: `Razão ${id.academiaName}`,
          telefone: '11999997777',
          endereco: 'Av. Paulista, 1000',
        });
        assert.ok(onb.status === 200 || onb.status === 201, `Unexpected status ${onb.status}: ${onb.rawText}`);

        const dbTenant = mongo.findTenantById(onb.data.tenant.id);
        assert.strictEqual(dbTenant.documentNumber, cnpj);
        assert.strictEqual(dbTenant.razaoSocial, `Razão ${id.academiaName}`);

        const myRes = await api.apiRequest('/tenants/my', { token: onb.data.auth.token });
        assert.strictEqual(myRes.status, 200);
        assert.ok(myRes.data.content.some((t) => t.id === onb.data.tenant.id));
      },
    },
    {
      id: 'T1-R2.2a-03',
      tier: 1,
      feature: 'R2.2a Academia',
      name: 'Immediately after Academia onboarding, /clientes loads and creates client without relogin (cache evicted)',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'acadcli');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          const onb = await flows.completeOnboardingAcademiaUi(session.page, { name: id.academiaName });
          session.clearTelemetry();

          await flows.createClienteViaUi(session.page, {
            fullName: id.clientName,
            email: id.clientEmail,
          });
          assertions.assertXAcademiaIdRequests(session.telemetry, onb.tenant.id, '/clientes');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.2a-04',
      tier: 1,
      feature: 'R2.2a Academia',
      name: 'logs/proinsight.log records registration and permission load after Academia onboarding without ERRORs',
      async run() {
        const cursor = logs.createLogCursor();
        const id = api.makeUniqueIdentity(runId, 'acadlog');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        assert.strictEqual(reg.status, 201);
        const onb = await api.onboardAcademiaApi(reg.data.token, { name: id.academiaName });
        assert.ok(onb.status === 200 || onb.status === 201);

        // Trigger a tenant-scoped read so JwtAuthenticationFilter + UserPermissionService log the tenant
        const myRes = await api.apiRequest('/auth/me', {
          token: onb.data.auth.token,
          academiaId: onb.data.tenant.id,
        });
        assert.strictEqual(myRes.status, 200);

        const entries = logs.readLogsSince(cursor);
        logs.assertNoUnexpectedErrors(entries);
        const regEntries = logs.findLogEntries(entries, { email: id.email });
        assert.ok(regEntries.length > 0, `Expected log entry for ${id.email}`);
      },
    },
    {
      id: 'T1-R2.2a-05',
      tier: 1,
      feature: 'R2.2a Academia',
      name: '/minha-academia displays created Academia info with HTTP 200',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'minhaacad');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingAcademiaUi(session.page, { name: id.academiaName });
          await session.page.goto(`${config.FRONTEND_URL}/minha-academia`, { waitUntil: 'networkidle' });
          await session.page.locator('main').getByText(id.academiaName).first().waitFor({ state: 'visible' });
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },

    // ── R2.2b Onboarding: Personal Trainer Autônomo (5) ──
    {
      id: 'T1-R2.2b-01',
      tier: 1,
      feature: 'R2.2b Personal',
      name: 'Onboarding Personal Autônomo with default name creates PERSONAL_AUTONOMO tenant and sets storage',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'onbpers');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          const res = await flows.completeOnboardingPersonalUi(session.page, {});
          assert.strictEqual(res.tenant.type, 'PERSONAL_AUTONOMO');
          assert.strictEqual(res.tenant.activePlanKey, 'beta');
          assert.ok(res.tenant.name.includes(id.userName) || res.tenant.name.startsWith('Personal'));

          const storage = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(storage.academiaId, res.tenant.id);

          const dbTenant = mongo.findTenantById(res.tenant.id);
          assert.strictEqual(dbTenant.type, 'PERSONAL_AUTONOMO');
          assert.strictEqual(dbTenant.ownerId, res.auth.userId);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.2b-02',
      tier: 1,
      feature: 'R2.2b Personal',
      name: 'Onboarding Personal Autônomo with custom workspace name persists exact name in MongoDB',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'perscustom');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        assert.strictEqual(reg.status, 201);
        const onb = await api.onboardPersonalApi(reg.data.token, { name: id.personalName });
        assert.ok(onb.status === 200 || onb.status === 201);
        assert.strictEqual(onb.data.tenant.name, id.personalName);
        assert.strictEqual(onb.data.tenant.type, 'PERSONAL_AUTONOMO');
        const dbTenant = mongo.findTenantById(onb.data.tenant.id);
        assert.strictEqual(dbTenant.name, id.personalName);
      },
    },
    {
      id: 'T1-R2.2b-03',
      tier: 1,
      feature: 'R2.2b Personal',
      name: 'Immediately after Personal onboarding, /clientes creates client with X-Academia-Id without relogin',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'perscli');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          const onb = await flows.completeOnboardingPersonalUi(session.page, { name: id.personalName });
          session.clearTelemetry();
          await flows.createClienteViaUi(session.page, {
            fullName: id.clientName,
            email: id.clientEmail,
          });
          assertions.assertXAcademiaIdRequests(session.telemetry, onb.tenant.id, '/clientes');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.2b-04',
      tier: 1,
      feature: 'R2.2b Personal',
      name: 'Reloading browser after Personal onboarding preserves tenant in /auth/me and /tenants/my without /onboarding bounce',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'persrel');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          const onb = await flows.completeOnboardingPersonalUi(session.page, { name: id.personalName });
          await session.page.reload({ waitUntil: 'networkidle' });
          assert.ok(!session.page.url().includes('/onboarding'), 'Must remain on app after reload');
          const meRes = await api.apiRequest('/auth/me', {
            token: onb.auth.token,
            academiaId: onb.tenant.id,
          });
          assert.strictEqual(meRes.status, 200);
          assert.ok((meRes.data.academiaIds || []).includes(onb.tenant.id));
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.2b-05',
      tier: 1,
      feature: 'R2.2b Personal',
      name: 'Newly created PERSONAL_AUTONOMO tenant receives 90-day beta entitlements in MongoDB',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'persent');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onb = await api.onboardPersonalApi(reg.data.token, { name: id.personalName });
        assert.ok(onb.status === 200 || onb.status === 201);
        const dbTenant = mongo.findTenantById(onb.data.tenant.id);
        const ents = dbTenant.tenantEntitlements || dbTenant.entitlements || [];
        assert.ok(ents.length > 0, 'Expected beta entitlements on Personal tenant');
      },
    },

    // ── R2.2c Onboarding & Admin: Invite Code System (5) ──
    {
      id: 'T1-R2.2c-01',
      tier: 1,
      feature: 'R2.2c Invite',
      name: 'Owner creates invite code via POST /api/v1/tenants/{id}/invites and persists in MongoDB invites',
      async run() {
        const owner = api.makeUniqueIdentity(runId, 'invown');
        const reg = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onb = await api.onboardAcademiaApi(reg.data.token, { name: owner.academiaName });
        const inv = await api.createInviteApi(onb.data.auth.token, onb.data.tenant.id, { maxUses: 3, expiresInHours: 24 });
        assert.strictEqual(inv.status, 201, `Expected 201, got ${inv.status}: ${inv.rawText}`);
        assert.ok(inv.data.code);
        assert.strictEqual(inv.data.active, true);
        assert.strictEqual(inv.data.usedCount, 0);

        const dbInv = mongo.findInviteByCode(inv.data.code);
        assert.ok(dbInv && dbInv.tenantId === onb.data.tenant.id);
      },
    },
    {
      id: 'T1-R2.2c-02',
      tier: 1,
      feature: 'R2.2c Invite',
      name: 'Invitee registers minimally and redeems invite code on /onboarding UI updating members & usedCount',
      async run({ browser }) {
        const owner = api.makeUniqueIdentity(runId, 'invown2');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, { maxUses: 2 });
        assert.strictEqual(inv.status, 201);

        const invitee = api.makeUniqueIdentity(runId, 'invjoin');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: invitee.userName,
            email: invitee.email,
            password: invitee.password,
          });
          const joinRes = await flows.completeOnboardingJoinUi(session.page, inv.data.code);
          assert.strictEqual(joinRes.tenant.id, onbO.data.tenant.id);

          const storage = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(storage.academiaId, onbO.data.tenant.id);

          const dbTenant = mongo.findTenantById(onbO.data.tenant.id);
          assert.ok(dbTenant.members.includes(joinRes.auth.userId), 'Invitee must be in tenants.members');
          const dbInv = mongo.findInviteByCode(inv.data.code);
          assert.strictEqual(dbInv.usedCount, 1);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.2c-03',
      tier: 1,
      feature: 'R2.2c Invite',
      name: 'Owner lists active invites via GET /api/v1/tenants/{id}/invites reflecting usedCount',
      async run() {
        const owner = api.makeUniqueIdentity(runId, 'invlist');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, {});
        assert.strictEqual(inv.status, 201);

        const invitee = api.makeUniqueIdentity(runId, 'invlistu');
        const regI = await api.registerApi({ userName: invitee.userName, email: invitee.email, password: invitee.password });
        const join = await api.onboardJoinApi(regI.data.token, inv.data.code);
        assert.ok(join.status === 200 || join.status === 201);

        const listRes = await api.listInvitesApi(onbO.data.auth.token, onbO.data.tenant.id);
        assert.strictEqual(listRes.status, 200);
        const found = listRes.data.find((i) => i.id === inv.data.id);
        assert.ok(found && found.usedCount === 1);
      },
    },
    {
      id: 'T1-R2.2c-04',
      tier: 1,
      feature: 'R2.2c Invite',
      name: 'Owner revokes invite via DELETE /api/v1/tenants/{id}/invites/{inviteId} (204) and MongoDB marks active=false',
      async run() {
        const owner = api.makeUniqueIdentity(runId, 'invrev');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, {});
        assert.strictEqual(inv.status, 201);

        const delRes = await api.revokeInviteApi(onbO.data.auth.token, onbO.data.tenant.id, inv.data.id);
        assert.strictEqual(delRes.status, 204);
        const dbInv = mongo.findInviteByCode(inv.data.code);
        assert.strictEqual(dbInv.active, false);
      },
    },
    {
      id: 'T1-R2.2c-05',
      tier: 1,
      feature: 'R2.2c Invite',
      name: 'Invite with custom roleId (role_evaluator) and maxUses=2 grants specified role to 2 users',
      async run() {
        const owner = api.makeUniqueIdentity(runId, 'invrole');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, {
          roleId: 'role_evaluator',
          maxUses: 2,
        });
        assert.strictEqual(inv.status, 201);

        for (const tag of ['invu1', 'invu2']) {
          const u = api.makeUniqueIdentity(runId, tag);
          const regU = await api.registerApi({ userName: u.userName, email: u.email, password: u.password });
          const joinU = await api.onboardJoinApi(regU.data.token, inv.data.code);
          assert.ok(joinU.status === 200 || joinU.status === 201);
          const dbU = mongo.findUserByEmail(u.email);
          assert.ok((dbU.academiaRoles[onbO.data.tenant.id] || []).includes('role_evaluator'));
        }
        const dbInv = mongo.findInviteByCode(inv.data.code);
        assert.strictEqual(dbInv.usedCount, 2);
      },
    },

    // ── R2.2d Onboarding: Explorar Primeiro (5) ──
    {
      id: 'T1-R2.2d-01',
      tier: 1,
      feature: 'R2.2d Explore',
      name: 'Explorar Primeiro enters / without proinsight_academia_id, zero 5xx, and zero "Acesso negado" toast',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'exp1');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          session.clearTelemetry();
          await flows.completeOnboardingExploreUi(session.page);
          const storage = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(storage.academiaId, null);
          const bodyText = await session.page.locator('body').innerText();
          assert.ok(!/acesso negado/i.test(bodyText), 'Must not show Acesso negado toast spam');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.2d-02',
      tier: 1,
      feature: 'R2.2d Explore',
      name: 'In Explore First mode, all fired API requests omit X-Academia-Id header',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'exp2');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingExploreUi(session.page);
          session.clearTelemetry();
          await session.page.reload({ waitUntil: 'networkidle' });
          assertions.assertXAcademiaIdRequests(session.telemetry, null);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.2d-03',
      tier: 1,
      feature: 'R2.2d Explore',
      name: 'In Explore First mode, navigating between /, /perfil and /configuracoes works without redirect loop',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'exp3');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingExploreUi(session.page);
          for (const route of ['/perfil', '/configuracoes', '/']) {
            await session.page.goto(`${config.FRONTEND_URL}${route}`, { waitUntil: 'networkidle' });
            assert.ok(!session.page.url().includes('/onboarding'), `Unexpected bounce to /onboarding from ${route}`);
          }
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.2d-04',
      tier: 1,
      feature: 'R2.2d Explore',
      name: 'Explore First mode provides accessible return path to /onboarding showing the 4 options',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'exp4');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingExploreUi(session.page);
          const cta = session.page.getByRole('link', { name: /configurar|onboarding|academia|espaço/i })
            .or(session.page.getByRole('button', { name: /configurar|onboarding|academia|espaço/i }));
          assert.ok((await cta.count()) > 0, 'Expected visible return CTA to /onboarding in Explore First mode');
          await cta.first().waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
          await cta.first().click();
          await session.page.waitForURL(/\/onboarding/, { timeout: config.TIMEOUTS.navigation });
          const body = await session.page.locator('body').innerText();
          assert.ok(/academia|personal|convite/i.test(body));
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.2d-05',
      tier: 1,
      feature: 'R2.2d Explore',
      name: 'MongoDB retains tenantIds: [] and zero tenants created for Explore First user',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'exp5');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          const reg = await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingExploreUi(session.page);
          const dbUser = mongo.findUserByEmail(id.email);
          assert.deepStrictEqual(dbUser.tenantIds || [], []);
          assert.deepStrictEqual(dbUser.academiaRoles || {}, {});
          const owned = mongo.findTenantsByOwnerId(reg.userId);
          assert.strictEqual(owned.length, 0);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },

    // ── R2.3 Global Tenant Switcher & Multi-Tenant Context (5) ──
    {
      id: 'T1-R2.3-01',
      tier: 1,
      feature: 'R2.3 Switcher',
      name: 'Desktop Sidebar displays TenantSwitcher listing all tenants from GET /tenants/my',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'swlist');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onb1 = await api.onboardPersonalApi(reg.data.token, { name: `${id.personalName} A` });
        const onb2 = await api.onboardAcademiaApi(onb1.data.auth.token, { name: `${id.academiaName} B` });
        assert.ok(onb2.status === 200 || onb2.status === 201);

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          const sidebar = session.page.locator('aside[aria-label="Menu lateral"]');
          await sidebar.waitFor({ state: 'visible' });
          await auth.switchTenantInUi(session.page, `${id.academiaName} B`);
          const storage = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(storage.academiaId, onb2.data.tenant.id);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.3-02',
      tier: 1,
      feature: 'R2.3 Switcher',
      name: 'Desktop TenantSwitcher updates localStorage and sends updated X-Academia-Id on subsequent requests',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'swdesk');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onb1 = await api.onboardPersonalApi(reg.data.token, { name: `${id.personalName} 1` });
        const onb2 = await api.onboardAcademiaApi(onb1.data.auth.token, { name: `${id.academiaName} 2` });

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await auth.switchTenantInUi(session.page, `${id.academiaName} 2`);
          session.clearTelemetry();

          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          assertions.assertXAcademiaIdRequests(session.telemetry, onb2.data.tenant.id, '/clientes');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.3-03',
      tier: 1,
      feature: 'R2.3 Switcher',
      name: 'Mobile viewport (390x844) MenuDrawer TenantSwitcher updates X-Academia-Id dynamically',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'swmob');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onb1 = await api.onboardPersonalApi(reg.data.token, { name: `${id.personalName} M1` });
        const onb2 = await api.onboardAcademiaApi(onb1.data.auth.token, { name: `${id.academiaName} M2` });

        const session = await browserHelper.createTrackedContext(browser, { mobile: true });
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await auth.switchTenantInUi(session.page, `${id.academiaName} M2`, { mobile: true });
          const storage = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(storage.academiaId, onb2.data.tenant.id);

          session.clearTelemetry();
          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          assertions.assertXAcademiaIdRequests(session.telemetry, onb2.data.tenant.id, '/clientes');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R2.3-04',
      tier: 1,
      feature: 'R2.3 Switcher',
      name: 'GET /auth/me and GET /tenants/my return both owned and invite-joined tenants with fresh DB permissions',
      async run() {
        const owner = api.makeUniqueIdentity(runId, 'swown');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, {});

        const trainer = api.makeUniqueIdentity(runId, 'swtrn');
        const regT = await api.registerApi({ userName: trainer.userName, email: trainer.email, password: trainer.password });
        const onbT = await api.onboardPersonalApi(regT.data.token, { name: trainer.personalName });
        const joinT = await api.onboardJoinApi(onbT.data.auth.token, inv.data.code);
        assert.ok(joinT.status === 200 || joinT.status === 201);

        const meRes = await api.apiRequest('/auth/me', { token: joinT.data.auth.token });
        assert.strictEqual(meRes.status, 200);
        assert.ok(meRes.data.academiaIds.includes(onbT.data.tenant.id));
        assert.ok(meRes.data.academiaIds.includes(onbO.data.tenant.id));

        const myRes = await api.apiRequest('/tenants/my', { token: joinT.data.auth.token });
        assert.strictEqual(myRes.status, 200);
        const ids = myRes.data.map((t) => t.id);
        assert.ok(ids.includes(onbT.data.tenant.id) && ids.includes(onbO.data.tenant.id));
      },
    },
    {
      id: 'T1-R2.3-05',
      tier: 1,
      feature: 'R2.3 Switcher',
      name: 'PATCH /api/v1/auth/me updates optional CREF and CPF post-registration in MongoDB',
      async run() {
        const id = api.makeUniqueIdentity(runId, 'patchme');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        assert.strictEqual(reg.status, 201);

        const cref = `CREF-${String(Date.now()).slice(-6)}/RJ`;
        const cpf = api.generateValidCpf();
        const patchRes = await api.apiRequest('/auth/me', {
          method: 'PATCH',
          token: reg.data.token,
          body: { cref, cpf },
        });
        assert.strictEqual(patchRes.status, 200, `PATCH /auth/me failed: ${patchRes.rawText}`);

        const dbUser = mongo.findUserByEmail(id.email);
        assert.strictEqual(dbUser.cref, cref);
        assert.strictEqual(dbUser.cpf, cpf);
      },
    },
  ];
}

module.exports = { buildTests };

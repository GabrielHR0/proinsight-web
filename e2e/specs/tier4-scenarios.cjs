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
    {
      id: 'T4-01',
      tier: 4,
      feature: 'Full Multi-User Academia Owner + Invited Personal Trainer Lifecycle',
      name: 'Owner & Personal Trainer complete end-to-end onboarding, invite, isolation, logs & MongoDB audit',
      async run({ browser }) {
        const logCursor = logs.createLogCursor();
        const owner = api.makeUniqueIdentity(runId, 't4_owner');
        const trainer = api.makeUniqueIdentity(runId, 't4_trainer');

        const ctxOwner = await browserHelper.createTrackedContext(browser);
        const ctxTrainer = await browserHelper.createTrackedContext(browser);

        try {
          // 1. Owner registers minimally -> /onboarding
          const regO = await auth.registerViaUi(ctxOwner.page, {
            userName: owner.userName,
            email: owner.email,
            password: owner.password,
          });
          let dbOwner = mongo.findUserByEmail(owner.email);
          assert.deepStrictEqual(dbOwner.tenantIds || [], []);

          // 2. Owner creates Academia
          const acadName = `E2E Academia T401 ${runId}`;
          const onbO = await flows.completeOnboardingAcademiaUi(ctxOwner.page, { name: acadName });
          const tenantAId = onbO.tenant.id;
          const dbTenantA = mongo.findTenantById(tenantAId);
          assert.strictEqual(dbTenantA.type, 'ACADEMIA');
          assert.strictEqual(dbTenantA.activePlanKey, 'beta');
          assert.strictEqual(dbTenantA.ownerId, regO.userId);

          // 3. Owner creates Student A -> lowercase email check
          const studentAEmail = `aluno.academia.${runId}@proinsight.test`;
          await flows.createClienteViaUi(ctxOwner.page, {
            fullName: `Aluno Academia ${runId}`,
            email: studentAEmail,
          });
          await assertions.assertNoCapitalizeTransform(ctxOwner.page.getByText(studentAEmail, { exact: true }));

          // 4. Owner generates Invite Code
          const inv = await api.createInviteApi(onbO.auth.token, tenantAId, { maxUses: 2 });
          assert.strictEqual(inv.status, 201);
          const dbInv0 = mongo.findInviteByCode(inv.data.code);
          assert.strictEqual(dbInv0.usedCount, 0);
          assert.strictEqual(dbInv0.active, true);

          // 5. Personal Trainer registers minimally -> /onboarding
          const regT = await auth.registerViaUi(ctxTrainer.page, {
            userName: trainer.userName,
            email: trainer.email,
            password: trainer.password,
          });

          // 6. Personal Trainer creates Personal tenant -> creates Student B
          const persName = `E2E Personal T401 ${runId}`;
          const onbT = await flows.completeOnboardingPersonalUi(ctxTrainer.page, { name: persName });
          const tenantBId = onbT.tenant.id;
          const studentBEmail = `aluno.personal.${runId}@proinsight.test`;
          await flows.createClienteViaUi(ctxTrainer.page, {
            fullName: `Aluno Personal ${runId}`,
            email: studentBEmail,
          });

          // 7. Personal Trainer redeems Owner's Invite Code
          await ctxTrainer.page.goto(`${config.FRONTEND_URL}/onboarding`, { waitUntil: 'networkidle' });
          await flows.completeOnboardingJoinUi(ctxTrainer.page, inv.data.code);

          const dbInv1 = mongo.findInviteByCode(inv.data.code);
          assert.strictEqual(dbInv1.usedCount, 1);
          const dbTenantAAfter = mongo.findTenantById(tenantAId);
          assert.ok(dbTenantAAfter.members.includes(regO.userId) && dbTenantAAfter.members.includes(regT.userId));
          const dbTrainer = mongo.findUserByEmail(trainer.email);
          assert.ok(dbTrainer.tenantIds.includes(tenantAId) && dbTrainer.tenantIds.includes(tenantBId));

          // 8. Personal Trainer uses Tenant Switcher to flip between Tenant B and Academia A
          await auth.switchTenantInUi(ctxTrainer.page, acadName);
          ctxTrainer.clearTelemetry();
          await ctxTrainer.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          assertions.assertXAcademiaIdRequests(ctxTrainer.telemetry, tenantAId, '/clientes');
          await ctxTrainer.page.getByText(studentAEmail, { exact: true }).waitFor({ state: 'visible' });
          assert.strictEqual(await ctxTrainer.page.getByText(studentBEmail).count(), 0);

          await auth.switchTenantInUi(ctxTrainer.page, persName);
          ctxTrainer.clearTelemetry();
          await ctxTrainer.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          assertions.assertXAcademiaIdRequests(ctxTrainer.telemetry, tenantBId, '/clientes');
          await ctxTrainer.page.getByText(studentBEmail, { exact: true }).waitFor({ state: 'visible' });
          assert.strictEqual(await ctxTrainer.page.getByText(studentAEmail).count(), 0);

          // 9. Telemetry & logs/proinsight.log audit
          assertions.assertTelemetryClean(ctxOwner.telemetry);
          assertions.assertTelemetryClean(ctxTrainer.telemetry);
          const logEntries = logs.readLogsSince(logCursor);
          logs.assertNoUnexpectedErrors(logEntries);
          assert.ok(logs.findLogEntries(logEntries, { email: owner.email }).length > 0);
          assert.ok(logs.findLogEntries(logEntries, { email: trainer.email }).length > 0);
        } finally {
          await ctxOwner.context.close();
          await ctxTrainer.context.close();
        }
      },
    },
    {
      id: 'T4-02',
      tier: 4,
      feature: 'Super Admin R1 Production Audit Journey',
      name: 'Super Admin audits Vault, HubPage favorites/nesting, Clientes lowercase casing, and Nova Avaliação labels',
      async run({ browser }) {
        const logCursor = logs.createLogCursor();
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);

          // Vault tabs audit
          await flows.openSysVaultCatalogTab(session.page);
          await assertions.assertNoRNaN(session.page, '[role="tabpanel"][data-state="active"]');
          await assertions.assertEmptyPlanLinks(session.page, '[role="tabpanel"][data-state="active"]');

          // HubPage DOM nesting & favorite toggle (and cleanup restore)
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          await assertions.assertNoDomButtonNesting(session.page);
          const subtitles = session.page.locator('main span.text-xs.text-link');
          await subtitles.first().waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
          assert.ok((await subtitles.count()) > 0, 'Expected protocol subtitle elements on /avaliacoes');
          await assertions.assertNoCapitalizeTransform(subtitles);

          const anyStarBtn = session.page.getByRole('button', { name: /^(favoritar|desfavoritar) /i }).first();
          await anyStarBtn.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
          const starLabel = (await anyStarBtn.getAttribute('aria-label')) || '';
          const startsFavorited = /^desfavoritar /i.test(starLabel);
          const targetProtoName = starLabel.replace(/^(favoritar|desfavoritar)\s+/i, '');
          const exactFavBtn = session.page.getByRole('button', { name: `Favoritar ${targetProtoName}`, exact: true }).first();
          const exactUnfavBtn = session.page.getByRole('button', { name: `Desfavoritar ${targetProtoName}`, exact: true }).first();

          if (startsFavorited) {
            const delP = session.page.waitForResponse(
              (r) => r.url().includes('/api/v1/avaliacoes/favoritos') && r.request().method() === 'DELETE',
            );
            await exactUnfavBtn.click();
            const delResp = await delP;
            assert.strictEqual(delResp.status(), 204);

            const postP = session.page.waitForResponse(
              (r) => r.url().includes('/api/v1/avaliacoes/favoritos') && r.request().method() === 'POST',
            );
            await exactFavBtn.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
            await exactFavBtn.click();
            const postResp = await postP;
            assert.ok(postResp.ok(), `Expected 2xx restoring favorite, got ${postResp.status()}`);
          } else {
            const postP = session.page.waitForResponse(
              (r) => r.url().includes('/api/v1/avaliacoes/favoritos') && r.request().method() === 'POST',
            );
            await exactFavBtn.click();
            const postResp = await postP;
            assert.ok(postResp.ok(), `Expected 2xx favoriting protocol, got ${postResp.status()}`);

            const delP = session.page.waitForResponse(
              (r) => r.url().includes('/api/v1/avaliacoes/favoritos') && r.request().method() === 'DELETE',
            );
            await exactUnfavBtn.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
            await exactUnfavBtn.click();
            const delResp = await delP;
            assert.strictEqual(delResp.status(), 204);
          }

          // Clientes lowercase audit
          await auth.setActiveAcademiaStorage(session.page, config.SEEDED_CLIENT_TENANT_ID);
          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          const seededEmailEl = session.page.getByText(config.SEEDED_LOWERCASE_CLIENT_EMAIL, { exact: true });
          await seededEmailEl.waitFor({ state: 'visible' });
          await assertions.assertNoCapitalizeTransform(seededEmailEl);

          // Nova Avaliação COMPOSICAO_CORPORAL audit
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });
          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          await session.page.getByRole('button', { name: /^corpóreos$/i }).click();
          await assertions.assertComposicaoLabel(session.page);

          assertions.assertTelemetryClean(session.telemetry);
          logs.assertNoUnexpectedErrors(logs.readLogsSince(logCursor));
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T4-03',
      tier: 4,
      feature: 'Explorar Primeiro to Active Practitioner Conversion',
      name: 'User explores tenantless, reloads safely, converts to Personal, updates CREF, creates client & verifies evaluation UI',
      async run({ browser }) {
        const logCursor = logs.createLogCursor();
        const id = api.makeUniqueIdentity(runId, 't4_explore');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          const reg = await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingExploreUi(session.page);
          session.clearTelemetry();
          await session.page.goto(`${config.FRONTEND_URL}/perfil`, { waitUntil: 'networkidle' });
          await session.page.goto(`${config.FRONTEND_URL}/`, { waitUntil: 'networkidle' });
          await session.page.reload({ waitUntil: 'networkidle' });
          assert.ok(!session.page.url().includes('/onboarding'));
          assertions.assertXAcademiaIdRequests(session.telemetry, null);

          // Convert to Personal
          await session.page.goto(`${config.FRONTEND_URL}/onboarding`, { waitUntil: 'networkidle' });
          const onb = await flows.completeOnboardingPersonalUi(session.page, { name: id.personalName });

          // Update profile CREF via PATCH /auth/me
          const cref = `CREF-${String(Date.now()).slice(-6)}/MG`;
          const patchRes = await api.apiRequest('/auth/me', {
            method: 'PATCH',
            token: onb.auth.token,
            body: { cref },
          });
          assert.strictEqual(patchRes.status, 200);

          await flows.createClienteViaUi(session.page, {
            fullName: id.clientName,
            email: id.clientEmail,
          });
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });
          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          await assertions.assertComposicaoLabel(session.page);

          const dbUser = mongo.findUserById(reg.userId);
          assert.strictEqual(dbUser.cref, cref);
          assert.ok(dbUser.tenantIds.includes(onb.tenant.id));
          assertions.assertTelemetryClean(session.telemetry);
          logs.assertNoUnexpectedErrors(logs.readLogsSince(logCursor));
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T4-04',
      tier: 4,
      feature: 'Adversarial Security, Tenant Isolation & Negative Boundaries',
      name: 'Non-admin Vault probe, forged X-Academia-Id 403, invalid/expired/revoked/exhausted invites & clean log audit',
      async run({ browser }) {
        const logCursor = logs.createLogCursor();
        const userX = api.makeUniqueIdentity(runId, 't4_sec_x');
        const userY = api.makeUniqueIdentity(runId, 't4_sec_y');
        const regX = await api.registerApi({ userName: userX.userName, email: userX.email, password: userX.password });
        const onbX = await api.onboardPersonalApi(regX.data.token, { name: userX.personalName });
        const regY = await api.registerApi({ userName: userY.userName, email: userY.email, password: userY.password });
        const onbY = await api.onboardAcademiaApi(regY.data.token, { name: userY.academiaName });

        // Browser UI Vault block for non-SUPER_ADMIN
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: userX.email, password: userX.password });
          await session.page.goto(`${config.FRONTEND_URL}/sys-internal/x89-vault`, { waitUntil: 'networkidle' });
          const vaultBody = await session.page.locator('body').innerText();
          assert.ok(!/governança global|tabelas de preço dinâmicas/i.test(vaultBody));
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }

        // Direct API stealth 404 & forged tenant 403
        const sysProbe = await api.apiRequest('/sys-mgmt/v1/plans', { token: onbX.data.auth.token });
        assert.strictEqual(sysProbe.status, 404);

        const forged = await api.apiRequest('/clientes', {
          token: onbX.data.auth.token,
          academiaId: onbY.data.tenant.id,
        });
        assert.strictEqual(forged.status, 403);

        // Invalid, expired, revoked, exhausted invite probes
        const userZ = api.makeUniqueIdentity(runId, 't4_sec_z');
        const regZ = await api.registerApi({ userName: userZ.userName, email: userZ.email, password: userZ.password });

        const bogusRes = await api.onboardJoinApi(regZ.data.token, 'BOGUS-999');
        assert.ok([400, 404].includes(bogusRes.status));

        const invRev = await api.createInviteApi(onbY.data.auth.token, onbY.data.tenant.id, {});
        await api.revokeInviteApi(onbY.data.auth.token, onbY.data.tenant.id, invRev.data.id);
        const revRes = await api.onboardJoinApi(regZ.data.token, invRev.data.code);
        assert.ok([400, 404, 422].includes(revRes.status));

        const invExp = await api.createInviteApi(onbY.data.auth.token, onbY.data.tenant.id, { expiresInHours: 1 });
        mongo.expireInviteByCode(invExp.data.code);
        const expRes = await api.onboardJoinApi(regZ.data.token, invExp.data.code);
        assert.ok([400, 410, 422].includes(expRes.status));

        const invMax = await api.createInviteApi(onbY.data.auth.token, onbY.data.tenant.id, { maxUses: 1 });
        await api.onboardJoinApi(onbX.data.auth.token, invMax.data.code);
        const exhRes = await api.onboardJoinApi(regZ.data.token, invMax.data.code);
        assert.ok([400, 422].includes(exhRes.status));

        const dbTenantY = mongo.findTenantById(onbY.data.tenant.id);
        assert.ok(!dbTenantY.members.includes(regZ.data.userId));
        logs.assertNoUnexpectedErrors(logs.readLogsSince(logCursor));
      },
    },
    {
      id: 'T4-05',
      tier: 4,
      feature: 'Mobile Viewport (390x844) MenuDrawer Switcher + Evaluation Flow',
      name: 'Mobile end-user switches tenant in MenuDrawer, checks /clientes, /avaliacoes and completes VO2max evaluation',
      async run({ browser }) {
        const logCursor = logs.createLogCursor();
        const id = api.makeUniqueIdentity(runId, 't4_mob');
        const reg = await api.registerApi({
          userName: id.userName,
          email: id.email,
          password: id.password,
          cref: `CREF-${String(Date.now()).slice(-6)}/SP`,
          cpf: api.generateValidCpf(),
        });
        const onb1 = await api.onboardPersonalApi(reg.data.token, { name: `E2E Mob1 ${runId}` });
        const onb2 = await api.onboardAcademiaApi(onb1.data.auth.token, { name: `E2E Mob2 ${runId}` });

        const mobCliEmail = `mob.aluno.${runId}@proinsight.test`;
        await api.createClienteApi(onb2.data.auth.token, onb2.data.tenant.id, {
          fullName: `Aluno Mobile ${runId}`,
          email: mobCliEmail,
          phone: '11999995555',
          cpf: api.generateValidCpf(),
          dataNascimento: '1990-08-22',
          sexo: 'MASCULINO',
        });

        const session = await browserHelper.createTrackedContext(browser, { mobile: true });
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await auth.switchTenantInUi(session.page, `E2E Mob2 ${runId}`, { mobile: true });
          assert.strictEqual((await auth.getStorageSnapshot(session.page)).academiaId, onb2.data.tenant.id);

          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          const emailEl = session.page.getByText(mobCliEmail, { exact: true });
          await emailEl.waitFor({ state: 'visible' });
          await assertions.assertNoCapitalizeTransform(emailEl);

          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          await assertions.assertNoDomButtonNesting(session.page);

          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });
          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          await assertions.assertComposicaoLabel(session.page);

          await session.page.getByText(/iniciar avaliação/i).first().click();
          await session.page.getByRole('button', { name: /próximo/i }).waitFor({ state: 'visible' });
          await session.page.getByPlaceholder('kg').fill('75');
          await session.page.getByPlaceholder('cm').fill('180');
          await session.page.getByRole('button', { name: /próximo/i }).click();

          await session.page.getByRole('button', { name: /iniciar teste/i }).click();
          const hrInput = session.page.getByPlaceholder('FC');
          for (const bpm of ['122', '148', '170']) {
            await hrInput.fill(bpm);
            await session.page.getByRole('button', { name: /registrar/i }).click();
          }
          await session.page.getByRole('button', { name: /finalizar/i }).click();
          await session.page.locator('textarea').fill(`Mobile E2E T4-05 ${runId}`);
          await session.page.getByRole('button', { name: /enviar resultado/i }).click();
          await session.page.getByRole('button', { name: /nova avaliação/i }).last().waitFor({ state: 'visible' });

          const dbEvals = mongo.findAvaliacoesByAcademiaId(onb2.data.tenant.id);
          assert.ok(dbEvals.length >= 1, 'Expected mobile evaluation saved under switched academiaId');
          assertions.assertTelemetryClean(session.telemetry);
          logs.assertNoUnexpectedErrors(logs.readLogsSince(logCursor));
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T4-06',
      tier: 4,
      feature: 'Session Persistence, Token Refresh & Clean Logout Lifecycle',
      name: 'Active tenant persists on reload, refresh retains both academiaIds, and logout clears storage & guards routes',
      async run({ browser }) {
        const logCursor = logs.createLogCursor();
        const id = api.makeUniqueIdentity(runId, 't4_sess');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onb1 = await api.onboardPersonalApi(reg.data.token, { name: `E2E Sess1 ${runId}` });
        const onb2 = await api.onboardAcademiaApi(onb1.data.auth.token, { name: `E2E Sess2 ${runId}` });

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await auth.switchTenantInUi(session.page, `E2E Sess2 ${runId}`);
          await session.page.reload({ waitUntil: 'networkidle' });

          const storageAfterReload = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(storageAfterReload.academiaId, onb2.data.tenant.id);

          // Verify refresh endpoint retains both tenants
          const refRes = await api.apiRequest('/auth/refresh', {
            method: 'POST',
            body: { refreshToken: storageAfterReload.refreshToken },
          });
          assert.strictEqual(refRes.status, 200);
          const refreshedJwt = api.decodeJwtPayload(refRes.data.token);
          assert.ok(
            refreshedJwt.academiaIds.includes(onb1.data.tenant.id) &&
              refreshedJwt.academiaIds.includes(onb2.data.tenant.id),
            'Refreshed JWT must retain both academiaIds',
          );

          await flows.logoutViaUi(session.page);
          const cleared = await auth.getStorageSnapshot(session.page);
          assert.strictEqual(cleared.token, null);
          assert.strictEqual(cleared.refreshToken, null);
          assert.strictEqual(cleared.academiaId, null);

          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          await session.page.waitForURL((u) => u.pathname.endsWith('/login'), {
            timeout: config.TIMEOUTS.navigation,
          });

          assertions.assertTelemetryClean(session.telemetry);
          logs.assertNoUnexpectedErrors(logs.readLogsSince(logCursor));
        } finally {
          await session.context.close();
        }
      },
    },
  ];
}

module.exports = { buildTests };

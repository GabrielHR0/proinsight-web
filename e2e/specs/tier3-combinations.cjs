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
    {
      id: 'T3-01',
      tier: 3,
      feature: 'R2.3 + R1.3 + /clientes Isolation',
      name: 'Tenant Switcher isolates /clientes data per X-Academia-Id and preserves lowercase emails',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 't3_iso');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onbA = await api.onboardPersonalApi(reg.data.token, { name: `E2E Iso A ${runId}` });
        const onbB = await api.onboardAcademiaApi(onbA.data.auth.token, { name: `E2E Iso B ${runId}` });

        const emailA = `aluno.a.${runId}@proinsight.test`;
        const emailB = `aluno.b.${runId}@proinsight.test`;

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await auth.switchTenantInUi(session.page, `E2E Iso A ${runId}`);
          await flows.createClienteViaUi(session.page, { fullName: `Aluno A ${runId}`, email: emailA });

          await auth.switchTenantInUi(session.page, `E2E Iso B ${runId}`);
          session.clearTelemetry();
          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          assertions.assertXAcademiaIdRequests(session.telemetry, onbB.data.tenant.id, '/clientes');
          assert.strictEqual(await session.page.getByText(emailA).count(), 0, 'Tenant A student must not appear in Tenant B');

          await flows.createClienteViaUi(session.page, { fullName: `Aluno B ${runId}`, email: emailB });
          const emailBEl = session.page.getByText(emailB, { exact: true });
          await emailBEl.waitFor({ state: 'visible' });
          await assertions.assertNoCapitalizeTransform(emailBEl);

          await auth.switchTenantInUi(session.page, `E2E Iso A ${runId}`);
          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          await session.page.getByText(emailA, { exact: true }).waitFor({ state: 'visible' });
          assert.strictEqual(await session.page.getByText(emailB).count(), 0, 'Tenant B student must not appear in Tenant A');

          const dbCliA = mongo.findClienteByEmail(emailA, onbA.data.tenant.id);
          const dbCliB = mongo.findClienteByEmail(emailB, onbB.data.tenant.id);
          assert.ok(dbCliA && dbCliA.academiaId === onbA.data.tenant.id);
          assert.ok(dbCliB && dbCliB.academiaId === onbB.data.tenant.id);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T3-02',
      tier: 3,
      feature: 'R2.3 + R1.2 + R1.4',
      name: 'Switching tenants keeps /avaliacoes zero-DOM-nesting and /avaliacao/nova "Composição corporal" intact',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 't3_eval');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onbA = await api.onboardPersonalApi(reg.data.token, { name: `E2E Eval A ${runId}` });
        const onbB = await api.onboardAcademiaApi(onbA.data.auth.token, { name: `E2E Eval B ${runId}` });

        await api.createClienteApi(onbB.data.auth.token, onbB.data.tenant.id, {
          fullName: `Cliente T302 ${runId}`,
          email: `cli.t302.${runId}@proinsight.test`,
          phone: '11999990001',
          cpf: api.generateValidCpf(),
          dataNascimento: '1993-04-20',
          sexo: 'MASCULINO',
        });

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await auth.switchTenantInUi(session.page, `E2E Eval A ${runId}`);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          await assertions.assertNoDomButtonNesting(session.page);

          await auth.switchTenantInUi(session.page, `E2E Eval B ${runId}`);
          session.clearTelemetry();
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });
          assertions.assertXAcademiaIdRequests(session.telemetry, onbB.data.tenant.id, '/clientes');
          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          await assertions.assertComposicaoLabel(session.page);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T3-03',
      tier: 3,
      feature: 'R2.1 + R2.2d + R2.2a',
      name: 'Register -> Explorar Primeiro -> return to /onboarding -> Criar Academia unlocks /clientes',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 't3_exptoa');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          const reg = await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingExploreUi(session.page);
          session.clearTelemetry();
          await session.page.reload({ waitUntil: 'networkidle' });
          assertions.assertXAcademiaIdRequests(session.telemetry, null);

          await session.page.goto(`${config.FRONTEND_URL}/onboarding`, { waitUntil: 'networkidle' });
          const onb = await flows.completeOnboardingAcademiaUi(session.page, { name: id.academiaName });
          session.clearTelemetry();

          await flows.createClienteViaUi(session.page, {
            fullName: id.clientName,
            email: id.clientEmail,
          });
          assertions.assertXAcademiaIdRequests(session.telemetry, onb.tenant.id, '/clientes');

          const dbUser = mongo.findUserById(reg.userId);
          assert.ok(dbUser.tenantIds.includes(onb.tenant.id));
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T3-04',
      tier: 3,
      feature: 'R2.1 + R2.2d + R2.2c',
      name: 'Register -> Explorar Primeiro -> return to /onboarding -> join via invite exposes pre-existing clients',
      async run({ browser }) {
        const owner = api.makeUniqueIdentity(runId, 't3_own4');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });
        const sharedEmail = `shared.t304.${runId}@proinsight.test`;
        await api.createClienteApi(onbO.data.auth.token, onbO.data.tenant.id, {
          fullName: `Shared T304 ${runId}`,
          email: sharedEmail,
          phone: '11999990002',
          cpf: api.generateValidCpf(),
          dataNascimento: '1991-07-12',
          sexo: 'FEMININO',
        });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, { maxUses: 2 });

        const joiner = api.makeUniqueIdentity(runId, 't3_join4');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: joiner.userName,
            email: joiner.email,
            password: joiner.password,
          });
          await flows.completeOnboardingExploreUi(session.page);
          await session.page.goto(`${config.FRONTEND_URL}/onboarding`, { waitUntil: 'networkidle' });
          await flows.completeOnboardingJoinUi(session.page, inv.data.code);

          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          await session.page.getByText(sharedEmail, { exact: true }).waitFor({ state: 'visible' });
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T3-05',
      tier: 3,
      feature: 'R2.2b + R2.2c + R2.3',
      name: 'Personal Trainer joins an Academia via invite and switches cleanly between both in TenantSwitcher',
      async run({ browser }) {
        const owner = api.makeUniqueIdentity(runId, 't3_own5');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: `E2E AcadTeam ${runId}` });
        const inv = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, { maxUses: 2 });

        const trainer = api.makeUniqueIdentity(runId, 't3_trn5');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: trainer.userName,
            email: trainer.email,
            password: trainer.password,
          });
          const onbP = await flows.completeOnboardingPersonalUi(session.page, { name: `E2E Personal5 ${runId}` });
          await session.page.goto(`${config.FRONTEND_URL}/onboarding`, { waitUntil: 'networkidle' });
          await flows.completeOnboardingJoinUi(session.page, inv.data.code);

          await auth.switchTenantInUi(session.page, `E2E Personal5 ${runId}`);
          assert.strictEqual((await auth.getStorageSnapshot(session.page)).academiaId, onbP.tenant.id);

          await auth.switchTenantInUi(session.page, `E2E AcadTeam ${runId}`);
          assert.strictEqual((await auth.getStorageSnapshot(session.page)).academiaId, onbO.data.tenant.id);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T3-06',
      tier: 3,
      feature: 'R2.1 + PATCH /auth/me + R1.4 + Evaluation',
      name: 'Minimal register -> Personal -> PATCH /auth/me CREF -> /avaliacao/nova completes VO2max evaluation',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 't3_vo2');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onb = await api.onboardPersonalApi(reg.data.token, { name: id.personalName });
        await api.apiRequest('/auth/me', {
          method: 'PATCH',
          token: onb.data.auth.token,
          body: { cref: `CREF-${String(Date.now()).slice(-6)}/SP`, cpf: api.generateValidCpf() },
        });
        await api.createClienteApi(onb.data.auth.token, onb.data.tenant.id, {
          fullName: `Aluno VO2 ${runId}`,
          email: `vo2.${runId}@proinsight.test`,
          phone: '11999990003',
          cpf: api.generateValidCpf(),
          dataNascimento: '1994-06-15',
          sexo: 'MASCULINO',
        });

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });
          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          await assertions.assertComposicaoLabel(session.page);

          // Start recommended VO2Max evaluation
          await session.page.getByText(/iniciar avaliação/i).first().click();
          await session.page.getByRole('button', { name: /próximo/i }).waitFor({ state: 'visible' });
          await session.page.getByPlaceholder('kg').fill('75');
          await session.page.getByPlaceholder('cm').fill('180');
          await session.page.getByRole('button', { name: /próximo/i }).click();

          await session.page.getByRole('button', { name: /iniciar teste/i }).click();
          const hrInput = session.page.getByPlaceholder('FC');
          for (const bpm of ['120', '145', '168']) {
            await hrInput.fill(bpm);
            await session.page.getByRole('button', { name: /registrar/i }).click();
          }
          await session.page.getByRole('button', { name: /finalizar/i }).click();
          await session.page.locator('textarea').fill(`Avaliação T3-06 ${runId}`);
          await session.page.getByRole('button', { name: /enviar resultado/i }).click();

          await session.page.getByRole('button', { name: /nova avaliação/i }).last().waitFor({ state: 'visible' });
          const dbEvals = mongo.findAvaliacoesByAcademiaId(onb.data.tenant.id);
          assert.ok(dbEvals.length >= 1, 'Expected evaluation persisted in MongoDB avaliacoesFisicas');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T3-07',
      tier: 3,
      feature: 'R2.2a/R2.2b + R1.1 SysVault',
      name: 'New Academia and Personal tenants appear in Super Admin Vault Tenants tab with beta plan and valid Catalog',
      async run({ browser }) {
        const uA = api.makeUniqueIdentity(runId, 't3_va');
        const regA = await api.registerApi({ userName: uA.userName, email: uA.email, password: uA.password });
        const acadName = `E2E VaultAcad ${runId}`;
        await api.onboardAcademiaApi(regA.data.token, { name: acadName });

        const uP = api.makeUniqueIdentity(runId, 't3_vp');
        const regP = await api.registerApi({ userName: uP.userName, email: uP.email, password: uP.password });
        const persName = `E2E VaultPers ${runId}`;
        await api.onboardPersonalApi(regP.data.token, { name: persName });

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await session.page.goto(`${config.FRONTEND_URL}/sys-internal/x89-vault`, { waitUntil: 'networkidle' });
          await session.page.getByRole('tab', { name: /tenants/i }).click();
          const tenantsText = await session.page.locator('[role="tabpanel"][data-state="active"]').innerText();
          assert.ok(tenantsText.includes(acadName), 'New Academia must appear in Vault Tenants tab');
          assert.ok(tenantsText.includes(persName), 'New Personal must appear in Vault Tenants tab');

          await session.page.getByRole('tab', { name: /catálogo de planos/i }).click();
          await assertions.assertNoRNaN(session.page, '[role="tabpanel"][data-state="active"]');
          await assertions.assertEmptyPlanLinks(session.page, '[role="tabpanel"][data-state="active"]');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T3-08',
      tier: 3,
      feature: 'R1.2 + R1.3 + R2.3',
      name: 'Hub favorite persists per user across Tenant Switcher change with zero DOM nesting warnings',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 't3_hubsw');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const onbA = await api.onboardPersonalApi(reg.data.token, { name: `E2E HubA ${runId}` });
        await api.onboardAcademiaApi(onbA.data.auth.token, { name: `E2E HubB ${runId}` });

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, { login: id.email, password: id.password });
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          await assertions.assertNoDomButtonNesting(session.page);

          const postP = session.page.waitForResponse(
            (r) => r.url().includes('/api/v1/avaliacoes/favoritos') && r.request().method() === 'POST',
          );
          await session.page.getByRole('button', { name: /^favoritar /i }).first().click();
          await postP;

          await auth.switchTenantInUi(session.page, `E2E HubB ${runId}`);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          await session.page.getByRole('heading', { name: /favoritos/i }).waitFor({ state: 'visible' });
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T3-09',
      tier: 3,
      feature: 'R2.2c Quota/Revocation + /tenants/my + /auth/me',
      name: 'Invite maxUses=1 and revocation align with fresh /tenants/my and /auth/me',
      async run() {
        const owner = api.makeUniqueIdentity(runId, 't3_invown');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: owner.academiaName });

        const inv1 = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, { maxUses: 1 });
        const inv2 = await api.createInviteApi(onbO.data.auth.token, onbO.data.tenant.id, { maxUses: 5 });

        const u1 = api.makeUniqueIdentity(runId, 't3_invu1');
        const reg1 = await api.registerApi({ userName: u1.userName, email: u1.email, password: u1.password });
        const join1 = await api.onboardJoinApi(reg1.data.token, inv1.data.code);
        assert.ok(join1.status === 200 || join1.status === 201);

        const me1 = await api.apiRequest('/auth/me', { token: join1.data.auth.token });
        const my1 = await api.apiRequest('/tenants/my', { token: join1.data.auth.token });
        assert.ok(me1.data.academiaIds.includes(onbO.data.tenant.id));
        assert.ok(my1.data.some((t) => t.id === onbO.data.tenant.id));

        await api.revokeInviteApi(onbO.data.auth.token, onbO.data.tenant.id, inv2.data.id);
        const u2 = api.makeUniqueIdentity(runId, 't3_invu2');
        const reg2 = await api.registerApi({ userName: u2.userName, email: u2.email, password: u2.password });
        const join2 = await api.onboardJoinApi(reg2.data.token, inv2.data.code);
        assert.ok([400, 404, 422].includes(join2.status));
      },
    },
    {
      id: 'T3-10',
      tier: 3,
      feature: 'R1.1 Vault assign-plan + R2.2a',
      name: 'Super Admin assigns academia_pro plan to newly onboarded Academia updating MongoDB activePlanKey & seats',
      async run({ browser }) {
        const owner = api.makeUniqueIdentity(runId, 't3_plan');
        const regO = await api.registerApi({ userName: owner.userName, email: owner.email, password: owner.password });
        const acadName = `E2E PlanAcad ${runId}`;
        const onbO = await api.onboardAcademiaApi(regO.data.token, { name: acadName });
        assert.strictEqual(onbO.data.tenant.activePlanKey, 'beta');

        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await session.page.goto(`${config.FRONTEND_URL}/sys-internal/x89-vault`, { waitUntil: 'networkidle' });
          await session.page.getByRole('tab', { name: /tenants/i }).click();

          const tenantCard = session.page.locator('div').filter({ hasText: acadName }).filter({ hasText: /alterar plano/i }).last();
          await tenantCard.waitFor({ state: 'visible' });
          await tenantCard.getByRole('button', { name: /alterar plano/i }).click();

          const dialog = session.page.getByRole('dialog');
          await dialog.waitFor({ state: 'visible' });
          await dialog.getByRole('button', { name: /academia_pro/i }).click();

          const assignResp = session.page.waitForResponse(
            (r) => r.url().includes('/assign-plan') && r.request().method() === 'POST',
          );
          await dialog.getByRole('button', { name: /confirmar e ativar plano/i }).click();
          const res = await assignResp;
          assert.ok(res.ok(), `Expected 2xx assign-plan, got ${res.status()}`);

          const dbTenant = mongo.findTenantById(onbO.data.tenant.id);
          assert.strictEqual(dbTenant.activePlanKey, 'academia_pro');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
  ];
}

module.exports = { buildTests };

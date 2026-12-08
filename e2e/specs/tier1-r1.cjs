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
  async function withFreshPersonalUser(browser, tag, fn) {
    const id = api.makeUniqueIdentity(runId, tag);
    const reg = await api.registerApi({
      userName: id.userName,
      email: id.email,
      password: id.password,
    });
    assert.strictEqual(reg.status, 201, `Setup register failed: ${reg.rawText}`);
    const onb = await api.onboardPersonalApi(reg.data.token, { name: id.personalName });
    assert.ok(onb.status === 200 || onb.status === 201, `Setup personal failed: ${onb.rawText}`);

    const session = await browserHelper.createTrackedContext(browser);
    try {
      await auth.loginViaUi(session.page, { login: id.email, password: id.password });
      await fn({ id, reg: reg.data, onb: onb.data, ...session });
      assertions.assertTelemetryClean(session.telemetry);
    } finally {
      await session.context.close();
    }
  }

  return [
    {
      id: 'T1-R1.1-01',
      tier: 1,
      feature: 'R1.1 SysVault',
      name: 'SysVault Catalog renders formatted BRL prices without R$ NaN',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          const plansRespPromise = session.page.waitForResponse(
            (res) => res.url().includes('/api/v1/sys-mgmt/v1/plans') && res.request().method() === 'GET',
          );
          await flows.openSysVaultCatalogTab(session.page);
          const plansResp = await plansRespPromise;
          assert.strictEqual(plansResp.status(), 200);

          const tabpanel = session.page.locator('[role="tabpanel"][data-state="active"]');
          await assertions.assertNoRNaN(session.page, 'body');
          const text = (await tabpanel.innerText()).replace(/\u00a0/g, ' ');
          for (const expectedPrice of ['R$ 0,00', 'R$ 49,90', 'R$ 89,90', 'R$ 899,00', 'R$ 199,90', 'R$ 399,90']) {
            assert.ok(text.includes(expectedPrice), `Expected "${expectedPrice}" in Catalog tab`);
          }
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.1-02',
      tier: 1,
      feature: 'R1.1 SysVault',
      name: 'SysVault Catalog renders populated plano: <planId> on every price card',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await flows.openSysVaultCatalogTab(session.page);
          await assertions.assertEmptyPlanLinks(session.page, '[role="tabpanel"][data-state="active"]');
          const text = await session.page.locator('[role="tabpanel"][data-state="active"]').innerText();
          for (const planId of ['beta', 'personal_starter', 'personal_pro', 'academia_pro', 'academia_enterprise']) {
            assert.ok(
              new RegExp(`plano:\\s*${planId}`, 'i').test(text),
              `Expected "plano: ${planId}" in Catalog tab`,
            );
          }
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.1-03',
      tier: 1,
      feature: 'R1.1 SysVault',
      name: 'SysVault Catalog displays targetType and grants for all 5 PlanDocument cards',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await flows.openSysVaultCatalogTab(session.page);
          const text = await session.page.locator('[role="tabpanel"][data-state="active"]').innerText();
          assert.ok(text.includes('PERSONAL_AUTONOMO'), 'Expected PERSONAL_AUTONOMO targetType');
          assert.ok(text.includes('ACADEMIA'), 'Expected ACADEMIA targetType');
          assert.ok(text.includes('[beta]'), 'Expected [beta] plan card');
          assert.ok(!text.includes('undefined'), 'Catalog must not render "undefined"');
          assert.ok(text.includes('clientes:') && text.includes('seats:'), 'Expected plan grants rendered');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.1-04',
      tier: 1,
      feature: 'R1.1 SysVault',
      name: 'SysVault Catalog renders discountRules with percentages, BRL amounts and coupon codes',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await flows.openSysVaultCatalogTab(session.page);
          const text = await session.page.locator('[role="tabpanel"][data-state="active"]').innerText();
          assert.ok(text.includes('20%'), 'Expected 20% discount rule');
          assert.ok(text.includes('PRO2026'), 'Expected PRO2026 coupon code');
          assert.ok(/R\$\s*25,00/.test(text), 'Expected R$ 25,00 fixed discount');
          assert.ok(/R\$\s*50,00/.test(text), 'Expected R$ 50,00 launch discount');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.1-05',
      tier: 1,
      feature: 'R1.1 SysVault',
      name: 'SysVault Overview KPIs align with public /plans and sys-mgmt /plans counts',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          const publicPlans = await api.apiRequest('/plans');
          assert.strictEqual(publicPlans.status, 200);
          const authData = await api.loginApi(config.ADMIN_CREDENTIALS);
          const sysPlans = await api.apiRequest('/sys-mgmt/v1/plans', { token: authData.token });
          assert.strictEqual(sysPlans.status, 200);
          assert.ok(Array.isArray(sysPlans.data.plans) && sysPlans.data.plans.length >= 5);
          assert.ok(Array.isArray(sysPlans.data.prices) && sysPlans.data.prices.length >= 6);

          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await session.page.goto(`${config.FRONTEND_URL}/sys-internal/x89-vault`, { waitUntil: 'networkidle' });
          await session.page.getByText(/\d+\s+planos/i).waitFor({ state: 'visible' });
          const pageText = await session.page.locator('main').innerText();
          assert.ok(
            new RegExp(`${sysPlans.data.plans.length}\\s+planos`, 'i').test(pageText),
            `Overview should display "${sysPlans.data.plans.length} planos"`,
          );
          assert.ok(
            new RegExp(`${sysPlans.data.prices.length}\\s+tabelas de preço`, 'i').test(pageText),
            `Overview should display "${sysPlans.data.prices.length} tabelas de preço"`,
          );
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.2-01',
      tier: 1,
      feature: 'R1.2 HubPage',
      name: 'HubPage /avaliacoes renders and scrolls with zero DOM nesting console warnings',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          await session.page.getByRole('heading', { name: /protocolos/i }).waitFor({ state: 'visible' });
          await session.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
          await session.page.waitForTimeout(300);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.2-02',
      tier: 1,
      feature: 'R1.2 HubPage',
      name: 'HubPage protocol item button and favorite star button are siblings (no button inside button)',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          await session.page.getByRole('heading', { name: /protocolos/i }).waitFor({ state: 'visible' });
          await assertions.assertNoDomButtonNesting(session.page);
          const starBtns = session.page.getByRole('button', { name: /favoritar|desfavoritar/i });
          assert.ok((await starBtns.count()) > 0, 'Expected favorite star buttons with accessible labels');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.2-03',
      tier: 1,
      feature: 'R1.2 HubPage',
      name: 'Clicking favorite star on /avaliacoes persists favorite in MongoDB without navigating away',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'hubfav', async ({ page, reg }) => {
          await page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          await page.getByRole('heading', { name: /protocolos/i }).waitFor({ state: 'visible' });

          const favBtn = page.getByRole('button', { name: /^favoritar /i }).first();
          await favBtn.waitFor({ state: 'visible' });

          const respPromise = page.waitForResponse(
            (res) => res.url().includes('/api/v1/avaliacoes/favoritos') && res.request().method() === 'POST',
          );
          await favBtn.click();
          const resp = await respPromise;
          assert.ok(resp.ok(), `Expected 2xx on POST favoritos, got ${resp.status()}`);
          assert.ok(page.url().includes('/avaliacoes') && !page.url().includes('/protocolo/'), 'Must stay on /avaliacoes');
          await page.getByRole('heading', { name: /favoritos/i }).waitFor({ state: 'visible' });

          const dbFavs = mongo.findFavoritosByUserId(reg.userId);
          assert.strictEqual(dbFavs.length, 1, 'Expected 1 favorite persisted in MongoDB');
        });
      },
    },
    {
      id: 'T1-R1.2-04',
      tier: 1,
      feature: 'R1.2 HubPage',
      name: 'Clicking filled star button unfavorites protocol via DELETE and removes MongoDB doc',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'hubunfav', async ({ page, reg }) => {
          await page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          const favBtn = page.getByRole('button', { name: /^favoritar /i }).first();
          await favBtn.waitFor({ state: 'visible' });
          const postP = page.waitForResponse(
            (res) => res.url().includes('/api/v1/avaliacoes/favoritos') && res.request().method() === 'POST',
          );
          await favBtn.click();
          await postP;

          const unfavBtn = page.getByRole('button', { name: /^desfavoritar /i }).first();
          await unfavBtn.waitFor({ state: 'visible' });
          const delP = page.waitForResponse(
            (res) => res.url().includes('/api/v1/avaliacoes/favoritos') && res.request().method() === 'DELETE',
          );
          await unfavBtn.click();
          const delResp = await delP;
          assert.strictEqual(delResp.status(), 204);
          assert.ok(!page.url().includes('/protocolo/'), 'Must remain on /avaliacoes');

          const dbFavs = mongo.findFavoritosByUserId(reg.userId);
          assert.strictEqual(dbFavs.length, 0, 'Expected favorite removed from MongoDB');
        });
      },
    },
    {
      id: 'T1-R1.2-05',
      tier: 1,
      feature: 'R1.2 HubPage',
      name: 'Clicking protocol card body on /avaliacoes navigates to /avaliacoes/protocolo/:id',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          await session.page.getByRole('heading', { name: /protocolos/i }).waitFor({ state: 'visible' });

          const cardBtn = session.page.locator('main button[type="button"]').filter({ hasText: /vo|pollock|imc|bioimped/i }).first();
          await cardBtn.waitFor({ state: 'visible' });
          await cardBtn.click();
          await session.page.waitForURL(/\/avaliacoes\/protocolo\//, { timeout: config.TIMEOUTS.navigation });
          await session.page.waitForLoadState('networkidle').catch(() => {});
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.3-01',
      tier: 1,
      feature: 'R1.3 Casing',
      name: 'Seeded client email carlos.antunes@email.com renders exact lowercase without CSS capitalize',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await auth.setActiveAcademiaStorage(session.page, config.SEEDED_CLIENT_TENANT_ID);
          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          const emailEl = session.page.getByText(config.SEEDED_LOWERCASE_CLIENT_EMAIL, { exact: true });
          await emailEl.waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
          await assertions.assertNoCapitalizeTransform(emailEl);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.3-02',
      tier: 1,
      feature: 'R1.3 Casing',
      name: 'Newly created client with mixed-case email preserves exact casing in /clientes list',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'casingcli', async ({ page }) => {
          const mixedEmail = `Ana.Paula.${runId}@EstudioFit.com.br`;
          await flows.createClienteViaUi(page, {
            fullName: `Ana Paula ${runId}`,
            email: mixedEmail,
          });
          const emailEl = page.getByText(mixedEmail, { exact: true });
          await emailEl.waitFor({ state: 'visible' });
          await assertions.assertNoCapitalizeTransform(emailEl);
        });
      },
    },
    {
      id: 'T1-R1.3-03',
      tier: 1,
      feature: 'R1.3 Casing',
      name: 'Protocol descriptions on /avaliacoes preserve original casing vs API payload',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          const authData = await api.loginApi(config.ADMIN_CREDENTIALS);
          const hubRes = await api.apiRequest(
            `/avaliacoes/hub?userId=${encodeURIComponent(authData.userId)}`,
            {
              token: authData.token,
              academiaId: config.SEEDED_CLIENT_TENANT_ID,
            },
          );
          assert.strictEqual(hubRes.status, 200);
          const allProtos = Object.values(hubRes.data.porCategoria || {}).flat();
          const sample = allProtos.find((p) => p.descricao && /[a-z]/.test(p.descricao));
          assert.ok(sample, 'Expected at least 1 protocol with lowercase words in descricao');

          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          const descEl = session.page.getByText(sample.descricao, { exact: true }).first();
          await descEl.waitFor({ state: 'visible' });
          await assertions.assertNoCapitalizeTransform(descEl);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.3-04',
      tier: 1,
      feature: 'R1.3 Casing',
      name: 'Favorited protocol description in /avaliacoes Favoritos section preserves original casing',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'favcase', async ({ page, reg, onb }) => {
          const hubRes = await api.apiRequest(
            `/avaliacoes/hub?userId=${encodeURIComponent(reg.userId)}`,
            {
              token: onb.auth.token,
              academiaId: onb.tenant.id,
            },
          );
          assert.strictEqual(hubRes.status, 200);
          const sample = Object.values(hubRes.data.porCategoria || {}).flat().find((p) => p.descricao);
          assert.ok(sample, 'Expected protocol with descricao');

          const favRes = await api.apiRequest(
            `/avaliacoes/favoritos?userId=${encodeURIComponent(reg.userId)}&protocoloId=${encodeURIComponent(sample.id)}`,
            {
              method: 'POST',
              token: onb.auth.token,
              academiaId: onb.tenant.id,
            },
          );
          assert.ok(favRes.ok, `Expected 2xx on POST /avaliacoes/favoritos, got ${favRes.status}: ${favRes.rawText}`);

          await page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          const descEls = page.getByText(sample.descricao, { exact: true });
          assert.ok((await descEls.count()) >= 1);
          await assertions.assertNoCapitalizeTransform(descEls.first());
        });
      },
    },
    {
      id: 'T1-R1.3-05',
      tier: 1,
      feature: 'R1.3 Casing',
      name: 'Searching by lowercase email substring in /clientes finds exact email and opens detail',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await auth.setActiveAcademiaStorage(session.page, config.SEEDED_CLIENT_TENANT_ID);
          await session.page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });

          const search = session.page.getByPlaceholder(/buscar por nome ou e-mail/i);
          await search.fill('carlos.antunes');
          const match = session.page.getByText(config.SEEDED_LOWERCASE_CLIENT_EMAIL, { exact: true });
          await match.waitFor({ state: 'visible' });
          await match.click();
          await session.page.waitForURL(/\/clientes\/[^/]+$/, { timeout: config.TIMEOUTS.navigation });
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.4-01',
      tier: 1,
      feature: 'R1.4 COMPOSICAO_CORPORAL',
      name: '/avaliacao/nova Step 2 displays "Composição corporal" and never raw COMPOSICAO_CORPORAL',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await auth.setActiveAcademiaStorage(session.page, config.SEEDED_CLIENT_TENANT_ID);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });

          const firstClientBtn = session.page.locator('main button').filter({ hasText: /@/i }).first();
          await firstClientBtn.waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
          await firstClientBtn.click();

          await session.page.getByText(/selecione a avaliação/i).waitFor({ state: 'visible' });
          await assertions.assertComposicaoLabel(session.page);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.4-02',
      tier: 1,
      feature: 'R1.4 COMPOSICAO_CORPORAL',
      name: '/avaliacao/nova "Corpóreos" segment displays COMPOSICAO_CORPORAL protocols as "Composição corporal"',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await auth.setActiveAcademiaStorage(session.page, config.SEEDED_CLIENT_TENANT_ID);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });

          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          await session.page.getByRole('button', { name: /^corpóreos$/i }).click();
          await assertions.assertComposicaoLabel(session.page);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.4-03',
      tier: 1,
      feature: 'R1.4 COMPOSICAO_CORPORAL',
      name: 'Searching "Composição corporal" in /avaliacao/nova Step 2 matches body composition protocols',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await auth.setActiveAcademiaStorage(session.page, config.SEEDED_CLIENT_TENANT_ID);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });

          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          const searchInput = session.page.getByPlaceholder(/buscar|protocolo/i).first();
          await searchInput.fill('Composição corporal');
          await assertions.assertComposicaoLabel(session.page);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.4-04',
      tier: 1,
      feature: 'R1.4 COMPOSICAO_CORPORAL',
      name: 'HubPage /avaliacoes renders friendly "Composição corporal" section heading instead of raw enum',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          await session.page.getByRole('heading', { name: /protocolos/i }).waitFor({ state: 'visible' });
          await assertions.assertComposicaoLabel(session.page);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T1-R1.4-05',
      tier: 1,
      feature: 'R1.4 COMPOSICAO_CORPORAL',
      name: 'Selecting a COMPOSICAO_CORPORAL card in /avaliacao/nova keeps friendly label and enables start bar',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await auth.setActiveAcademiaStorage(session.page, config.SEEDED_CLIENT_TENANT_ID);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });

          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          await session.page.getByRole('button', { name: /^corpóreos$/i }).click();
          const compCard = session.page.locator('main button').filter({ hasText: /composição corporal/i }).first();
          await compCard.waitFor({ state: 'visible' });
          await compCard.click();

          await session.page.getByRole('button', { name: /iniciar avaliação/i }).first().waitFor({ state: 'visible' });
          await assertions.assertComposicaoLabel(session.page);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
  ];
}

module.exports = { buildTests };

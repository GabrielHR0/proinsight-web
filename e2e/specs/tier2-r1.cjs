'use strict';

const assert = require('assert');
const config = require('../config.cjs');
const api = require('../helpers/api.cjs');
const auth = require('../helpers/auth.cjs');
const browserHelper = require('../helpers/browser.cjs');
const assertions = require('../helpers/assertions.cjs');
const flows = require('../helpers/flows.cjs');

function buildTests(runId) {
  async function withFreshPersonalUser(browser, tag, fn) {
    const id = api.makeUniqueIdentity(runId, tag);
    const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
    assert.strictEqual(reg.status, 201);
    const onb = await api.onboardPersonalApi(reg.data.token, { name: id.personalName });
    assert.ok(onb.status === 200 || onb.status === 201);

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
    // ── T2-R1.1 SysVault Boundaries (5) ──
    {
      id: 'T2-R1.1-01',
      tier: 2,
      feature: 'R1.1 SysVault',
      name: 'beta plan with targetType: null renders gracefully without undefined/null crash',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await flows.openSysVaultCatalogTab(session.page);
          const tabText = await session.page.locator('[role="tabpanel"][data-state="active"]').innerText();
          assert.ok(tabText.includes('[beta]'));
          assert.ok(!/\bundefined\b/.test(tabText), 'Must not render "undefined"');
          assert.ok(!/Público:\s*null/i.test(tabText), 'Must not render raw "Público: null"');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R1.1-02',
      tier: 2,
      feature: 'R1.1 SysVault',
      name: 'price_beta with priceCents: 0 and empty discountRules renders R$ 0,00 cleanly',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await flows.openSysVaultCatalogTab(session.page);
          const tabText = await session.page.locator('[role="tabpanel"][data-state="active"]').innerText();
          assert.ok(/R\$\s*0,00/.test(tabText), 'Expected R$ 0,00 for beta price');
          await assertions.assertNoRNaN(session.page, '[role="tabpanel"][data-state="active"]');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R1.1-03',
      tier: 2,
      feature: 'R1.1 SysVault',
      name: 'price_personal_pro_mensal renders multiple discountRules (% + FIXED_AMOUNT + coupon)',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await flows.openSysVaultCatalogTab(session.page);
          const tabText = await session.page.locator('[role="tabpanel"][data-state="active"]').innerText();
          assert.ok(tabText.includes('20%'), 'Missing percentage rule');
          assert.ok(/R\$\s*25,00/.test(tabText), 'Missing fixed amount rule');
          assert.ok(tabText.includes('PRO2026'), 'Missing coupon code PRO2026');
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R1.1-04',
      tier: 2,
      feature: 'R1.1 SysVault',
      name: 'Non-SUPER_ADMIN visiting /sys-internal/x89-vault renders NotFound fallback and hides Sidebar link',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'nonvault', async ({ page }) => {
          const sidebarLink = page.locator('aside[aria-label="Menu lateral"]').getByRole('link', { name: /system vault/i });
          assert.strictEqual(await sidebarLink.count(), 0, 'System Vault link must be hidden for non-SUPER_ADMIN');

          await page.goto(`${config.FRONTEND_URL}/sys-internal/x89-vault`, { waitUntil: 'networkidle' });
          const text = await page.locator('body').innerText();
          assert.ok(!/governança global|tabelas de preço dinâmicas/i.test(text), 'Vault content must NOT be visible');
        });
      },
    },
    {
      id: 'T2-R1.1-05',
      tier: 2,
      feature: 'R1.1 SysVault',
      name: 'Unauthenticated and non-SUPER_ADMIN direct API calls to /sys-mgmt/v1/plans return stealth 404 (no 500)',
      async run() {
        const unauthRes = await api.apiRequest('/sys-mgmt/v1/plans');
        assert.ok([401, 403, 404].includes(unauthRes.status), `Expected 401/403/404, got ${unauthRes.status}`);

        const id = api.makeUniqueIdentity(runId, 'sysprobe');
        const reg = await api.registerApi({ userName: id.userName, email: id.email, password: id.password });
        const nonAdminRes = await api.apiRequest('/sys-mgmt/v1/plans', { token: reg.data.token });
        assert.strictEqual(nonAdminRes.status, 404, `Expected stealth 404, got ${nonAdminRes.status}`);
      },
    },

    // ── T2-R1.2 HubPage Boundaries (5) ──
    {
      id: 'T2-R1.2-01',
      tier: 2,
      feature: 'R1.2 HubPage',
      name: 'HubPage empty search query renders empty search message with zero DOM nesting warnings',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          const search = session.page.getByPlaceholder(/buscar protocolos/i);
          await search.fill('zzzz_inexistente_999');
          await session.page.getByText(/nenhum protocolo encontrado/i).waitFor({ state: 'visible' });
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R1.2-02',
      tier: 2,
      feature: 'R1.2 HubPage',
      name: 'Rapid double-click on favorite star button stays on /avaliacoes with zero 5xx',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'hubdbl', async ({ page }) => {
          await page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          const starBtn = page.getByRole('button', { name: /^favoritar /i }).first();
          await starBtn.waitFor({ state: 'visible' });
          await starBtn.click();
          await page.waitForTimeout(100);
          const anyStar = page.getByRole('button', { name: /favoritar /i }).first();
          await anyStar.click();
          await page.waitForLoadState('networkidle').catch(() => {});
          assert.ok(!page.url().includes('/protocolo/'), 'Double-clicking star must not open protocol detail');
        });
      },
    },
    {
      id: 'T2-R1.2-03',
      tier: 2,
      feature: 'R1.2 HubPage',
      name: 'Favorited protocol persists in Favoritos section across hard page.reload()',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'hubreload', async ({ page }) => {
          await page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          const starBtn = page.getByRole('button', { name: /^favoritar /i }).first();
          await starBtn.waitFor({ state: 'visible' });
          const postP = page.waitForResponse(
            (res) => res.url().includes('/api/v1/avaliacoes/favoritos') && res.request().method() === 'POST',
          );
          await starBtn.click();
          await postP;

          await page.reload({ waitUntil: 'networkidle' });
          await page.getByRole('heading', { name: /favoritos/i }).waitFor({ state: 'visible' });
        });
      },
    },
    {
      id: 'T2-R1.2-04',
      tier: 2,
      feature: 'R1.2 HubPage',
      name: 'Unfavoriting the last favorite protocol cleanly restores "Nenhum favorito ainda" state',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'hubemptyfav', async ({ page }) => {
          await page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          const starBtn = page.getByRole('button', { name: /^favoritar /i }).first();
          const postP = page.waitForResponse(
            (res) => res.url().includes('/api/v1/avaliacoes/favoritos') && res.request().method() === 'POST',
          );
          await starBtn.click();
          await postP;

          const unfavBtn = page.getByRole('button', { name: /^desfavoritar /i }).first();
          const delP = page.waitForResponse(
            (res) => res.url().includes('/api/v1/avaliacoes/favoritos') && res.request().method() === 'DELETE',
          );
          await unfavBtn.click();
          await delP;
          await page.getByText(/nenhum favorito ainda/i).waitFor({ state: 'visible' });
        });
      },
    },
    {
      id: 'T2-R1.2-05',
      tier: 2,
      feature: 'R1.2 HubPage',
      name: 'Keyboard activation (Enter) on star button vs protocol button operates independently',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'hubkbd', async ({ page }) => {
          await page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          const starBtn = page.getByRole('button', { name: /^favoritar /i }).first();
          await starBtn.focus();
          const postP = page.waitForResponse(
            (res) => res.url().includes('/api/v1/avaliacoes/favoritos') && res.request().method() === 'POST',
          );
          await page.keyboard.press('Enter');
          await postP;
          assert.ok(!page.url().includes('/protocolo/'), 'Enter on star button must not navigate to detail');

          const itemBtn = page.locator('main button[type="button"]').filter({ hasText: /vo|pollock|imc|bioimped/i }).first();
          await itemBtn.focus();
          await page.keyboard.press('Enter');
          await page.waitForURL(/\/avaliacoes\/protocolo\//, { timeout: config.TIMEOUTS.navigation });
        });
      },
    },

    // ── T2-R1.3 Casing Boundaries (5) ──
    {
      id: 'T2-R1.3-01',
      tier: 2,
      feature: 'R1.3 Casing',
      name: 'Email with subdomains, plus-tag and uppercase domain preserves exact casing in /clientes',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'caseplus', async ({ page }) => {
          const specialEmail = `e2e.User+Tag.${runId}@Sub.DOMAIN.com`;
          await flows.createClienteViaUi(page, {
            fullName: `Plus Tag ${runId}`,
            email: specialEmail,
          });
          const el = page.getByText(specialEmail, { exact: true });
          await el.waitFor({ state: 'visible' });
          await assertions.assertNoCapitalizeTransform(el);
        });
      },
    },
    {
      id: 'T2-R1.3-02',
      tier: 2,
      feature: 'R1.3 Casing',
      name: 'Very long email in /clientes retains exact uncased title attribute without CSS capitalize',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'caselong', async ({ page }) => {
          const longEmail = `verylong.student.email.${runId}@subdominio.academia.com.br`;
          await flows.createClienteViaUi(page, {
            fullName: `Long Email ${runId}`,
            email: longEmail,
          });
          const el = page.getByText(longEmail, { exact: true });
          await el.waitFor({ state: 'visible' });
          const title = await el.getAttribute('title');
          assert.strictEqual(title, longEmail);
          await assertions.assertNoCapitalizeTransform(el);
        });
      },
    },
    {
      id: 'T2-R1.3-03',
      tier: 2,
      feature: 'R1.3 Casing',
      name: 'Empty /clientes list on brand-new tenant renders EmptyState cleanly',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'emptycli', async ({ page }) => {
          await page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
          await page.getByText(/nenhum aluno cadastrado/i).waitFor({ state: 'visible' });
        });
      },
    },
    {
      id: 'T2-R1.3-04',
      tier: 2,
      feature: 'R1.3 Casing',
      name: 'Protocol descriptions with Portuguese prepositions/acronyms keep original casing on /avaliacoes',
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
          const descriptions = Object.values(hubRes.data.porCategoria || {})
            .flat()
            .map((p) => p.descricao)
            .filter(Boolean);
          assert.ok(descriptions.length > 0, 'Expected protocol descriptions from /avaliacoes/hub');

          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacoes`, { waitUntil: 'networkidle' });
          const subtitles = session.page.locator('main span.text-xs.text-link');
          await subtitles.first().waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
          assert.ok((await subtitles.count()) > 0, 'Expected protocol subtitle elements on /avaliacoes');
          await assertions.assertNoCapitalizeTransform(subtitles);
          for (const desc of descriptions) {
            const descLoc = session.page.getByText(desc, { exact: true }).first();
            await descLoc.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
            await assertions.assertNoCapitalizeTransform(descLoc);
          }
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R1.3-05',
      tier: 2,
      feature: 'R1.3 Casing',
      name: 'Client created with all-lowercase email renders strictly lowercase without capitalization',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'caselow', async ({ page }) => {
          const lowerEmail = `joao.silva.${runId}@proinsight.test`;
          await flows.createClienteViaUi(page, {
            fullName: `Joao Silva ${runId}`,
            email: lowerEmail,
          });
          const el = page.getByText(lowerEmail, { exact: true });
          await el.waitFor({ state: 'visible' });
          const text = await el.innerText();
          assert.strictEqual(text, lowerEmail);
          await assertions.assertNoCapitalizeTransform(el);
        });
      },
    },

    // ── T2-R1.4 COMPOSICAO_CORPORAL Boundaries (5) ──
    {
      id: 'T2-R1.4-01',
      tier: 2,
      feature: 'R1.4 COMPOSICAO_CORPORAL',
      name: 'Filtering /avaliacao/nova by "Corpóreos" + "bioimpedância" matches COMPOSICAO_CORPORAL card',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await auth.setActiveAcademiaStorage(session.page, config.SEEDED_CLIENT_TENANT_ID);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });

          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          await session.page.getByRole('button', { name: /^corpóreos$/i }).click();
          const search = session.page.getByPlaceholder(/buscar|protocolo/i).first();
          await search.fill('bioimpedância');
          await assertions.assertComposicaoLabel(session.page);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R1.4-02',
      tier: 2,
      feature: 'R1.4 COMPOSICAO_CORPORAL',
      name: 'Switching segment to "Cardio" excludes COMPOSICAO_CORPORAL and switching back to "Corpóreos" restores it',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await auth.setActiveAcademiaStorage(session.page, config.SEEDED_CLIENT_TENANT_ID);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });

          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          await session.page.getByRole('button', { name: /^cardio$/i }).click();
          const cardioBody = await session.page.locator('main').innerText();
          assert.ok(!cardioBody.includes('COMPOSICAO_CORPORAL'));
          assert.ok(!/Composição corporal/i.test(cardioBody), 'Composição corporal should not appear in Cardio segment');

          await session.page.getByRole('button', { name: /^corpóreos$/i }).click();
          await assertions.assertComposicaoLabel(session.page);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R1.4-03',
      tier: 2,
      feature: 'R1.4 COMPOSICAO_CORPORAL',
      name: 'Searching "Composição" finds protocols while UI never renders raw COMPOSICAO_CORPORAL',
      async run({ browser }) {
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.loginViaUi(session.page, config.ADMIN_CREDENTIALS);
          await auth.setActiveAcademiaStorage(session.page, config.SEEDED_CLIENT_TENANT_ID);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });

          await session.page.locator('main button').filter({ hasText: /@/i }).first().click();
          await session.page.getByPlaceholder(/buscar|protocolo/i).first().fill('Composição');
          await assertions.assertComposicaoLabel(session.page);
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R1.4-04',
      tier: 2,
      feature: 'R1.4 COMPOSICAO_CORPORAL',
      name: 'Tenantless user visiting /avaliacao/nova is guarded safely to / without 5xx or crash',
      async run({ browser }) {
        const id = api.makeUniqueIdentity(runId, 'novaguard');
        const session = await browserHelper.createTrackedContext(browser);
        try {
          await auth.registerViaUi(session.page, {
            userName: id.userName,
            email: id.email,
            password: id.password,
          });
          await flows.completeOnboardingExploreUi(session.page);
          await session.page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });
          await session.page.waitForURL((u) => !u.pathname.includes('/avaliacao/nova'), {
            timeout: config.TIMEOUTS.navigation,
          });
          assertions.assertTelemetryClean(session.telemetry);
        } finally {
          await session.context.close();
        }
      },
    },
    {
      id: 'T2-R1.4-05',
      tier: 2,
      feature: 'R1.4 COMPOSICAO_CORPORAL',
      name: 'Favorited COMPOSICAO_CORPORAL protocol appears under "Favoritos" segment in /avaliacao/nova labeled "Composição corporal"',
      async run({ browser }) {
        await withFreshPersonalUser(browser, 'favcomp', async ({ page, reg, onb }) => {
          await api.createClienteApi(onb.auth.token, onb.tenant.id, {
            fullName: `Aluno FavComp ${runId}`,
            email: `favcomp.${runId}@proinsight.test`,
            phone: '11988887777',
            cpf: api.generateValidCpf(),
            dataNascimento: '1995-05-15',
            sexo: 'MASCULINO',
          });
          const favRes = await api.apiRequest(
            `/avaliacoes/favoritos?userId=${encodeURIComponent(reg.userId)}&protocoloId=${encodeURIComponent('protocolo_bioimpedancia')}`,
            {
              method: 'POST',
              token: onb.auth.token,
              academiaId: onb.tenant.id,
            },
          );
          assert.ok(favRes.ok, `Expected 2xx on POST /avaliacoes/favoritos, got ${favRes.status}: ${favRes.rawText}`);

          await page.goto(`${config.FRONTEND_URL}/avaliacao/nova`, { waitUntil: 'networkidle' });
          await page.locator('main button').filter({ hasText: /@/i }).first().click();
          await page.getByRole('button', { name: /^favoritos$/i }).click();
          await assertions.assertComposicaoLabel(page);
        });
      },
    },
  ];
}

module.exports = { buildTests };

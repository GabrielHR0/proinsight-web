'use strict';

const config = require('../config.cjs');
const api = require('./api.cjs');

async function openSysVaultCatalogTab(page) {
  await page.goto(`${config.FRONTEND_URL}/sys-internal/x89-vault`, { waitUntil: 'networkidle' });
  await page
    .getByRole('heading', { name: /governança global|vault/i })
    .waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });

  const catalogTab = page.getByRole('tab', { name: /catálogo de planos/i });
  await catalogTab.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  await catalogTab.click();

  await page
    .getByText(/planos cadastrados no banco/i)
    .waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  await page
    .getByText(/tabelas de preço dinâmicas/i)
    .waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
}

async function createClienteViaUi(page, opts) {
  const {
    fullName,
    email,
    phone = '11999998888',
    cpf = api.generateValidCpf(),
    sexo = 'Masculino',
  } = opts;

  await page.goto(`${config.FRONTEND_URL}/clientes`, { waitUntil: 'networkidle' });
  const novoBtn = page.getByRole('button', { name: /novo aluno/i }).first();
  await novoBtn.waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
  await novoBtn.click();

  await page.getByPlaceholder(/nome do aluno/i).fill(fullName);
  await page.getByPlaceholder(/email@exemplo\.com/i).fill(email);
  await page.getByPlaceholder(/\(11\)\s*99999-9999/i).fill(phone);
  await page.getByPlaceholder(/000\.000\.000-00/i).fill(cpf);

  // Select Sexo (Radix Select) inside <main> (avoids matching Sidebar's <select> TenantSwitcher)
  const sexoTrigger = page.locator('main').getByRole('combobox').first();
  await sexoTrigger.click();
  await page.getByRole('option', { name: new RegExp(`^${sexo}$`, 'i') }).click();

  // Select Data de nascimento (Calendar Popover) - explicitly wait past Sexo Select close transition
  const dateBtn = page.locator('main').getByRole('button', { name: /selecione a data/i }).first();
  await dateBtn.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  await dateBtn.click();
  const dayBtn = page.locator('[role="gridcell"] button:not([disabled])').first();
  await dayBtn.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  await dayBtn.click();

  const createRespPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/clientes') && res.request().method() === 'POST',
    { timeout: config.TIMEOUTS.navigation },
  );

  await page.getByRole('button', { name: /^cadastrar$/i }).click();
  const createResp = await createRespPromise;
  if (!createResp.ok()) {
    const body = await createResp.text().catch(() => '');
    throw new Error(`UI createCliente failed (${createResp.status()}): ${body}`);
  }

  // Wait for success message and automatic redirect back to list
  await page.getByText(/aluno cadastrado!/i).waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  await page
    .getByRole('heading', { name: /^alunos$/i })
    .waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
  await page.waitForLoadState('networkidle').catch(() => {});
  return createResp.json();
}

async function selectOnboardingOption(page, optionPattern) {
  if (!page.url().includes('/onboarding')) {
    await page.goto(`${config.FRONTEND_URL}/onboarding`, { waitUntil: 'networkidle' });
  }
  const trigger = page
    .getByRole('button', { name: optionPattern })
    .or(page.locator('[role="button"]').filter({ hasText: optionPattern }))
    .first();
  await trigger.waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
  await trigger.click();
}

async function completeOnboardingAcademiaUi(page, payload) {
  await selectOnboardingOption(page, /criar academia|estúdio/i);

  const nameInput = page
    .getByLabel(/nome da academia|nome do estúdio|nome/i)
    .or(page.getByPlaceholder(/nome da academia|nome/i))
    .first();
  await nameInput.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  await nameInput.fill(payload.name);

  const documentNumber = payload.documentNumber || api.generateValidCnpj();
  const cnpjInput = page.getByLabel(/cnpj|documento/i).first();
  if (await cnpjInput.count()) {
    await cnpjInput.fill(documentNumber);
  } else {
    throw new Error('CNPJ field not found on onboarding page (required by backend)');
  }
  if (payload.razaoSocial) {
    const rsInput = page.getByLabel(/razão social/i).first();
    if (await rsInput.count()) await rsInput.fill(payload.razaoSocial);
  }
  if (payload.telefone) {
    const telInput = page.getByLabel(/telefone/i).first();
    if (await telInput.count()) await telInput.fill(payload.telefone);
  }
  if (payload.endereco) {
    const endInput = page.getByLabel(/endereço/i).first();
    if (await endInput.count()) await endInput.fill(payload.endereco);
  }

  const respPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/onboarding/academia') && res.request().method() === 'POST',
    { timeout: config.TIMEOUTS.navigation },
  );

  const submitBtn = page
    .locator('form button[type="submit"]')
    .or(page.getByRole('button', { name: /criar academia|confirmar|concluir|criar/i }).last())
    .first();
  await submitBtn.click();

  const resp = await respPromise;
  if (!resp.ok()) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`UI onboarding/academia failed (${resp.status()}): ${txt}`);
  }

  await page.waitForURL((url) => url.pathname === '/' || !url.pathname.includes('/onboarding'), {
    timeout: config.TIMEOUTS.navigation,
  });
  await page.waitForLoadState('networkidle').catch(() => {});
  return resp.json();
}

async function completeOnboardingPersonalUi(page, payload = {}) {
  let respSettled = false;
  const respPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/onboarding/personal') && res.request().method() === 'POST',
    { timeout: config.TIMEOUTS.navigation },
  );
  respPromise
    .then(() => {
      respSettled = true;
    })
    .catch(() => {});

  await selectOnboardingOption(page, /personal trainer autônomo|sou personal/i);

  if (!respSettled && payload.name !== undefined) {
    const nameInput = page
      .getByLabel(/nome|espaço|consultoria/i)
      .or(page.getByPlaceholder(/personal|nome/i))
      .first();
    if (await nameInput.count()) {
      await nameInput.fill(payload.name);
    }
  }

  if (!respSettled) {
    const submitBtn = page
      .locator('form button[type="submit"]')
      .or(page.getByRole('button', { name: /continuar|confirmar|começar|criar espaço|criar perfil|finalizar/i }))
      .last();
    if (await submitBtn.count()) {
      await submitBtn.click();
    }
  }

  const resp = await respPromise;
  if (!resp.ok()) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`UI onboarding/personal failed (${resp.status()}): ${txt}`);
  }

  await page.waitForURL((url) => url.pathname === '/' || !url.pathname.includes('/onboarding'), {
    timeout: config.TIMEOUTS.navigation,
  });
  await page.waitForLoadState('networkidle').catch(() => {});
  return resp.json();
}

async function completeOnboardingJoinUi(page, code) {
  await selectOnboardingOption(page, /fui convidado|código de convite|entrar em equipe/i);

  const codeInput = page
    .getByLabel(/código/i)
    .or(page.getByPlaceholder(/código|convite/i))
    .first();
  await codeInput.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  await codeInput.fill(code);

  const respPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/onboarding/join') && res.request().method() === 'POST',
    { timeout: config.TIMEOUTS.navigation },
  );

  const submitBtn = page
    .locator('form button[type="submit"]')
    .or(page.getByRole('button', { name: /entrar|ingressar|confirmar|validar/i }).last())
    .first();
  await submitBtn.click();

  const resp = await respPromise;
  if (!resp.ok()) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`UI onboarding/join failed (${resp.status()}): ${txt}`);
  }

  await page.waitForURL((url) => url.pathname === '/' || !url.pathname.includes('/onboarding'), {
    timeout: config.TIMEOUTS.navigation,
  });
  await page.waitForLoadState('networkidle').catch(() => {});
  return resp.json();
}

async function completeOnboardingExploreUi(page) {
  await selectOnboardingOption(page, /explorar primeiro|continuar sem academia/i);
  await page.waitForURL((url) => url.pathname === '/' || !url.pathname.includes('/onboarding'), {
    timeout: config.TIMEOUTS.navigation,
  });
  await page
    .locator('main#main-content [aria-label="Modo Explorar Primeiro"], main#main-content h1')
    .first()
    .waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
  await page.waitForLoadState('networkidle').catch(() => {});
}

async function logoutViaUi(page) {
  await page.goto(`${config.FRONTEND_URL}/perfil`, { waitUntil: 'networkidle' });
  const logoutBtn = page.getByRole('button', { name: /sair da conta/i });
  await logoutBtn.waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });

  const logoutPromise = page
    .waitForResponse(
      (res) => res.url().includes('/api/v1/auth/logout') && res.request().method() === 'POST',
      { timeout: config.TIMEOUTS.action },
    )
    .catch(() => null);

  await logoutBtn.click();
  await logoutPromise;
  await page.waitForURL((url) => url.pathname.endsWith('/login'), {
    timeout: config.TIMEOUTS.navigation,
  });
}

module.exports = {
  openSysVaultCatalogTab,
  createClienteViaUi,
  selectOnboardingOption,
  completeOnboardingAcademiaUi,
  completeOnboardingPersonalUi,
  completeOnboardingJoinUi,
  completeOnboardingExploreUi,
  logoutViaUi,
};

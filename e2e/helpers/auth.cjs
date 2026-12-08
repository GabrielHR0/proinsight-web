'use strict';

const config = require('../config.cjs');
const api = require('./api.cjs');

async function getStorageSnapshot(page) {
  return page.evaluate((keys) => ({
    token: window.localStorage.getItem(keys.token),
    refreshToken: window.localStorage.getItem(keys.refreshToken),
    academiaId: window.localStorage.getItem(keys.academiaId),
  }), config.STORAGE_KEYS);
}

async function setActiveAcademiaStorage(page, academiaId) {
  await page.evaluate(
    ({ key, val }) => {
      if (val === null || val === undefined) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, String(val));
      }
    },
    { key: config.STORAGE_KEYS.academiaId, val: academiaId },
  );
}

async function clearAuthStorage(page) {
  await page.evaluate((keys) => {
    window.localStorage.removeItem(keys.token);
    window.localStorage.removeItem(keys.refreshToken);
    window.localStorage.removeItem(keys.academiaId);
  }, config.STORAGE_KEYS);
}

async function loginViaUi(page, credentials = config.ADMIN_CREDENTIALS) {
  await page.goto(`${config.FRONTEND_URL}/login`, { waitUntil: 'networkidle' });

  const loginInput = page.getByLabel(/e-mail ou usuário/i);
  await loginInput.waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
  await loginInput.fill(credentials.login || credentials.email);

  const passwordInput = page.getByLabel(/^senha$/i);
  await passwordInput.fill(credentials.password);

  const loginResponsePromise = page.waitForResponse(
    (resp) => resp.url().includes('/api/v1/auth/login') && resp.request().method() === 'POST',
    { timeout: config.TIMEOUTS.navigation },
  );

  await page.getByRole('button', { name: /entrar/i }).click();
  const loginResp = await loginResponsePromise;
  if (loginResp.status() !== 200) {
    throw new Error(`UI login returned HTTP ${loginResp.status()}`);
  }

  await page.waitForURL((url) => !url.pathname.endsWith('/login'), {
    timeout: config.TIMEOUTS.navigation,
  });
  await page.waitForLoadState('networkidle').catch(() => {});
  return loginResp.json();
}

/**
 * Registers a user via /register UI. CPF is required by the backend and is
 * auto-generated when omitted; CREF remains optional.
 */
async function registerViaUi(page, { userName, email, password, confirmPassword, cref, cpf }) {
  await page.goto(`${config.FRONTEND_URL}/register`, { waitUntil: 'networkidle' });

  const emailInput = page.getByLabel(/e-mail/i).first();
  await emailInput.waitFor({ state: 'visible', timeout: config.TIMEOUTS.navigation });
  await emailInput.fill(email);

  const nameInput = page.getByLabel(/nome/i).first();
  await nameInput.fill(userName);

  if (cref) {
    const crefInput = page.getByLabel(/cref/i);
    if (await crefInput.count()) {
      await crefInput.first().fill(cref);
    }
  }

  const cpfInput = page.getByLabel(/cpf/i);
  if (!(await cpfInput.count())) {
    throw new Error('CPF field not found on register page (required by backend)');
  }
  await cpfInput.first().fill(cpf || api.generateValidCpf());

  const passwordInput = page.getByLabel(/^senha$/i).first();
  await passwordInput.fill(password);

  const confirmInput = page.getByLabel(/confirmar senha/i);
  if (await confirmInput.count()) {
    await confirmInput.first().fill(confirmPassword !== undefined ? confirmPassword : password);
  }

  const regResponsePromise = page.waitForResponse(
    (resp) => resp.url().includes('/api/v1/auth/register') && resp.request().method() === 'POST',
    { timeout: config.TIMEOUTS.navigation },
  );

  await page.getByRole('button', { name: /criar conta/i }).click();
  const regResp = await regResponsePromise;
  if (!regResp.ok()) {
    const errText = await regResp.text().catch(() => '');
    throw new Error(`UI register returned HTTP ${regResp.status()}: ${errText}`);
  }

  await page.waitForURL((url) => !url.pathname.endsWith('/register'), {
    timeout: config.TIMEOUTS.navigation,
  });
  await page.waitForLoadState('networkidle').catch(() => {});
  return regResp.json();
}

/**
 * Switches tenant via the Global Tenant Switcher in Sidebar (desktop) or MenuDrawer (mobile).
 */
async function switchTenantInUi(page, targetTenantName, options = {}) {
  const isMobile = Boolean(options.mobile);
  let container;

  if (isMobile) {
    const menuTrigger = page.getByRole('button', { name: /abrir menu|menu/i }).first();
    await menuTrigger.click();
    container = page.getByRole('dialog', { name: /menu de navegação/i });
    await container.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  } else {
    container = page.locator('aside[aria-label="Menu lateral"]');
    await container.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  }

  const nameRe = new RegExp(escapeRegExp(targetTenantName), 'i');

  // Strategy 1: native <select>
  const nativeSelect = container.locator('select');
  if (await nativeSelect.count()) {
    const selectEl = nativeSelect.first();
    const optLabels = await selectEl.locator('option').allTextContents();
    const matched = optLabels.find((lbl) => nameRe.test(lbl));
    if (matched) {
      await selectEl.selectOption({ label: matched });
      await page.waitForLoadState('networkidle').catch(() => {});
      return;
    }
  }

  // Strategy 2: ARIA combobox / button trigger inside Sidebar or MenuDrawer
  const switcherTrigger = container
    .locator('[data-testid="tenant-switcher"], [role="combobox"], button[aria-label*="organiza"], button[aria-label*="academia"], button[aria-label*="tenant"], button[aria-label*="espaço"], button[aria-haspopup]')
    .first();

  await switcherTrigger.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  await switcherTrigger.click();

  const option = page
    .getByRole('option', { name: nameRe })
    .or(page.getByRole('menuitem', { name: nameRe }))
    .or(page.getByRole('menuitemradio', { name: nameRe }))
    .or(page.locator('[role="listbox"] *, [role="menu"] *').filter({ hasText: nameRe }))
    .first();

  await option.waitFor({ state: 'visible', timeout: config.TIMEOUTS.action });
  await option.click();
  await page.waitForLoadState('networkidle').catch(() => {});
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  getStorageSnapshot,
  setActiveAcademiaStorage,
  clearAuthStorage,
  loginViaUi,
  registerViaUi,
  switchTenantInUi,
};

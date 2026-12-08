'use strict';

const { chromium } = require('playwright');
const config = require('../config.cjs');

async function launchBrowser(options = {}) {
  const headed = options.headed !== undefined ? options.headed : process.env.E2E_HEADED === '1';
  return chromium.launch({ headless: !headed });
}

/**
 * Creates an isolated BrowserContext + Page with comprehensive R3 telemetry listeners:
 * - pageerror
 * - console errors & React DOM nesting warnings
 * - dialog auto-accept
 * - API request X-Academia-Id tracking
 * - API response HTTP >= 500 tracking
 */
async function createTrackedContext(browser, options = {}) {
  const viewport = options.mobile ? config.VIEWPORTS.mobile : config.VIEWPORTS.desktop;
  const contextOptions = {
    viewport: { width: viewport.width, height: viewport.height },
  };
  if (viewport.deviceScaleFactor) {
    contextOptions.deviceScaleFactor = viewport.deviceScaleFactor;
  }

  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  page.setDefaultTimeout(config.TIMEOUTS.action);
  page.setDefaultNavigationTimeout(config.TIMEOUTS.navigation);

  const telemetry = {
    pageErrors: [],
    consoleErrors: [],
    domNestingWarnings: [],
    dialogs: [],
    apiRequests: [],
    apiResponses: [],
    serverErrors: [],
    allowedHttpErrorStatuses: new Set(options.allowHttpErrorStatuses || []),
  };

  page.on('dialog', async (dialog) => {
    telemetry.dialogs.push({ type: dialog.type(), message: dialog.message() });
    await dialog.accept();
  });

  page.on('pageerror', (err) => {
    telemetry.pageErrors.push(err && err.stack ? err.stack : String(err));
  });

  page.on('console', (msg) => {
    const type = msg.type();
    const text = msg.text();

    if (/cannot be a descendant of|validateDOMNesting|Hydration failed/i.test(text)) {
      telemetry.domNestingWarnings.push(`[${type}] ${text}`);
    }

    if (type === 'error') {
      // Allow Chromium's built-in resource status log only when test explicitly expects 4xx
      const statusMatch = text.match(/responded with a status of (\d{3})/);
      if (statusMatch && telemetry.allowedHttpErrorStatuses.has(Number(statusMatch[1]))) {
        return;
      }
      telemetry.consoleErrors.push(text);
    }
  });

  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith(config.API_BASE_URL)) {
      telemetry.apiRequests.push({
        method: req.method(),
        url,
        path: url.slice(config.API_BASE_URL.length),
        academiaIdHeader: req.headers()['x-academia-id'] || null,
        hasAuth: Boolean(req.headers().authorization),
        ts: Date.now(),
      });
    }
  });

  page.on('response', (res) => {
    const url = res.url();
    if (url.startsWith(config.API_BASE_URL)) {
      const status = res.status();
      const entry = {
        method: res.request().method(),
        url,
        path: url.slice(config.API_BASE_URL.length),
        status,
        academiaIdHeader: res.request().headers()['x-academia-id'] || null,
        ts: Date.now(),
      };
      telemetry.apiResponses.push(entry);
      if (status >= 500) {
        telemetry.serverErrors.push(entry);
      }
    }
  });

  function clearTelemetry() {
    telemetry.pageErrors.length = 0;
    telemetry.consoleErrors.length = 0;
    telemetry.domNestingWarnings.length = 0;
    telemetry.dialogs.length = 0;
    telemetry.apiRequests.length = 0;
    telemetry.apiResponses.length = 0;
    telemetry.serverErrors.length = 0;
  }

  function allowHttpStatusErrors(statuses) {
    for (const s of statuses) {
      telemetry.allowedHttpErrorStatuses.add(Number(s));
    }
  }

  return {
    context,
    page,
    telemetry,
    clearTelemetry,
    allowHttpStatusErrors,
  };
}

module.exports = {
  launchBrowser,
  createTrackedContext,
};

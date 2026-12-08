'use strict';

const assert = require('assert');

function assertTelemetryClean(telemetry, options = {}) {
  if (!telemetry) return;

  assert.strictEqual(
    telemetry.pageErrors.length,
    0,
    `Uncaught browser pageerror(s): ${telemetry.pageErrors.join(' | ')}`,
  );

  assert.strictEqual(
    telemetry.domNestingWarnings.length,
    0,
    `React DOM nesting / hydration warning(s): ${telemetry.domNestingWarnings.join(' | ')}`,
  );

  assert.strictEqual(
    telemetry.serverErrors.length,
    0,
    `Unexpected HTTP 5xx responses: ${JSON.stringify(telemetry.serverErrors)}`,
  );

  if (!options.ignoreConsoleErrors) {
    assert.strictEqual(
      telemetry.consoleErrors.length,
      0,
      `Unexpected browser console.error(s): ${telemetry.consoleErrors.join(' | ')}`,
    );
  }
}

async function assertNoRNaN(page, rootSelector = 'body') {
  const text = await page.locator(rootSelector).innerText();
  assert.ok(!/R\$\s*NaN|\bNaN\b/.test(text), `Found NaN / R$ NaN in ${rootSelector}: ${text.slice(0, 500)}`);
}

async function assertEmptyPlanLinks(page, rootSelector = 'body') {
  const text = await page.locator(rootSelector).innerText();
  const emptyPlanoMatch = text.match(/plano:[^\S\r\n]*(?:$|•|\||undefined\b|null\b|\r?\n)/im);
  assert.ok(
    !emptyPlanoMatch,
    `Found empty "plano:" linkage in ${rootSelector}: ${emptyPlanoMatch ? JSON.stringify(emptyPlanoMatch[0]) : ''}`,
  );
}

async function assertNoDomButtonNesting(page) {
  const nestedCount = await page.evaluate(() => document.querySelectorAll('button button').length);
  assert.strictEqual(nestedCount, 0, `Found ${nestedCount} nested <button> inside <button> elements`);
}

async function assertNoCapitalizeTransform(locator) {
  const count = await locator.count();
  assert.ok(count > 0, 'Expected at least 1 element to verify non-capitalize CSS');

  for (let i = 0; i < count; i += 1) {
    const el = locator.nth(i);
    const info = await el.evaluate((node) => {
      const style = window.getComputedStyle(node);
      return {
        text: node.textContent || '',
        textTransform: style.textTransform,
        className: typeof node.className === 'string' ? node.className : '',
      };
    });
    assert.notStrictEqual(
      info.textTransform,
      'capitalize',
      `Element "${info.text}" has computed text-transform: capitalize`,
    );
    assert.ok(
      !info.className.split(/\s+/).includes('capitalize'),
      `Element "${info.text}" still has Tailwind "capitalize" class (${info.className})`,
    );
  }
}

async function assertComposicaoLabel(page) {
  const bodyText = await page.locator('body').innerText();
  assert.ok(
    !bodyText.includes('COMPOSICAO_CORPORAL'),
    'Raw enum string "COMPOSICAO_CORPORAL" must not be displayed in UI',
  );
  assert.ok(
    /Composição corporal/i.test(bodyText),
    'Expected friendly label "Composição corporal" in UI',
  );
}

function assertXAcademiaIdRequests(telemetry, expectedAcademiaId, pathFragment) {
  const matching = telemetry.apiRequests.filter(
    (r) => !pathFragment || r.path.includes(pathFragment),
  );
  assert.ok(
    matching.length > 0,
    `Expected at least 1 API request matching "${pathFragment || '*'}"`,
  );

  for (const req of matching) {
    if (expectedAcademiaId === null) {
      assert.strictEqual(
        req.academiaIdHeader,
        null,
        `Expected X-Academia-Id to be omitted on ${req.method} ${req.path}, got "${req.academiaIdHeader}"`,
      );
    } else {
      assert.strictEqual(
        req.academiaIdHeader,
        expectedAcademiaId,
        `Expected X-Academia-Id="${expectedAcademiaId}" on ${req.method} ${req.path}, got "${req.academiaIdHeader}"`,
      );
    }
  }
}

module.exports = {
  assertTelemetryClean,
  assertNoRNaN,
  assertEmptyPlanLinks,
  assertNoDomButtonNesting,
  assertNoCapitalizeTransform,
  assertComposicaoLabel,
  assertXAcademiaIdRequests,
};

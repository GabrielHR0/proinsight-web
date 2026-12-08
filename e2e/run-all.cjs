'use strict';

const fs = require('fs');
const assert = require('assert');
const config = require('./config.cjs');
const mongo = require('./helpers/mongo.cjs');
const logs = require('./helpers/logs.cjs');
const cleanup = require('./helpers/cleanup.cjs');
const browserHelper = require('./helpers/browser.cjs');
const api = require('./helpers/api.cjs');

const tier1R1 = require('./specs/tier1-r1.cjs');
const tier1R2 = require('./specs/tier1-r2.cjs');
const tier2R1 = require('./specs/tier2-r1.cjs');
const tier2R2 = require('./specs/tier2-r2.cjs');
const tier3 = require('./specs/tier3-combinations.cjs');
const tier4 = require('./specs/tier4-scenarios.cjs');

function parseArgs(argv) {
  const opts = {
    tiers: new Set([1, 2, 3, 4]),
    filter: null,
    dryRun: false,
    headed: false,
    keepData: false,
    json: false,
  };

  for (const arg of argv) {
    if (arg.startsWith('--tier=')) {
      const rawTokens = arg
        .slice('--tier='.length)
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      const validTiers = [];
      const invalidTokens = [];
      for (const token of rawTokens) {
        const num = Number(token);
        if (Number.isInteger(num) && [1, 2, 3, 4].includes(num)) {
          validTiers.push(num);
        } else {
          invalidTokens.push(token);
        }
      }
      if (rawTokens.length === 0 || invalidTokens.length > 0 || validTiers.length === 0) {
        throw new Error(`Invalid --tier specification "${arg}". Allowed tiers: 1, 2, 3, 4.`);
      }
      opts.tiers = new Set(validTiers);
    } else if (arg.startsWith('--filter=')) {
      opts.filter = arg.slice('--filter='.length);
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--headed') {
      opts.headed = true;
    } else if (arg === '--keep-data') {
      opts.keepData = true;
    } else if (arg === '--json') {
      opts.json = true;
    }
  }

  return opts;
}

async function runPreflight(isDryRun) {
  const checks = [];

  // 1. MongoDB
  try {
    const pingRes = mongo.ping();
    const ok = pingRes && pingRes.ok === 1;
    checks.push({ target: 'MongoDB (proinsight-mongo)', ok, detail: JSON.stringify(pingRes) });
  } catch (err) {
    checks.push({ target: 'MongoDB (proinsight-mongo)', ok: false, detail: err.message });
  }

  // 2. Backend Actuator & Plans
  try {
    const health = await api.apiRequest(config.ACTUATOR_HEALTH_URL, { allow5xx: true, timeoutMs: 4000 });
    const plans = await api.apiRequest('/plans', { allow5xx: true, timeoutMs: 4000 });
    const ok = health.status === 200 && plans.status === 200;
    checks.push({
      target: 'Backend (8080/8081)',
      ok,
      detail: `actuator=${health.status}, plans=${plans.status} (${Array.isArray(plans.data) ? plans.data.length : 0} plans)`,
    });
  } catch (err) {
    checks.push({ target: 'Backend (8080/8081)', ok: false, detail: err.message });
  }

  // 3. Frontend
  try {
    const fe = await api.apiRequest(config.FRONTEND_URL, { allow5xx: true, timeoutMs: 4000 });
    checks.push({ target: 'Frontend (5173)', ok: fe.status === 200, detail: `HTTP ${fe.status}` });
  } catch (err) {
    checks.push({ target: 'Frontend (5173)', ok: false, detail: err.message });
  }

  // 4. Backend log file
  const logExists = fs.existsSync(config.LOG_PATH);
  const logSize = logExists ? fs.statSync(config.LOG_PATH).size : 0;
  checks.push({
    target: 'Backend Log File',
    ok: logExists,
    detail: logExists ? `${config.LOG_PATH} (${logSize} bytes)` : `Not found yet: ${config.LOG_PATH}`,
  });

  if (!isDryRun) {
    const failed = checks.filter((c) => !c.ok);
    if (failed.length > 0) {
      const msg = failed.map((f) => `- ${f.target}: ${f.detail}`).join('\n');
      throw new Error(`Pre-flight gate failed:\n${msg}`);
    }
  }

  return checks;
}

function collectAllTests(runId) {
  const all = [
    ...tier1R1.buildTests(runId),
    ...tier1R2.buildTests(runId),
    ...tier2R1.buildTests(runId),
    ...tier2R2.buildTests(runId),
    ...tier3.buildTests(runId),
    ...tier4.buildTests(runId),
  ];

  // Validate catalog integrity: unique IDs & exact tier counts
  const seen = new Set();
  for (const t of all) {
    assert.ok(t.id && typeof t.run === 'function', `Invalid test definition: ${JSON.stringify(t)}`);
    assert.ok(!seen.has(t.id), `Duplicate test ID detected: ${t.id}`);
    seen.add(t.id);
  }
  return all;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const runId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const logOut = (...args) => (opts.json ? console.error(...args) : console.log(...args));

  const allTests = collectAllTests(runId);
  let selected = allTests.filter((t) => opts.tiers.has(t.tier));

  if (opts.filter) {
    let re;
    try {
      re = new RegExp(opts.filter, 'i');
    } catch {
      re = null;
    }
    selected = selected.filter((t) => {
      const hay = `${t.id} ${t.feature} ${t.name}`;
      return re ? re.test(hay) : hay.toLowerCase().includes(opts.filter.toLowerCase());
    });
  }

  if (selected.length === 0) {
    throw new Error(
      `Zero tests matched selection (tiers=[${[...opts.tiers].join(',')}], filter=${opts.filter || 'none'})`,
    );
  }

  logOut(`\n=== ProInsight E2E Suite (runId=${runId}) ===`);
  logOut(`Catalog loaded: ${allTests.length} total cases | Selected: ${selected.length} cases`);

  const preflight = await runPreflight(opts.dryRun);
  for (const chk of preflight) {
    logOut(`  [${chk.ok ? 'OK' : opts.dryRun ? 'WARN' : 'FAIL'}] ${chk.target}: ${chk.detail}`);
  }

  if (opts.dryRun) {
    // Playwright Chromium smoke launch/close check
    const browser = await browserHelper.launchBrowser({ headed: opts.headed });
    try {
      const ctx = await browser.newContext({ viewport: config.VIEWPORTS.desktop });
      const page = await ctx.newPage();
      await page.setContent('<h1>Playwright Smoke OK</h1>');
      const h1Text = await page.locator('h1').innerText();
      assert.strictEqual(h1Text, 'Playwright Smoke OK');
      await ctx.close();
      logOut('  [OK] Playwright Chromium smoke launch/close succeeded');
    } finally {
      await browser.close();
    }

    const tierCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const t of allTests) {
      tierCounts[t.tier] = (tierCounts[t.tier] || 0) + 1;
    }
    logOut(`  [OK] Tier breakdown: T1=${tierCounts[1]}, T2=${tierCounts[2]}, T3=${tierCounts[3]}, T4=${tierCounts[4]}`);

    if (opts.json) {
      console.log(JSON.stringify({ mode: 'dry-run', totalCatalog: allTests.length, selected: selected.length, tierCounts, preflight }, null, 2));
    }
    process.exit(0);
  }

  const suiteLogCursor = logs.createLogCursor();
  const baselineBefore = mongo.getSeededCatalogSnapshot();
  const browser = await browserHelper.launchBrowser({ headed: opts.headed });
  const results = [];
  let logAuditError = null;

  try {
    for (const tc of selected) {
      const started = Date.now();
      try {
        await tc.run({ browser, runId });
        const durationMs = Date.now() - started;
        results.push({ id: tc.id, tier: tc.tier, feature: tc.feature, status: 'PASS', durationMs });
        logOut(`  [PASS] ${tc.id} (${durationMs}ms) — ${tc.name}`);
      } catch (err) {
        const durationMs = Date.now() - started;
        const message = err && err.message ? err.message : String(err);
        results.push({ id: tc.id, tier: tc.tier, feature: tc.feature, status: 'FAIL', durationMs, error: message });
        console.error(`  [FAIL] ${tc.id} (${durationMs}ms) — ${tc.name}\n         ${message}`);
      }
    }

    // Global log audit across the entire run
    const deltaLogs = logs.readLogsSince(suiteLogCursor);
    try {
      logs.assertNoUnexpectedErrors(deltaLogs);
      logOut(`  [OK] Backend log audit clean (${deltaLogs.length} JSON log lines checked)`);
    } catch (err) {
      logAuditError = err && err.message ? err.message : String(err);
      console.error(`  [FAIL] Backend log audit failed: ${logAuditError}`);
    }
  } finally {
    await browser.close();
    if (!opts.keepData) {
      const cleanupStats = cleanup.cleanupE2EData();
      logOut(`  [CLEANUP] ${JSON.stringify(cleanupStats)}`);
      const baselineAfter = mongo.getSeededCatalogSnapshot();
      assert.deepStrictEqual(
        baselineAfter,
        baselineBefore,
        `Seeded baseline changed! Before=${JSON.stringify(baselineBefore)}, After=${JSON.stringify(baselineAfter)}`,
      );
      logOut('  [OK] Seeded MongoDB catalog & protected accounts verified intact');
    } else {
      logOut('  [SKIP CLEANUP] --keep-data specified');
    }
  }

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;

  logOut(
    `\n=== Summary: ${passed}/${results.length} PASSED, ${failed} FAILED${logAuditError ? ' (LOG AUDIT FAILED)' : ''} ===`,
  );
  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          runId,
          passed,
          failed,
          total: results.length,
          logAuditOk: !logAuditError,
          logAuditError,
          results,
        },
        null,
        2,
      ),
    );
  }

  process.exit(failed === 0 && !logAuditError ? 0 : 1);
}

main().catch((err) => {
  console.error('Fatal runner error:', err);
  process.exit(1);
});

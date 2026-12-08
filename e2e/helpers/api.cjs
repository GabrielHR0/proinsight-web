'use strict';

const crypto = require('crypto');
const config = require('../config.cjs');

let seqCounter = 0;

function nextSeq() {
  seqCounter += 1;
  return seqCounter;
}

function makeUniqueIdentity(runId, tag = 'user') {
  const seq = nextSeq();
  const safeTag = String(tag).replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
  const suffix = `${runId}_${seq}_${safeTag}`;
  return {
    email: `e2e.${runId}.${seq}.${safeTag}@proinsight.test`,
    userName: `e2e_${suffix}`,
    displayName: `E2E ${safeTag} ${seq}`,
    password: `E2ePass@${runId.slice(-4)}${seq}`,
    academiaName: `E2E Academia ${runId} ${seq}`,
    personalName: `E2E Personal ${runId} ${seq}`,
    clientEmail: `e2e.${runId}.${seq}.client@proinsight.test`,
    clientName: `E2E Aluno ${runId} ${seq}`,
  };
}

/**
 * Generates a mathematically valid 11-digit Brazilian CPF (unformatted).
 */
function generateValidCpf(seedNum) {
  const base = String(
    seedNum !== undefined
      ? 100000000 + (Math.abs(Number(seedNum)) % 899999999)
      : crypto.randomInt(100000000, 899999999),
  )
    .slice(0, 9)
    .split('')
    .map(Number);

  // Avoid all-equal digits
  if (base.every((d) => d === base[0])) {
    base[8] = (base[8] + 1) % 10;
  }

  const calcDigit = (digits, weightStart) => {
    let sum = 0;
    for (let i = 0; i < digits.length; i += 1) {
      sum += digits[i] * (weightStart - i);
    }
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const d1 = calcDigit(base, 10);
  const d2 = calcDigit([...base, d1], 11);
  return [...base, d1, d2].join('');
}

/**
 * Generates a mathematically valid 14-digit Brazilian CNPJ (unformatted).
 */
function generateValidCnpj(seedNum) {
  const prefix = String(
    seedNum !== undefined
      ? 10000000 + (Math.abs(Number(seedNum)) % 89999999)
      : crypto.randomInt(10000000, 89999999),
  ).slice(0, 8);
  const base = `${prefix}0001`.split('').map(Number);

  const calcDigit = (digits, weights) => {
    let sum = 0;
    for (let i = 0; i < digits.length; i += 1) {
      sum += digits[i] * weights[i];
    }
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const d1 = calcDigit(base, w1);
  const d2 = calcDigit([...base, d1], w2);
  return [...base, d1, d2].join('');
}

async function apiRequest(endpoint, options = {}) {
  const method = options.method || 'GET';
  const baseUrl = options.baseUrl || config.API_BASE_URL;
  const url = endpoint.startsWith('http')
    ? endpoint
    : `${baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.academiaId) {
    headers['X-Academia-Id'] = String(options.academiaId);
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || config.TIMEOUTS.api;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  const rawText = await response.text();
  let data = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = rawText;
    }
  }

  if (!options.allow5xx && response.status >= 500) {
    throw new Error(`HTTP ${response.status} on ${method} ${url}: ${rawText.slice(0, 400)}`);
  }

  return {
    status: response.status,
    ok: response.ok,
    headers: response.headers,
    data,
    rawText,
  };
}

function decodeJwtPayload(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length < 2) return null;
  const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
}

async function loginApi(credentials = config.ADMIN_CREDENTIALS) {
  const res = await apiRequest('/auth/login', {
    method: 'POST',
    body: {
      login: credentials.login || credentials.email,
      password: credentials.password,
    },
  });
  if (res.status !== 200) {
    throw new Error(`loginApi failed (${res.status}): ${res.rawText}`);
  }
  return res.data;
}

async function registerApi(payload) {
  const body = { ...payload };
  if (!body.cpf) {
    body.cpf = generateValidCpf();
  }
  return apiRequest('/auth/register', {
    method: 'POST',
    body,
  });
}

async function onboardAcademiaApi(token, payload) {
  const body = { ...payload };
  if (!body.documentNumber && !body.cnpj) {
    body.documentNumber = generateValidCnpj();
  }
  return apiRequest('/onboarding/academia', {
    method: 'POST',
    token,
    body,
  });
}

async function onboardPersonalApi(token, payload = {}) {
  return apiRequest('/onboarding/personal', {
    method: 'POST',
    token,
    body: payload,
  });
}

async function onboardJoinApi(token, code) {
  return apiRequest('/onboarding/join', {
    method: 'POST',
    token,
    body: { code },
  });
}

async function createInviteApi(token, tenantId, payload = {}) {
  return apiRequest(`/tenants/${tenantId}/invites`, {
    method: 'POST',
    token,
    academiaId: tenantId,
    body: payload,
  });
}

async function listInvitesApi(token, tenantId) {
  return apiRequest(`/tenants/${tenantId}/invites`, {
    method: 'GET',
    token,
    academiaId: tenantId,
  });
}

async function revokeInviteApi(token, tenantId, inviteId) {
  return apiRequest(`/tenants/${tenantId}/invites/${inviteId}`, {
    method: 'DELETE',
    token,
    academiaId: tenantId,
  });
}

async function createClienteApi(token, academiaId, clientePayload) {
  return apiRequest('/clientes', {
    method: 'POST',
    token,
    academiaId,
    body: clientePayload,
  });
}

/**
 * Rate-limiter note (`LoginRateLimiterFilter`):
 * `/api/v1/auth/{login,register,refresh,forgot-password,reset-password}` allows at most
 * 5 failed requests per 60-second window per IP. Successful (2xx) auth requests have a net
 * delta of 0 (+1 on entry, -1 on 2xx) and reset the window timer, so negative API auth
 * tests must stay strictly within the <= 5 failed auth calls per 60s budget.
 */

module.exports = {
  makeUniqueIdentity,
  generateValidCpf,
  generateValidCnpj,
  apiRequest,
  decodeJwtPayload,
  loginApi,
  registerApi,
  onboardAcademiaApi,
  onboardPersonalApi,
  onboardJoinApi,
  createInviteApi,
  listInvitesApi,
  revokeInviteApi,
  createClienteApi,
};

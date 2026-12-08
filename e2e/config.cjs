'use strict';

const path = require('path');

const FRONTEND_URL = process.env.E2E_FRONTEND_URL || 'http://localhost:5173';
const API_BASE_URL = process.env.E2E_API_BASE_URL || 'http://localhost:8080/api/v1';
const ACTUATOR_HEALTH_URL = process.env.E2E_ACTUATOR_URL || 'http://localhost:8081/actuator/health';

const MONGO_CONTAINER = process.env.E2E_MONGO_CONTAINER || 'proinsight-mongo';
const MONGO_URI =
  process.env.E2E_MONGO_URI ||
  'mongodb://root:example@localhost:27017/proinsight_dev?authSource=admin';

const LOG_PATH =
  process.env.E2E_LOG_PATH ||
  path.resolve('c:\\Users\\gabri\\Documents\\projetos\\proinsight\\logs\\proinsight.log');

const ADMIN_CREDENTIALS = {
  login: process.env.E2E_ADMIN_EMAIL || 'admin@proinsight.com',
  password: process.env.E2E_ADMIN_PASSWORD || 'Admin@123',
};

const STORAGE_KEYS = {
  token: 'proinsight_token',
  refreshToken: 'proinsight_refresh',
  academiaId: 'proinsight_academia_id',
};

const PROTECTED_ALLOWLIST = {
  emails: ['admin@proinsight.com', 'gabrielhenriqueojr@gmail.com'],
  userIds: ['6b00455989ade381cd6afcdf', '6b00469289ade381cd6afce0'],
  tenantIds: ['academia_padrao', '6b00469289ade381cd6afce1'],
  readonlyCollections: [
    'plans',
    'plan_prices',
    'roles',
    'protocolos',
    'tabelasClassificacao',
  ],
};

const SEEDED_CLIENT_TENANT_ID = '6b00469289ade381cd6afce1';
const SEEDED_LOWERCASE_CLIENT_EMAIL = 'carlos.antunes@email.com';

const VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844, deviceScaleFactor: 2 },
};

const TIMEOUTS = {
  action: 12000,
  navigation: 20000,
  api: 15000,
  shortWait: 800,
};

module.exports = {
  FRONTEND_URL,
  API_BASE_URL,
  ACTUATOR_HEALTH_URL,
  MONGO_CONTAINER,
  MONGO_URI,
  LOG_PATH,
  ADMIN_CREDENTIALS,
  STORAGE_KEYS,
  PROTECTED_ALLOWLIST,
  SEEDED_CLIENT_TENANT_ID,
  SEEDED_LOWERCASE_CLIENT_EMAIL,
  VIEWPORTS,
  TIMEOUTS,
};

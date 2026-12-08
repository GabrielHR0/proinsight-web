'use strict';

const { execFileSync } = require('child_process');
const config = require('../config.cjs');

/**
 * Execute JavaScript inside mongosh inside the Docker container.
 * Uses execFileSync (shell: false) to avoid pwsh/cmd.exe escaping & $ interpolation pitfalls on Windows.
 */
function runMongosh(jsBody) {
  const wrapped = `(() => { const __res = (() => { ${jsBody} })(); print(JSON.stringify(__res === undefined ? null : __res)); })()`;
  const stdout = execFileSync(
    'docker',
    ['exec', config.MONGO_CONTAINER, 'mongosh', config.MONGO_URI, '--quiet', '--eval', wrapped],
    {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    },
  );
  const trimmed = stdout.trim();
  if (!trimmed) return null;
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const lastLine = lines[lines.length - 1];
  return JSON.parse(lastLine);
}

/**
 * Generates MongoDB query expression supporting both String and ObjectId _id variants.
 */
function toIdVariantsExpr(ids) {
  const list = Array.isArray(ids) ? ids : [ids];
  const serialized = JSON.stringify(list.filter(Boolean).map(String));
  return `(${serialized}).flatMap((id) => { const out = [id]; if (/^[0-9a-fA-F]{24}$/.test(id)) { try { out.push(new ObjectId(id)); } catch (e) {} } return out; })`;
}

function ping() {
  return runMongosh('return db.runCommand({ ping: 1 });');
}

function getCollectionNames() {
  return runMongosh('return db.getCollectionNames();');
}

function findUserByEmail(email) {
  const safeEmail = JSON.stringify(String(email).toLowerCase());
  return runMongosh(`
    const doc = db.users.findOne({ email: ${safeEmail} });
    if (!doc) return null;
    doc.id = String(doc._id);
    delete doc._id;
    delete doc.password;
    return doc;
  `);
}

function findUserById(userId) {
  const variants = toIdVariantsExpr(userId);
  return runMongosh(`
    const doc = db.users.findOne({ _id: { $in: ${variants} } });
    if (!doc) return null;
    doc.id = String(doc._id);
    delete doc._id;
    delete doc.password;
    return doc;
  `);
}

function countUsersByEmail(email) {
  const safeEmail = JSON.stringify(String(email).toLowerCase());
  return runMongosh(`return db.users.countDocuments({ email: ${safeEmail} });`);
}

function findTenantById(tenantId) {
  const variants = toIdVariantsExpr(tenantId);
  return runMongosh(`
    const doc = db.tenants.findOne({ _id: { $in: ${variants} } });
    if (!doc) return null;
    doc.id = String(doc._id);
    delete doc._id;
    return doc;
  `);
}

function findTenantsByOwnerId(ownerId) {
  const safeOwner = JSON.stringify(String(ownerId));
  return runMongosh(`
    return db.tenants.find({ ownerId: ${safeOwner} }).toArray().map((doc) => {
      doc.id = String(doc._id);
      delete doc._id;
      return doc;
    });
  `);
}

function findInvitesByTenantId(tenantId) {
  const safeTid = JSON.stringify(String(tenantId));
  return runMongosh(`
    if (!db.getCollectionNames().includes('invites')) return [];
    return db.invites.find({ tenantId: ${safeTid} }).toArray().map((doc) => {
      doc.id = String(doc._id);
      delete doc._id;
      return doc;
    });
  `);
}

function findInviteByCode(code) {
  const safeCode = JSON.stringify(String(code));
  return runMongosh(`
    if (!db.getCollectionNames().includes('invites')) return null;
    const doc = db.invites.findOne({ code: ${safeCode} });
    if (!doc) return null;
    doc.id = String(doc._id);
    delete doc._id;
    return doc;
  `);
}

function expireInviteByCode(code) {
  const safeCode = JSON.stringify(String(code));
  return runMongosh(`
    if (!db.getCollectionNames().includes('invites')) return { matchedCount: 0, modifiedCount: 0 };
    return db.invites.updateOne(
      { code: ${safeCode} },
      { $set: { expiresAt: new Date(Date.now() - 3600 * 1000) } }
    );
  `);
}

function findClientesByAcademiaId(academiaId) {
  const safeAid = JSON.stringify(String(academiaId));
  return runMongosh(`
    return db.clientes.find({ academiaId: ${safeAid} }).toArray().map((doc) => {
      doc.id = String(doc._id);
      delete doc._id;
      return doc;
    });
  `);
}

function findClienteByEmail(email, academiaId) {
  const safeEmail = JSON.stringify(String(email));
  const safeAid = academiaId ? JSON.stringify(String(academiaId)) : 'null';
  return runMongosh(`
    const query = ${safeAid} ? { email: ${safeEmail}, academiaId: ${safeAid} } : { email: ${safeEmail} };
    const doc = db.clientes.findOne(query);
    if (!doc) return null;
    doc.id = String(doc._id);
    delete doc._id;
    return doc;
  `);
}

function findAvaliacoesByAcademiaId(academiaId) {
  const safeAid = JSON.stringify(String(academiaId));
  return runMongosh(`
    return db.avaliacoesFisicas.find({ academiaId: ${safeAid} }).toArray().map((doc) => {
      doc.id = String(doc._id);
      delete doc._id;
      return doc;
    });
  `);
}

function findFavoritosByUserId(userId) {
  const safeUid = JSON.stringify(String(userId));
  return runMongosh(`
    return db.usuario_protocolo_favoritos.find({ userId: ${safeUid} }).toArray().map((doc) => {
      doc.id = String(doc._id);
      delete doc._id;
      return doc;
    });
  `);
}

function findAuditLogsByActorEmail(email) {
  const safeEmail = JSON.stringify(String(email).toLowerCase());
  return runMongosh(`
    if (!db.getCollectionNames().includes('audit_logs')) return [];
    return db.audit_logs.find({ actorEmail: ${safeEmail} }).sort({ createdAt: -1 }).limit(50).toArray().map((doc) => {
      doc.id = String(doc._id);
      delete doc._id;
      return doc;
    });
  `);
}

function getSeededCatalogSnapshot() {
  return runMongosh(`
    return {
      plansCount: db.plans.countDocuments(),
      planPricesCount: db.plan_prices.countDocuments(),
      protectedUsers: db.users.countDocuments({
        email: { $in: ${JSON.stringify(config.PROTECTED_ALLOWLIST.emails)} }
      }),
      protectedTenants: db.tenants.countDocuments({
        _id: { $in: ${toIdVariantsExpr(config.PROTECTED_ALLOWLIST.tenantIds)} }
      }),
    };
  `);
}

module.exports = {
  runMongosh,
  toIdVariantsExpr,
  ping,
  getCollectionNames,
  findUserByEmail,
  findUserById,
  countUsersByEmail,
  findTenantById,
  findTenantsByOwnerId,
  findInvitesByTenantId,
  findInviteByCode,
  expireInviteByCode,
  findClientesByAcademiaId,
  findClienteByEmail,
  findAvaliacoesByAcademiaId,
  findFavoritosByUserId,
  findAuditLogsByActorEmail,
  getSeededCatalogSnapshot,
};

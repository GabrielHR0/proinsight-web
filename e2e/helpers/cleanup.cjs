'use strict';

const config = require('../config.cjs');
const mongo = require('./mongo.cjs');

/**
 * Idempotently remove synthetic E2E records (@proinsight.test / "E2E " prefix),
 * strictly guarding the protected allowlist and seeded catalog collections.
 */
function cleanupE2EData(options = {}) {
  const emailRegex = options.runPrefix
    ? `^e2e\\.${escapeRegex(options.runPrefix)}\\..*@proinsight\\.test$`
    : '^e2e\\..*@proinsight\\.test$';
  const tenantPrefix = options.tenantPrefix || 'E2E ';

  const protectedEmails = JSON.stringify(config.PROTECTED_ALLOWLIST.emails);
  const protectedUserIds = JSON.stringify(config.PROTECTED_ALLOWLIST.userIds);
  const protectedTenantIds = JSON.stringify(config.PROTECTED_ALLOWLIST.tenantIds);

  return mongo.runMongosh(`
    const protectedEmails = new Set(${protectedEmails}.map((e) => e.toLowerCase()));
    const protectedUserIds = new Set(${protectedUserIds});
    const protectedTenantIds = new Set(${protectedTenantIds});

    const e2eUsers = db.users.find({
      email: { $regex: ${JSON.stringify(emailRegex)}, $options: 'i' }
    }).toArray().filter((u) => {
      const uid = String(u._id);
      const email = String(u.email || '').toLowerCase();
      return !protectedEmails.has(email) && !protectedUserIds.has(uid);
    });

    const e2eUserIds = e2eUsers.map((u) => String(u._id));
    const e2eEmails = e2eUsers.map((u) => String(u.email));

    const tenantOrClauses = [
      { name: { $regex: ${JSON.stringify('^' + escapeRegex(tenantPrefix))} } }
    ];
    if (e2eUserIds.length > 0) {
      tenantOrClauses.push({ ownerId: { $in: e2eUserIds } });
    }

    const e2eTenants = db.tenants.find({ $or: tenantOrClauses }).toArray().filter((t) => {
      const tid = String(t._id);
      const ownerId = String(t.ownerId || '');
      return !protectedTenantIds.has(tid) && !protectedUserIds.has(ownerId);
    });

    const e2eTenantIds = e2eTenants.map((t) => String(t._id));

    const toVariants = (ids) => ids.flatMap((id) => {
      const out = [id];
      if (/^[0-9a-fA-F]{24}$/.test(id)) {
        try { out.push(new ObjectId(id)); } catch (e) {}
      }
      return out;
    });

    const collections = new Set(db.getCollectionNames());
    const stats = {};

    if (e2eUserIds.length > 0) {
      const nonProtectedPull = db.tenants.updateMany(
        { _id: { $nin: toVariants(${protectedTenantIds}) }, members: { $in: e2eUserIds } },
        { $pull: { members: { $in: e2eUserIds } } }
      );
      stats.pulledMembers = nonProtectedPull.modifiedCount || 0;
    }

    if (collections.has('invites') && (e2eTenantIds.length > 0 || e2eUserIds.length > 0)) {
      const orQ = [];
      if (e2eTenantIds.length > 0) orQ.push({ tenantId: { $in: e2eTenantIds } });
      if (e2eUserIds.length > 0) orQ.push({ createdByUserId: { $in: e2eUserIds } });
      stats.invites = db.invites.deleteMany({ $or: orQ }).deletedCount || 0;
    }

    if (collections.has('avaliacoesFisicas') && (e2eTenantIds.length > 0 || e2eUserIds.length > 0)) {
      const orQ = [];
      if (e2eTenantIds.length > 0) orQ.push({ academiaId: { $in: e2eTenantIds } });
      if (e2eUserIds.length > 0) orQ.push({ avaliadorId: { $in: e2eUserIds } });
      stats.avaliacoesFisicas = db.avaliacoesFisicas.deleteMany({ $or: orQ }).deletedCount || 0;
    }

    if (collections.has('clientes')) {
      const orQ = [{ email: { $regex: ${JSON.stringify(emailRegex)}, $options: 'i' } }];
      if (e2eTenantIds.length > 0) orQ.push({ academiaId: { $in: e2eTenantIds } });
      if (e2eEmails.length > 0) orQ.push({ email: { $in: e2eEmails } });
      // Never delete inside protected seeded tenants unless email itself is @proinsight.test
      stats.clientes = db.clientes.deleteMany({ $or: orQ }).deletedCount || 0;
    }

    if (collections.has('usuario_protocolo_favoritos') && e2eUserIds.length > 0) {
      stats.favoritos = db.usuario_protocolo_favoritos.deleteMany({ userId: { $in: e2eUserIds } }).deletedCount || 0;
    }

    if (collections.has('refresh_tokens') && e2eUserIds.length > 0) {
      stats.refresh_tokens = db.refresh_tokens.deleteMany({ userId: { $in: e2eUserIds } }).deletedCount || 0;
    }

    if (collections.has('revoked_tokens') && e2eUserIds.length > 0) {
      stats.revoked_tokens = db.revoked_tokens.deleteMany({ userId: { $in: e2eUserIds } }).deletedCount || 0;
    }

    if (collections.has('password_reset_tokens') && e2eUserIds.length > 0) {
      stats.password_reset_tokens = db.password_reset_tokens.deleteMany({ userId: { $in: e2eUserIds } }).deletedCount || 0;
    }

    if (collections.has('audit_logs') && (e2eUserIds.length > 0 || e2eEmails.length > 0 || e2eTenantIds.length > 0)) {
      const orQ = [];
      if (e2eUserIds.length > 0) orQ.push({ actorUserId: { $in: e2eUserIds } });
      if (e2eEmails.length > 0) orQ.push({ actorEmail: { $in: e2eEmails } });
      if (e2eTenantIds.length > 0) orQ.push({ academiaId: { $in: e2eTenantIds } });
      stats.audit_logs = db.audit_logs.deleteMany({ $or: orQ }).deletedCount || 0;
    }

    if (collections.has('academias') && e2eUserIds.length > 0) {
      stats.academias = db.academias.deleteMany({ ownerId: { $in: e2eUserIds } }).deletedCount || 0;
    }

    if (e2eTenantIds.length > 0) {
      stats.tenants = db.tenants.deleteMany({ _id: { $in: toVariants(e2eTenantIds) } }).deletedCount || 0;
    } else {
      stats.tenants = 0;
    }

    if (e2eUserIds.length > 0) {
      stats.users = db.users.deleteMany({ _id: { $in: toVariants(e2eUserIds) } }).deletedCount || 0;
    } else {
      stats.users = 0;
    }

    return stats;
  `);
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  cleanupE2EData,
};

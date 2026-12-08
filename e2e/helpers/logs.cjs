'use strict';

const fs = require('fs');
const config = require('../config.cjs');

/**
 * Snapshot the current byte offset and timestamp of logs/proinsight.log.
 */
function createLogCursor(logPath = config.LOG_PATH) {
  const exists = fs.existsSync(logPath);
  const offset = exists ? fs.statSync(logPath).size : 0;
  return {
    path: logPath,
    offset,
    startedAtIso: new Date().toISOString(),
  };
}

/**
 * Read newly appended JSON log lines from cursor.offset, handling 10MB rotation safely.
 */
function readLogsSince(cursor) {
  if (!cursor || !cursor.path || !fs.existsSync(cursor.path)) {
    return [];
  }

  const stat = fs.statSync(cursor.path);
  const start = stat.size < cursor.offset ? 0 : cursor.offset;
  if (stat.size <= start) {
    return [];
  }

  const length = stat.size - start;
  const buffer = Buffer.alloc(length);
  const fd = fs.openSync(cursor.path, 'r');
  let totalRead = 0;
  try {
    while (totalRead < length) {
      const bytesRead = fs.readSync(fd, buffer, totalRead, length - totalRead, start + totalRead);
      if (bytesRead <= 0) break;
      totalRead += bytesRead;
    }
  } finally {
    fs.closeSync(fd);
  }

  const actualBuffer = totalRead < length ? buffer.subarray(0, totalRead) : buffer;
  const raw = actualBuffer.toString('utf8');
  const lastNewlineIdx = actualBuffer.lastIndexOf(0x0a);
  const endsWithNewline = totalRead > 0 && actualBuffer[totalRead - 1] === 0x0a;

  const lines = raw.split(/\r?\n/);
  const entries = [];
  let lastLineFailed = false;

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      entries.push(parsed);
    } catch {
      if (i === lines.length - 1 && !endsWithNewline) {
        lastLineFailed = true;
      }
    }
  }

  if (lastLineFailed) {
    cursor.offset = lastNewlineIdx >= 0 ? start + lastNewlineIdx + 1 : start;
  } else {
    cursor.offset = start + totalRead;
  }

  return entries;
}

/**
 * Filter parsed JSON log entries by optional criteria.
 */
function findLogEntries(entries, filter = {}) {
  return (entries || []).filter((entry) => {
    if (filter.level && entry.level !== filter.level) return false;
    if (filter.loggerIncludes && !(entry.logger_name || '').includes(filter.loggerIncludes)) {
      return false;
    }
    const msg = entry.message || '';
    if (filter.messageIncludes && !msg.includes(filter.messageIncludes)) return false;
    if (filter.email && !msg.toLowerCase().includes(String(filter.email).toLowerCase())) {
      return false;
    }
    if (filter.userId && !msg.includes(String(filter.userId))) return false;
    if (filter.tenantId && !msg.includes(String(filter.tenantId))) return false;
    return true;
  });
}

/**
 * Assert zero ERROR log lines or Java stack traces unless explicitly allowlisted.
 */
function assertNoUnexpectedErrors(entries, options = {}) {
  const allowedLoggerPatterns = options.allowedLoggerPatterns || [];
  const allowedMessagePatterns = options.allowedMessagePatterns || [];

  const unexpected = (entries || []).filter((entry) => {
    const isErrorLevel = entry.level === 'ERROR';
    const hasStack = Boolean(entry.stack_trace);
    if (!isErrorLevel && !hasStack) return false;

    const logger = entry.logger_name || '';
    const msg = entry.message || '';
    const loggerAllowed = allowedLoggerPatterns.some((re) => re.test(logger));
    const msgAllowed = allowedMessagePatterns.some((re) => re.test(msg));
    return !(loggerAllowed || msgAllowed);
  });

  if (unexpected.length > 0) {
    const summary = unexpected
      .map((e) => `[${e['@timestamp']}] ${e.level} ${e.logger_name}: ${e.message}`)
      .join('\n');
    throw new Error(`Unexpected backend ERROR logs detected in proinsight.log:\n${summary}`);
  }
}

module.exports = {
  createLogCursor,
  readLogsSince,
  findLogEntries,
  assertNoUnexpectedErrors,
};

import { AuditLog } from '../models/AuditLog.js';

export async function recordAudit({ userId, action, resourceType, resourceId, changes }, session = null) {
  const doc = {
    user: userId,
    action,
    resourceType,
    resourceId,
    changes,
  };
  if (session) {
    await AuditLog.create([doc], { session });
  } else {
    await AuditLog.create(doc);
  }
}
export { recordAudit as logAudit };
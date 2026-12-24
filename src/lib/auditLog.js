// Records who changed what and when for the admin-only audit trail.
import { COL, saveDoc } from './firestore'

export const logAudit = async (actor, entry = {}) => {
  const user = actor?.user
  const profile = actor?.profile
  if (!user?.uid) return
  try {
    await saveDoc(COL.auditLogs, null, {
      action: entry.action || 'updated',
      entity: entry.entity || 'Record',
      entityId: entry.entityId || '',
      summary: entry.summary || '',
      details: entry.details || '',
      actorId: user.uid,
      actorName: profile?.name || user.displayName || user.email || 'Unknown user',
      actorEmail: profile?.email || user.email || '',
      actorRole: profile?.role || 'sales',
      createdAt: new Date().toISOString(),
    })
  } catch (error) {
    // Audit logging must never block the actual user action.
    console.error('Could not write audit log', error)
  }
}

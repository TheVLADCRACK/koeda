import { schema } from '@koeda/db';
import { and, desc, eq, inArray, isNull, max } from 'drizzle-orm';
import { getDb } from './db';
import { inAgency, type Membership } from './membership';

export type TeamMember = {
  id: string;
  userId: string;
  name: string;
  email: string;
  isOwner: boolean;
  roleLabel: string | null;
  permissions: string[];
  lastSeen: string | null;
};
export type PendingInvite = { id: string; name: string; email: string; roleLabel: string; expiresAt: string; expired: boolean };
export type CustomTemplate = { id: string; name: string; permissions: string[] };

/** Équipe de l'agence (A-33), lue sous RLS ; la dernière connexion vient des sessions. */
export async function loadTeam(m: Membership, userId: string) {
  const { members: mb, user: u, invitations: inv, roleTemplates: rt } = schema;
  return inAgency(m.agency.id, userId, async (tx) => {
    const members = await tx
      .select({
        id: mb.id,
        userId: mb.userId,
        name: u.name,
        email: u.email,
        isOwner: mb.isOwner,
        roleLabel: mb.roleLabel,
        permissions: mb.permissions,
      })
      .from(mb)
      .innerJoin(u, eq(u.id, mb.userId))
      .where(eq(mb.agencyId, m.agency.id))
      .orderBy(desc(mb.isOwner), mb.createdAt);
    const seen = members.length
      ? await tx
          .select({ userId: schema.session.userId, last: max(schema.session.updatedAt) })
          .from(schema.session)
          .where(inArray(schema.session.userId, members.map((x) => x.userId)))
          .groupBy(schema.session.userId)
      : [];
    const invites = await tx
      .select({
        id: inv.id,
        firstName: inv.firstName,
        lastName: inv.lastName,
        email: inv.email,
        roleLabel: inv.roleLabel,
        expiresAt: inv.expiresAt,
      })
      .from(inv)
      .where(and(eq(inv.agencyId, m.agency.id), isNull(inv.acceptedAt), isNull(inv.revokedAt)))
      .orderBy(desc(inv.createdAt));
    const templates = await tx
      .select({ id: rt.id, name: rt.name, permissions: rt.permissions })
      .from(rt)
      .where(eq(rt.agencyId, m.agency.id))
      .orderBy(rt.name);
    const lastSeen = new Map(seen.map((s) => [s.userId, s.last]));
    return {
      members: members.map<TeamMember>((x) => ({ ...x, lastSeen: lastSeen.get(x.userId)?.toISOString() ?? null })),
      invites: invites.map<PendingInvite>((i) => ({
        id: i.id,
        name: `${i.firstName} ${i.lastName}`,
        email: i.email,
        roleLabel: i.roleLabel,
        expiresAt: i.expiresAt.toISOString(),
        expired: i.expiresAt.getTime() < Date.now(),
      })),
      templates: templates satisfies CustomTemplate[],
    };
  });
}

export type SessionRow = { id: string; userAgent: string | null; updatedAt: string; current: boolean; userName?: string };

/** Sessions ouvertes : les siennes, et celles de l'équipe pour le propriétaire (A-35). */
export async function loadSessions(m: Membership, userId: string, currentSessionId: string) {
  const s = schema.session;
  const { db } = getDb();
  const cols = { id: s.id, userId: s.userId, userAgent: s.userAgent, updatedAt: s.updatedAt };
  const mine = await db.select(cols).from(s).where(eq(s.userId, userId)).orderBy(desc(s.updatedAt));
  let team: SessionRow[] = [];
  if (m.member.isOwner) {
    const others = await inAgency(m.agency.id, userId, (tx) =>
      tx
        .select({ userId: schema.members.userId, name: schema.user.name })
        .from(schema.members)
        .innerJoin(schema.user, eq(schema.user.id, schema.members.userId))
        .where(and(eq(schema.members.agencyId, m.agency.id), eq(schema.members.isOwner, false))),
    );
    const names = new Map(others.map((o) => [o.userId, o.name]));
    const rows = others.length
      ? await db.select(cols).from(s).where(inArray(s.userId, [...names.keys()])).orderBy(desc(s.updatedAt))
      : [];
    team = rows.map((r) => ({ id: r.id, userAgent: r.userAgent, updatedAt: r.updatedAt.toISOString(), current: false, userName: names.get(r.userId) }));
  }
  return {
    mine: mine.map<SessionRow>((r) => ({ id: r.id, userAgent: r.userAgent, updatedAt: r.updatedAt.toISOString(), current: r.id === currentSessionId })),
    team,
  };
}

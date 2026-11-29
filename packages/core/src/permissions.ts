// Permissions à la carte et rôles modèles (CDC § 5.2). L'utilisateur garde les cases cochées, pas le rôle.

export const PERMISSION_GROUPS = {
  orders: ['orders.view', 'orders.create', 'orders.edit', 'orders.cancel', 'orders.assign', 'orders.launch', 'orders.close', 'orders.archives', 'orders.correct'],
  partners: ['partners.view', 'partners.edit', 'partners.stats'],
  drivers: ['drivers.view', 'drivers.edit', 'drivers.suspend', 'drivers.code'],
  cash: ['cash.view', 'cash.deposit', 'cash.gap'],
  payouts: ['payouts.view', 'payouts.record', 'payouts.dispute'],
  stock: ['stock.view', 'stock.receive', 'stock.adjust'],
  reports: ['reports.ops', 'reports.finance', 'reports.export'],
  settings: ['settings.zones', 'settings.reasons', 'settings.team', 'settings.hr', 'settings.journal'],
} as const;

export type PermissionGroup = keyof typeof PERMISSION_GROUPS;
export type Permission = (typeof PERMISSION_GROUPS)[PermissionGroup][number];
export const ALL_PERMISSIONS: readonly Permission[] = Object.values(PERMISSION_GROUPS).flat();

/** L'abonnement et la suppression du compte restent au propriétaire : ils ne sont jamais délégables. */
export type Actor = { isOwner: boolean; permissions: readonly string[] };

export function can(actor: Actor, permission: Permission): boolean {
  return actor.isOwner || actor.permissions.includes(permission);
}

/** Ne garde que des permissions connues, sans doublon, dans l'ordre du catalogue. */
export function normalizePermissions(input: readonly string[]): Permission[] {
  const wanted = new Set(input);
  return ALL_PERMISSIONS.filter((p) => wanted.has(p));
}

const g = (group: PermissionGroup) => PERMISSION_GROUPS[group];
const READ: Permission[] = ['orders.view', 'orders.archives', 'partners.view', 'partners.stats', 'drivers.view', 'cash.view', 'payouts.view', 'stock.view', 'reports.ops'];

/** Rôles modèles livrés, identiques pour toutes les agences ; l'agence ajoute les siens. */
export const BUILTIN_TEMPLATES: Record<string, readonly Permission[]> = {
  // « Corriger le statut » reste un droit dédié, accordé un par un (CDC § 8.3.3).
  dispatcher: [...g('orders').filter((p) => p !== 'orders.archives' && p !== 'orders.correct'), 'partners.view', 'drivers.view', 'reports.ops'],
  closer: ['orders.view', 'orders.create', 'orders.edit', 'orders.cancel', 'orders.launch'],
  cashier: ['orders.view', 'cash.view', 'cash.deposit', ...g('payouts')],
  accountant: [...READ, 'reports.finance', 'reports.export'],
  stock: [...g('stock'), 'orders.view', 'partners.view'],
};

/**
 * Permissions qu'un utilisateur peut accorder : toutes pour le propriétaire, sinon seulement celles qu'il a déjà
 * (pas d'élévation de droits par délégation).
 */
export function grantable(actor: Actor): Permission[] {
  return actor.isOwner ? [...ALL_PERMISSIONS] : normalizePermissions(actor.permissions);
}

/** Vrai si toutes les permissions demandées peuvent être accordées par cet utilisateur. */
export function canGrantAll(actor: Actor, requested: readonly string[]): boolean {
  const allowed = new Set(grantable(actor));
  return requested.every((p) => allowed.has(p as Permission));
}

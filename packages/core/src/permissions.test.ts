import { describe, expect, it } from 'vitest';
import { ALL_PERMISSIONS, BUILTIN_TEMPLATES, can, canGrantAll, normalizePermissions } from './permissions.ts';

describe('permissions', () => {
  it('le propriétaire peut tout ; un employé seulement ce qui est coché', () => {
    expect(can({ isOwner: true, permissions: [] }, 'settings.team')).toBe(true);
    expect(can({ isOwner: false, permissions: ['orders.view'] }, 'orders.view')).toBe(true);
    expect(can({ isOwner: false, permissions: ['orders.view'] }, 'orders.create')).toBe(false);
  });

  it('écarte les permissions inconnues et les doublons', () => {
    expect(normalizePermissions(['cash.view', 'admin.all', 'orders.view', 'cash.view'])).toEqual(['orders.view', 'cash.view']);
  });

  it('les rôles modèles ne contiennent que des permissions connues et jamais la gestion de l\'équipe', () => {
    for (const perms of Object.values(BUILTIN_TEMPLATES)) {
      expect(perms.every((p) => ALL_PERMISSIONS.includes(p))).toBe(true);
      expect(perms).not.toContain('settings.team');
    }
    expect(BUILTIN_TEMPLATES.cashier).not.toContain('cash.gap'); // tout sauf valider un écart
    expect(BUILTIN_TEMPLATES.dispatcher).not.toContain('orders.archives');
    expect(Object.values(BUILTIN_TEMPLATES).flat()).not.toContain('orders.correct');
  });

  it("un gestionnaire ne peut accorder que ce qu'il possède", () => {
    const manager = { isOwner: false, permissions: ['settings.team', 'orders.view'] };
    expect(canGrantAll(manager, ['orders.view'])).toBe(true);
    expect(canGrantAll(manager, ['orders.view', 'cash.gap'])).toBe(false);
    expect(canGrantAll({ isOwner: true, permissions: [] }, ['cash.gap', 'settings.team'])).toBe(true);
  });
});

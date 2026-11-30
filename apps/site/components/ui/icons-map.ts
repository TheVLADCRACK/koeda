import {
  Analytics01Icon, Bus01Icon, Calculator01Icon, Call02Icon, HandshakeIcon, KanbanIcon, Message01Icon, Money03Icon,
  MoneySend01Icon, Motorbike02Icon, Restaurant01Icon, UserGroupIcon, Wallet01Icon, WarehouseIcon,
} from '@hugeicons/core-free-icons';

// Correspondances DESIGN.md § 7.1 (mêmes icônes que l'app).
export const ICONS = {
  chat: Message01Icon, cash: Money03Icon, calc: Calculator01Icon, phone: Call02Icon,
  orders: KanbanIcon, driver: Motorbike02Icon, wallet: Wallet01Icon, send: MoneySend01Icon, stock: WarehouseIcon,
  bus: Bus01Icon, food: Restaurant01Icon, team: UserGroupIcon, chart: Analytics01Icon, handshake: HandshakeIcon,
} as const;
export type IconKey = keyof typeof ICONS;

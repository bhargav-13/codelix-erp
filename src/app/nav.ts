import type { LucideIcon } from 'lucide-react';
import {
  Banknote, Boxes, Building2, Droplets, PackageCheck, Store, CalendarCheck, ClipboardList, Factory, FileText, Flame, Gauge, Globe, Handshake, Home, LayoutDashboard,
  Layers, MapPin, Package, Receipt, ScanFace, Settings, ShoppingCart, Tags, Trash2, Truck, Undo2, Users, Wallet, Warehouse, BellRing, Hammer, Sparkles, Clock, Ban, UserCog,
} from 'lucide-react';

/**
 * How a module reaches the server. Both kinds are saved on the server and shared by every user.
 *  live — its own backend API through src/api/*
 *  demo — the generic document store through src/app/data/demoStore.ts; these come with sample
 *         records that Settings can restore or clear
 * Only used on the Settings → Data screen, never in the sidebar.
 */
export type Source = 'live' | 'demo';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  source: Source;
  /** Shows a small "AI" badge in the sidebar: the screen uses on-device face recognition. */
  ai?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_FULL: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, source: 'live' }],
  },
  {
    label: 'Sales',
    items: [
      { label: 'Parties', path: '/parties', icon: Handshake, source: 'live' },
      { label: 'CRM', path: '/crm', icon: Gauge, source: 'demo' },
      { label: 'Orders', path: '/orders', icon: ShoppingCart, source: 'live' },
      { label: 'Invoices', path: '/invoices', icon: Receipt, source: 'live' },
      { label: 'Export invoices', path: '/export-invoices', icon: Globe, source: 'demo' },
      { label: 'Payments', path: '/payments', icon: BellRing, source: 'live' },
      { label: 'Purchase bills', path: '/bills/purchase', icon: FileText, source: 'demo' },
      { label: 'Sales bills', path: '/bills/sales', icon: FileText, source: 'demo' },
    ],
  },
  {
    label: 'Inventory',
    items: [
      { label: 'Stock', path: '/stock', icon: Boxes, source: 'live' },
      { label: 'Raw materials', path: '/raw-materials', icon: Layers, source: 'live' },
      { label: 'Products', path: '/products', icon: Package, source: 'live' },
      { label: 'Item master', path: '/item-master', icon: Tags, source: 'demo' },
      { label: 'Categories', path: '/categories', icon: ClipboardList, source: 'live' },
      { label: 'Purchase', path: '/purchase', icon: Truck, source: 'live' },
      { label: 'Rejection', path: '/rejection', icon: Undo2, source: 'live' },
    ],
  },
  {
    label: 'Production',
    items: [
      { label: 'Subcontracting (Job work)', path: '/subcontracting', icon: Factory, source: 'demo' },
      { label: 'Subcontractor', path: '/subcontractor', icon: Users, source: 'demo' },
      { label: 'Crome', path: '/crome', icon: Sparkles, source: 'demo' },
      { label: 'Job work rejection', path: '/subcontracting/rejection', icon: Ban, source: 'demo' },
      { label: 'Casting', path: '/casting', icon: Flame, source: 'live' },
      { label: 'Forging', path: '/forging', icon: Hammer, source: 'live' },
      { label: 'Scrap', path: '/scrap', icon: Trash2, source: 'live' },
      { label: 'Gres', path: '/gres', icon: Droplets, source: 'demo' },
      { label: 'In-house plating', path: '/in-house-plating', icon: Home, source: 'demo' },
      { label: 'Outside job work', path: '/outside-job-work', icon: Building2, source: 'demo' },
      { label: 'Outside gres', path: '/outside-gres', icon: Warehouse, source: 'demo' },
      { label: 'Packing invoices', path: '/packing', icon: PackageCheck, source: 'demo' },
    ],
  },
  {
    label: 'Customers',
    items: [
      { label: 'Client management', path: '/client-management', icon: Handshake, source: 'demo' },
      { label: 'Client portal', path: '/client-portal', icon: Store, source: 'demo' },
    ],
  },
  {
    label: 'People',
    items: [
      { label: 'Employees', path: '/hr/employees', icon: Users, source: 'demo' },
      { label: 'Attendance', path: '/hr/attendance', icon: CalendarCheck, source: 'demo', ai: true },
      { label: 'Face kiosk', path: '/hr/kiosk', icon: ScanFace, source: 'demo', ai: true },
      { label: 'Units & locations', path: '/hr/units', icon: MapPin, source: 'demo' },
      { label: 'Leave', path: '/hr/leave', icon: Clock, source: 'demo' },
      { label: 'Payroll', path: '/hr/payroll', icon: Banknote, source: 'demo' },
    ],
  },
  {
    label: 'Accounts',
    items: [
      { label: 'Cashflow', path: '/cashflow', icon: Wallet, source: 'live' },
    ],
  },
  {
    label: 'System',
    items: [
      { label: 'Users', path: '/users', icon: UserCog, source: 'live' },
      { label: 'Settings', path: '/settings', icon: Settings, source: 'demo' },
    ],
  },
];

/**
 * Temporarily off the sidebar (pages and routes still work by direct link).
 * To bring one back, delete its path from this list.
 */
const HIDDEN_PATHS = new Set(['/gres', '/in-house-plating', '/outside-job-work', '/outside-gres', '/packing']);

export const NAV: NavGroup[] = NAV_FULL
  .map(g => ({ ...g, items: g.items.filter(i => !HIDDEN_PATHS.has(i.path)) }))
  .filter(g => g.items.length > 0);

export const ALL_ITEMS = NAV.flatMap(g => g.items.map(i => ({ ...i, group: g.label })));

/** Every routed module, hidden ones included: the help drawer explains a page even when it is off the sidebar. */
export const EVERY_ITEM = NAV_FULL.flatMap(g => g.items.map(i => ({ ...i, group: g.label })));

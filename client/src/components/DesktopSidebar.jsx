import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  ShoppingBag,
  History,
  BarChart3,
  Settings,
  LogOut,
  Library,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/books', label: 'Books & Inventory', icon: BookOpen },
  { to: '/quick-sale', label: 'Quick Sale', icon: ShoppingBag, showCartBadge: true },
  { to: '/sales', label: 'Sales History', icon: History },
  { to: '/reports', label: 'Reports & Export', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function DesktopSidebar() {
  const { user, shop, logout } = useAuth();
  const { totals } = useCart();

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-forest-900 text-cream-50 border-r border-forest-950 z-30 no-print">
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-saffron-400 text-forest-950 flex items-center justify-center shadow-sm">
            <Library className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold tracking-tight text-white leading-tight">
              BookTrack
            </h1>
            <p className="text-[11px] text-forest-200 truncate">
              Every Book. Every Sale.
            </p>
          </div>
        </div>

        <div className="mt-4 px-3 py-2.5 rounded-xl bg-forest-800/80 border border-white/10">
          <p className="text-[10px] uppercase tracking-wider text-forest-200 font-semibold">
            Active Stall / Shop
          </p>
          <p className="text-sm font-bold text-white truncate mt-0.5">{shop?.shopName}</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  isActive
                    ? 'bg-saffron-400 text-forest-950 shadow-sm'
                    : 'text-cream-100/85 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </span>
              {item.showCartBadge && totals.totalItems > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-forest-950 text-saffron-300">
                  {totals.totalItems}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10">
        <div className="px-3 py-2 mb-1">
          <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
          <p className="text-[11px] text-forest-200 truncate">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-cream-100 hover:bg-white/10 transition"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

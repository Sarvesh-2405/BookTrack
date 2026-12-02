import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  ShoppingBag,
  History,
  BarChart3,
} from 'lucide-react';
import { useCart } from '../context/CartContext';

const MOBILE_ITEMS = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/books', label: 'Books', icon: BookOpen },
  { to: '/quick-sale', label: 'Sale', icon: ShoppingBag, isCenter: true },
  { to: '/sales', label: 'History', icon: History },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
];

export default function MobileBottomNav() {
  const { totals } = useCart();

  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-surface-border shadow-nav pb-safe no-print">
      <div className="grid grid-cols-5 items-center h-16 px-1">
        {MOBILE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition ${
                  isActive ? 'text-forest-800 font-bold' : 'text-charcoal-light font-medium'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`relative p-1.5 rounded-xl transition ${
                      item.isCenter
                        ? isActive
                          ? 'bg-forest-800 text-white shadow-sm'
                          : 'bg-forest-50 text-forest-800'
                        : isActive
                        ? 'bg-forest-50 text-forest-800'
                        : ''
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {item.isCenter && totals.totalItems > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-saffron-400 text-forest-950 text-[10px] font-extrabold flex items-center justify-center shadow">
                        {totals.totalItems}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] leading-none">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

import { NavLink } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { NAV_ICONS, useNavigationConfig } from '../context/NavigationContext';

export default function MobileBottomNav() {
  const { totals } = useCart();
  const { mobileNavItems } = useNavigationConfig();

  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-surface-border shadow-nav pb-safe no-print">
      <div className="grid grid-cols-5 items-center h-16 px-1">
        {mobileNavItems.map((item) => {
          const Icon = NAV_ICONS[item.iconKey];
          return (
            <NavLink
              key={item.id}
              to={item.to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-1 py-1 rounded-xl transition ${
                  isActive ? 'text-forest-800 font-bold' : 'text-charcoal-light font-medium'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`relative p-1.5 rounded-xl transition ${
                      isActive ? 'bg-forest-800 text-white shadow-sm' : 'text-charcoal-muted'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.showCartBadge && totals.totalItems > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[1.05rem] h-[1.05rem] px-1 rounded-full bg-saffron-400 text-forest-950 text-[10px] font-extrabold flex items-center justify-center shadow">
                        {totals.totalItems}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] leading-none truncate max-w-full">
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

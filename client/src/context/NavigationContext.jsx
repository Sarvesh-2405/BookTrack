import { createContext, useContext, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  ShoppingBag,
  History,
  BarChart3,
  Settings,
} from 'lucide-react';

export const DEFAULT_NAV_ITEMS = [
  { id: 'dashboard', to: '/dashboard', label: 'Home', iconKey: 'home' },
  { id: 'books', to: '/books', label: 'Books', iconKey: 'books' },
  { id: 'sale', to: '/quick-sale', label: 'Sale', iconKey: 'sale', showCartBadge: true },
  { id: 'history', to: '/sales', label: 'History', iconKey: 'history' },
  { id: 'reports', to: '/reports', label: 'Reports', iconKey: 'reports' },
  { id: 'settings', to: '/settings', label: 'Settings', iconKey: 'settings', desktopOnly: true },
];

export const NAV_ICONS = {
  home: LayoutDashboard,
  books: BookOpen,
  sale: ShoppingBag,
  history: History,
  reports: BarChart3,
  settings: Settings,
};

const STORAGE_KEY = 'booktrack_nav_order_v1';

function loadSavedOrder() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NAV_ITEMS.map((i) => i.id);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_NAV_ITEMS.map((i) => i.id);

    const validIds = new Set(DEFAULT_NAV_ITEMS.map((i) => i.id));
    const filtered = parsed.filter((id) => validIds.has(id));
    for (const item of DEFAULT_NAV_ITEMS) {
      if (!filtered.includes(item.id)) filtered.push(item.id);
    }
    return filtered;
  } catch {
    return DEFAULT_NAV_ITEMS.map((i) => i.id);
  }
}

const NavigationContext = createContext(null);

export function NavigationProvider({ children }) {
  const [orderIds, setOrderIds] = useState(loadSavedOrder);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(orderIds));
    } catch {
      // Ignore storage errors
    }
  }, [orderIds]);

  const itemMap = new Map(DEFAULT_NAV_ITEMS.map((item) => [item.id, item]));
  const navItems = orderIds.map((id) => itemMap.get(id)).filter(Boolean);
  const mobileNavItems = navItems.filter((item) => !item.desktopOnly).slice(0, 5);

  const moveItem = (id, direction) => {
    setOrderIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      return next;
    });
  };

  const reorderItems = (fromIndex, toIndex) => {
    setOrderIds((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const resetOrder = () => {
    setOrderIds(DEFAULT_NAV_ITEMS.map((i) => i.id));
  };

  return (
    <NavigationContext.Provider
      value={{
        navItems,
        mobileNavItems,
        moveItem,
        reorderItems,
        resetOrder,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigationConfig() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('useNavigationConfig must be used within NavigationProvider');
  return ctx;
}

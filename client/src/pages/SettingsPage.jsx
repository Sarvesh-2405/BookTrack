import { useEffect, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { Store, Lock, Tag, LogOut, Plus, Trash2, ArrowUpDown, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';
import { categoriesApi, settingsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { NAV_ICONS, useNavigationConfig } from '../context/NavigationContext';

export default function SettingsPage() {
  const { logout, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const { navItems, moveItem, resetOrder } = useNavigationConfig();
  const [menuGridRef] = useAutoAnimate({ duration: 200 });

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [profile, setProfile] = useState({
    sellerName: '',
    email: '',
    shopName: '',
    contactNumber: '',
    address: '',
    currency: 'INR',
    defaultLowStockThreshold: 5,
  });

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState('');

  useEffect(() => {
    Promise.all([settingsApi.get(), categoriesApi.list()])
      .then(([settingsData, catList]) => {
        setProfile({
          sellerName: settingsData.user.name || '',
          email: settingsData.user.email || '',
          shopName: settingsData.shop.shopName || '',
          contactNumber: settingsData.shop.contactNumber || '',
          address: settingsData.shop.address || '',
          currency: settingsData.shop.currency || 'INR',
          defaultLowStockThreshold: settingsData.shop.defaultLowStockThreshold ?? 5,
        });
        setCategories(catList || []);
      })
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await settingsApi.update({
        sellerName: profile.sellerName,
        shopName: profile.shopName,
        contactNumber: profile.contactNumber,
        address: profile.address,
        currency: profile.currency,
        defaultLowStockThreshold: Number(profile.defaultLowStockThreshold),
      });
      await refreshProfile();
      showToast('Shop settings saved.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }

    setSavingPassword(true);
    try {
      await settingsApi.update({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password updated successfully.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    try {
      const created = await categoriesApi.create(newCategory.trim());
      setCategories((prev) => [...prev, created]);
      setNewCategory('');
      showToast(`Category "${created.name}" added.`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteCategory = async (id, name) => {
    try {
      await categoriesApi.remove(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      showToast(`Category "${name}" removed.`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-surface-border p-8 text-center text-sm text-charcoal-muted">
        Loading settings...
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* Shop & Seller Details */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-surface-border rounded-2xl p-5 sm:p-6 shadow-card space-y-4"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-surface-border">
          <div className="w-9 h-9 rounded-xl bg-forest-50 text-forest-800 flex items-center justify-center">
            <Store className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-charcoal">Shop & Seller Details</h2>
            <p className="text-xs text-charcoal-muted">
              Shown on printable receipts and Excel reports
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">Shop / Stall Name</label>
            <input
              type="text"
              required
              value={profile.shopName}
              onChange={(e) => setProfile((p) => ({ ...p, shopName: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">Seller Name</label>
            <input
              type="text"
              required
              value={profile.sellerName}
              onChange={(e) => setProfile((p) => ({ ...p, sellerName: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">Email</label>
            <input
              type="email"
              disabled
              value={profile.email}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border bg-gray-50 text-sm text-charcoal-muted"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">Contact Number</label>
            <input
              type="text"
              value={profile.contactNumber}
              onChange={(e) => setProfile((p) => ({ ...p, contactNumber: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-charcoal mb-1">Stall Address</label>
            <input
              type="text"
              value={profile.address}
              onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
              placeholder="Optional address printed on customer receipts"
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">Currency</label>
            <select
              value={profile.currency}
              onChange={(e) => setProfile((p) => ({ ...p, currency: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border bg-white text-sm"
            >
              <option value="INR">Indian Rupee (₹ INR)</option>
              <option value="USD">US Dollar ($ USD)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">
              Default Low-Stock Threshold
            </label>
            <input
              type="number"
              min="0"
              max="1000"
              value={profile.defaultLowStockThreshold}
              onChange={(e) =>
                setProfile((p) => ({ ...p, defaultLowStockThreshold: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-900 text-white text-sm font-bold disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Book Categories */}
      <div className="bg-white border border-surface-border rounded-2xl p-5 sm:p-6 shadow-card space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-surface-border">
          <div className="w-9 h-9 rounded-xl bg-saffron-50 text-saffron-600 flex items-center justify-center">
            <Tag className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-charcoal">Book Categories</h2>
            <p className="text-xs text-charcoal-muted">Organize your stall catalog cleanly</p>
          </div>
        </div>

        <form onSubmit={handleAddCategory} className="flex gap-2">
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Add custom category..."
            className="flex-1 px-3.5 py-2 rounded-xl border border-surface-border text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cream-50 border border-cream-200 text-xs font-semibold text-charcoal"
            >
              <span>{cat.name}</span>
              <button
                type="button"
                onClick={() => handleDeleteCategory(cat.id, cat.name)}
                className="text-charcoal-light hover:text-red-600"
                title="Delete category"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Menu Order Customization */}
      <div className="bg-white border border-surface-border rounded-2xl p-5 sm:p-6 shadow-card space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-surface-border">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-forest-50 text-forest-800 flex items-center justify-center">
              <ArrowUpDown className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-charcoal">Menu Feature Order</h2>
              <p className="text-xs text-charcoal-muted">
                Move any icon (Home, Books, Sale, History, Reports) to any position
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              resetOrder();
              showToast('Menu order reset to default.');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-surface-border text-xs font-semibold text-charcoal hover:bg-cream-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        <div ref={menuGridRef} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {navItems.map((item, idx) => {
            const Icon = NAV_ICONS[item.iconKey];
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-cream-50 border border-cream-200"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-forest-800 text-saffron-300 flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-charcoal">{item.label}</p>
                    <p className="text-[10px] text-charcoal-light">
                      Position #{idx + 1}
                      {item.desktopOnly ? ' · Laptop only' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(item.id, 'up')}
                    className="p-1.5 rounded-lg bg-white border border-surface-border text-charcoal hover:bg-gray-50 disabled:opacity-35"
                    aria-label={`Move ${item.label} earlier`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === navItems.length - 1}
                    onClick={() => moveItem(item.id, 'down')}
                    className="p-1.5 rounded-lg bg-white border border-surface-border text-charcoal hover:bg-gray-50 disabled:opacity-35"
                    aria-label={`Move ${item.label} later`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Password & Logout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <form
          onSubmit={handleChangePassword}
          className="bg-white border border-surface-border rounded-2xl p-5 shadow-card space-y-3"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-surface-border">
            <Lock className="w-4 h-4 text-forest-700" />
            <h2 className="text-sm font-bold text-charcoal">Change Password</h2>
          </div>

          <input
            type="password"
            required
            placeholder="Current password"
            value={passwords.currentPassword}
            onChange={(e) =>
              setPasswords((p) => ({ ...p, currentPassword: e.target.value }))
            }
            className="w-full px-3.5 py-2 rounded-xl border border-surface-border text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="New password (min 6 chars)"
            value={passwords.newPassword}
            onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
            className="w-full px-3.5 py-2 rounded-xl border border-surface-border text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Confirm new password"
            value={passwords.confirmPassword}
            onChange={(e) =>
              setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))
            }
            className="w-full px-3.5 py-2 rounded-xl border border-surface-border text-sm"
          />

          <button
            type="submit"
            disabled={savingPassword}
            className="w-full py-2.5 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900 disabled:opacity-60"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <div className="bg-white border border-surface-border rounded-2xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-charcoal">Account Session</h2>
            <p className="text-xs text-charcoal-muted mt-1">
              Sign out from BookTrack on this device. All your inventory and sales remain safely
              stored.
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="mt-4 w-full py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold inline-flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Log Out
          </button>
        </div>
      </div>
    </div>
  );
}

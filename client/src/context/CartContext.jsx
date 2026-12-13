import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from './ToastContext';

const CartContext = createContext(null);

function createCheckoutKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CartProvider({ children }) {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [discount, setDiscountState] = useState(0);
  const [donation, setDonationState] = useState(0);
  const [customerName, setCustomerNameState] = useState('');
  const [customerPhone, setCustomerPhoneState] = useState('');
  const [paymentMethod, setPaymentMethodState] = useState('CASH');
  const [soldByName, setSoldByNameState] = useState(() => {
    try {
      return localStorage.getItem('booktrack_seller_name') || '';
    } catch {
      return '';
    }
  });
  const [notes, setNotesState] = useState('');
  const [checkoutKey, setCheckoutKey] = useState(createCheckoutKey);
  const itemsRef = useRef(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const rotateCheckoutKey = () => setCheckoutKey(createCheckoutKey());

  const setDiscount = (val) => {
    rotateCheckoutKey();
    setDiscountState(val);
  };
  const setDonation = (val) => {
    rotateCheckoutKey();
    setDonationState(val);
  };
  const setCustomerName = (val) => {
    rotateCheckoutKey();
    setCustomerNameState(val);
  };
  const setCustomerPhone = (val) => {
    rotateCheckoutKey();
    setCustomerPhoneState(val);
  };
  const setPaymentMethod = (val) => {
    rotateCheckoutKey();
    setPaymentMethodState(val);
  };
  const setSoldByName = (val) => {
    rotateCheckoutKey();
    setSoldByNameState(val);
    try {
      if (val && val.trim()) {
        localStorage.setItem('booktrack_seller_name', val);
      } else {
        localStorage.removeItem('booktrack_seller_name');
      }
    } catch {
      // Ignore storage restrictions
    }
  };
  const setNotes = (val) => {
    rotateCheckoutKey();
    setNotesState(val);
  };

  const addItem = (book, variant, qty = 1) => {
    if (!variant) return;
    if (variant.stockQuantity <= 0) {
      showToast(`${book.title} (${variant.language}) is out of stock.`, 'error');
      return;
    }

    rotateCheckoutKey();
    setItems((prev) => {
      const existing = prev.find((i) => i.variantId === variant.id);
      if (existing) {
        const nextQty = existing.quantity + qty;
        if (nextQty > variant.stockQuantity) {
          showToast(
            `Only ${variant.stockQuantity} copies available for ${book.title} (${variant.language}).`,
            'error'
          );
          return prev;
        }
        showToast(`Updated ${book.title} (${variant.language}) to ${nextQty} in cart.`);
        return prev.map((i) =>
          i.variantId === variant.id
            ? {
                ...i,
                quantity: nextQty,
                maxStock: variant.stockQuantity,
                unitPrice: Number(variant.sellingPrice),
              }
            : i
        );
      }

      if (qty > variant.stockQuantity) {
        showToast(
          `Only ${variant.stockQuantity} copies available for ${book.title} (${variant.language}).`,
          'error'
        );
        return prev;
      }

      showToast(`Added ${book.title} (${variant.language}) to sale cart.`);
      return [
        ...prev,
        {
          variantId: variant.id,
          bookId: book.id,
          title: book.title,
          author: book.author,
          coverImage: book.coverImage,
          language: variant.language,
          edition: variant.edition,
          unitPrice: Number(variant.sellingPrice),
          maxStock: variant.stockQuantity,
          quantity: qty,
        },
      ];
    });
  };

  const updateQuantity = (variantId, nextQty) => {
    if (nextQty <= 0) {
      removeItem(variantId);
      return;
    }

    rotateCheckoutKey();
    setItems((prev) =>
      prev.map((item) => {
        if (item.variantId !== variantId) return item;
        if (nextQty > item.maxStock) {
          showToast(`Maximum available stock is ${item.maxStock} copies.`, 'error');
          return item;
        }
        return { ...item, quantity: nextQty };
      })
    );
  };

  const removeItem = (variantId) => {
    rotateCheckoutKey();
    setItems((prev) => prev.filter((item) => item.variantId !== variantId));
  };

  const clearCart = () => {
    setItems([]);
    setDiscountState(0);
    setDonationState(0);
    setCustomerNameState('');
    setCustomerPhoneState('');
    setPaymentMethodState('CASH');
    setNotesState('');
    rotateCheckoutKey();
  };

  /**
   * Synchronizes items already in this device's cart with fresh inventory counts & prices
   * fetched from the server (e.g. when another user on the same account sells or restocks books).
   */
  const syncCartWithBooks = useCallback(
    (books) => {
      const currentItems = itemsRef.current;
      if (!Array.isArray(books) || books.length === 0 || currentItems.length === 0) return;

      const freshVariants = new Map();
      for (const b of books) {
        for (const v of b.variants || []) {
          freshVariants.set(v.id, v);
        }
      }

      let changed = false;
      const nextItems = [];
      const notifications = [];

      for (const item of currentItems) {
        const fresh = freshVariants.get(item.variantId);
        if (!fresh) {
          nextItems.push(item);
          continue;
        }

        const latestStock = Number(fresh.stockQuantity);
        const latestPrice = Number(fresh.sellingPrice);

        if (latestStock <= 0) {
          changed = true;
          notifications.push(
            `${item.title} (${item.language}) is now out of stock and was removed from your cart.`
          );
          continue;
        }

        if (item.quantity > latestStock) {
          changed = true;
          notifications.push(
            `Only ${latestStock} copies left for ${item.title} (${item.language}). Cart quantity adjusted.`
          );
          nextItems.push({
            ...item,
            maxStock: latestStock,
            quantity: latestStock,
            unitPrice: latestPrice,
          });
          continue;
        }

        if (item.maxStock !== latestStock || item.unitPrice !== latestPrice) {
          changed = true;
          nextItems.push({
            ...item,
            maxStock: latestStock,
            unitPrice: latestPrice,
          });
        } else {
          nextItems.push(item);
        }
      }

      if (changed) {
        itemsRef.current = nextItems;
        setItems(nextItems);
        setCheckoutKey(createCheckoutKey());
        for (const msg of notifications) {
          showToast(msg, 'error');
        }
      }
    },
    [showToast]
  );

  const totals = useMemo(() => {
    const totalItems = items.reduce((sum, it) => sum + it.quantity, 0);
    const subtotal = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
    const cleanDiscount = Math.min(Math.max(0, Number(discount) || 0), subtotal);
    const cleanDonation = Math.max(0, Number(donation) || 0);
    const finalAmount = Math.max(0, subtotal - cleanDiscount + cleanDonation);
    return {
      totalItems,
      subtotal: Number(subtotal.toFixed(2)),
      discount: Number(cleanDiscount.toFixed(2)),
      donation: Number(cleanDonation.toFixed(2)),
      finalAmount: Number(finalAmount.toFixed(2)),
    };
  }, [items, discount, donation]);

  const getItemQuantity = (variantId) => {
    const found = items.find((i) => i.variantId === variantId);
    return found ? found.quantity : 0;
  };

  return (
    <CartContext.Provider
      value={{
        items,
        discount,
        setDiscount,
        donation,
        setDonation,
        customerName,
        setCustomerName,
        customerPhone,
        setCustomerPhone,
        paymentMethod,
        setPaymentMethod,
        soldByName,
        setSoldByName,
        notes,
        setNotes,
        checkoutKey,
        totals,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        syncCartWithBooks,
        getItemQuantity,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}

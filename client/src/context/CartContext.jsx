import { createContext, useContext, useMemo, useState } from 'react';
import { useToast } from './ToastContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [discount, setDiscount] = useState(0);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [notes, setNotes] = useState('');

  const addItem = (book, variant, qty = 1) => {
    if (!variant) return;
    if (variant.stockQuantity <= 0) {
      showToast(`${book.title} (${variant.language}) is out of stock.`, 'error');
      return;
    }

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
            ? { ...i, quantity: nextQty, maxStock: variant.stockQuantity }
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
    setItems((prev) => prev.filter((item) => item.variantId !== variantId));
  };

  const clearCart = () => {
    setItems([]);
    setDiscount(0);
    setCustomerName('');
    setCustomerPhone('');
    setPaymentMethod('CASH');
    setNotes('');
  };

  const totals = useMemo(() => {
    const totalItems = items.reduce((sum, it) => sum + it.quantity, 0);
    const subtotal = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
    const cleanDiscount = Math.min(Math.max(0, Number(discount) || 0), subtotal);
    const finalAmount = Math.max(0, subtotal - cleanDiscount);
    return {
      totalItems,
      subtotal: Number(subtotal.toFixed(2)),
      discount: Number(cleanDiscount.toFixed(2)),
      finalAmount: Number(finalAmount.toFixed(2)),
    };
  }, [items, discount]);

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
        customerName,
        setCustomerName,
        customerPhone,
        setCustomerPhone,
        paymentMethod,
        setPaymentMethod,
        notes,
        setNotes,
        totals,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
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

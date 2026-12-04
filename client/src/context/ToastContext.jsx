import { createContext, useCallback, useContext } from 'react';
import { toast } from 'sonner';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const showToast = useCallback((message, type = 'success', duration = 3000) => {
    const opts = duration > 0 ? { duration } : {};
    if (type === 'error') {
      toast.error(message, opts);
    } else if (type === 'info') {
      toast.info(message, opts);
    } else {
      toast.success(message, opts);
    }
  }, []);

  return (
    <ToastContext.Provider value={{ toasts: [], showToast, removeToast: toast.dismiss }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

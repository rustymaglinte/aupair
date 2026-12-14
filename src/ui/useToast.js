import { createContext, useContext } from 'react';

export const ToastContext = createContext(null);

/** Returns `toast({ title, description, tone, duration })`. Requires <ToastProvider>. */
export const useToast = () => {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error('useToast must be used inside <ToastProvider>');
  return toast;
};

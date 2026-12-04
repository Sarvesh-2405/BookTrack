import { Toaster } from 'sonner';

export default function ToastContainer() {
  return (
    <Toaster
      position="top-center"
      richColors
      closeButton
      toastOptions={{
        style: {
          borderRadius: '14px',
          fontFamily: '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
          fontSize: '13px',
          fontWeight: 600,
        },
      }}
    />
  );
}

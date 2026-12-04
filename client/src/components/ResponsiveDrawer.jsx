import { useEffect, useState } from 'react';
import { Drawer } from 'vaul';

function useIsMobile(breakpoint = 640) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpoint]);

  return isMobile;
}

/**
 * Renders a native swipe-to-dismiss Vaul bottom sheet on mobile,
 * and a centered modal dialog on tablet/laptop screens.
 */
export default function ResponsiveDrawer({
  open,
  onClose,
  maxWidthClass = 'sm:max-w-lg',
  title = 'Dialog',
  children,
}) {
  const isMobile = useIsMobile();

  if (!open) return null;

  if (isMobile) {
    return (
      <Drawer.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" />
          <Drawer.Content
            aria-label={title}
            className="fixed bottom-0 inset-x-0 z-50 bg-white rounded-t-3xl shadow-2xl border-t border-surface-border max-h-[92vh] flex flex-col outline-none"
          >
            <div className="mx-auto w-12 h-1.5 rounded-full bg-gray-300 mt-2.5 mb-1 shrink-0" />
            <Drawer.Title className="sr-only">{title}</Drawer.Title>
            <div className="flex-1 overflow-y-auto">{children}</div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} bg-white rounded-2xl shadow-2xl border border-surface-border max-h-[90vh] flex flex-col animate-fade-up overflow-hidden`}
      >
        {children}
      </div>
    </div>
  );
}

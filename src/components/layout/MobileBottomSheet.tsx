import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

interface MobileBottomSheetProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  isOpen,
  title,
  onClose,
  children,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 310, damping: 32 }}
          className="lg:hidden fixed inset-x-0 bottom-0 z-50 max-h-[52vh] liquid-glass-elevated border-b-0 rounded-t-3xl flex flex-col"
        >
          <div
            className="flex items-center justify-between px-4 pt-2.5 pb-2 border-b"
            style={{ borderColor: 'var(--line)' }}
          >
            <div className="w-8" />
            <div className="flex flex-col items-center gap-1">
              <div
                className="w-10 h-1 rounded-full"
                style={{ backgroundColor: 'var(--line)' }}
              />
              <span
                className="text-xs font-bold"
                style={{ color: 'var(--ink)' }}
              >
                {title}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg cursor-pointer"
              style={{
                backgroundColor: 'var(--surface-muted)',
                color: 'var(--ink-muted)',
              }}
              aria-label="Close tire telemetry sheet"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

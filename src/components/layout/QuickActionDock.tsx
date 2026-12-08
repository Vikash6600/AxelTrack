import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Database,
  Disc,
  Droplets,
  Plus,
  Route,
  Truck,
  X,
  Zap,
} from 'lucide-react';

interface QuickActionDockProps {
  selectedVehicleReg: string;
  hasSelectedTire: boolean;
  onQuickTrip: () => void;
  onQuickOil: () => void;
  onQuickTireReplace: () => void;
  onAddVehicle: () => void;
  onOpenMasters: () => void;
}

export const QuickActionDock: React.FC<QuickActionDockProps> = ({
  selectedVehicleReg,
  hasSelectedTire,
  onQuickTrip,
  onQuickOil,
  onQuickTireReplace,
  onAddVehicle,
  onOpenMasters,
}) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const actions = [
    {
      id: 'trip',
      label: 'Log Handover Trip',
      desc: `Record round trip & diesel for ${selectedVehicleReg}`,
      icon: <Route className="w-4 h-4" />,
      accent: 'bg-[#059669] text-white',
      onClick: () => {
        setOpen(false);
        onQuickTrip();
      },
    },
    {
      id: 'oil',
      label: 'Log Oil / Grease Service',
      desc: 'Engine, Crown, Gearbox or Wheel Grease',
      icon: <Droplets className="w-4 h-4" />,
      accent: 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]',
      onClick: () => {
        setOpen(false);
        onQuickOil();
      },
    },
    {
      id: 'tire',
      label: hasSelectedTire
        ? 'Replace Selected Tire'
        : 'Replace Due Tire',
      desc: hasSelectedTire
        ? 'Archive old tire & reset counter to 0 km'
        : 'Jump to most-worn tire & log replacement',
      icon: <Disc className="w-4 h-4" />,
      accent: 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]',
      onClick: () => {
        setOpen(false);
        onQuickTireReplace();
      },
    },
    {
      id: 'vehicle',
      label: 'Add New Lorry',
      desc: 'Configure 10W, 12W, 14W or 16W vehicle',
      icon: <Truck className="w-4 h-4" />,
      accent: 'bg-[#F5F8F6] text-[#0A1F16] border border-[#E2ECE7]',
      onClick: () => {
        setOpen(false);
        onAddVehicle();
      },
    },
    {
      id: 'masters',
      label: 'Route & Driver Masters',
      desc: 'Manage routes, km/L targets & drivers',
      icon: <Database className="w-4 h-4" />,
      accent: 'bg-[#F5F8F6] text-[#0A1F16] border border-[#E2ECE7]',
      onClick: () => {
        setOpen(false);
        onOpenMasters();
      },
    },
  ];

  return (
    <>
      {/* Subtle dim backdrop when menu is open */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-[#0A1F16]/15 backdrop-blur-[2px]"
          />
        )}
      </AnimatePresence>

      <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2.5">
        {/* Expanded Liquid Glass Menu */}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="w-[300px] sm:w-[320px] p-2.5 rounded-3xl liquid-glass-elevated space-y-1.5"
            >
              <div className="flex items-center justify-between px-2.5 py-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#059669]">
                  <Zap className="w-3.5 h-3.5" />
                  Quick Actions
                </span>
                <span className="text-[10px] font-mono-tabular font-semibold text-[#4A6659]">
                  {selectedVehicleReg}
                </span>
              </div>

              {actions.map((item, idx) => (
                <motion.button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.03 }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/90 border border-transparent hover:border-[#D7E7DE] transition-all text-left cursor-pointer group"
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.accent}`}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0A1F16] group-hover:text-[#059669] transition-colors">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-[#4A6659] truncate">
                      {item.desc}
                    </div>
                  </div>
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Primary Floating Liquid Glass Trigger Pill */}
        <motion.button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          className={`inline-flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-full font-semibold text-xs sm:text-sm shadow-[0_14px_34px_-6px_rgba(5,150,105,0.42)] transition-colors cursor-pointer ${
            open
              ? 'bg-[#0A1F16] text-white'
              : 'bg-[#059669] hover:bg-[#047857] text-white'
          }`}
          aria-expanded={open}
          aria-label="Open Quick Actions"
        >
          <motion.span
            animate={{ rotate: open ? 45 : 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center"
          >
            {open ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          </motion.span>
          <span>{open ? 'Close' : 'Quick Action'}</span>
        </motion.button>
      </div>
    </>
  );
};

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Cloud,
  Disc,
  Droplets,
  Fuel,
  History,
  LayoutGrid,
  LogIn,
  LogOut,
  MapPin,
  SlidersHorizontal,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../store/useAuth';

export type WebRouteTarget =
  | { kind: 'tab'; tab: 'overview' | 'home' | 'manage' | 'trips_diesel' | 'insights'; manageSub?: 'tyre' | 'oil' }
  | { kind: 'master'; section: 'lorries' | 'routes' | 'drivers' | 'history' }
  | { kind: 'settings' };

interface SideMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  activeKey: string;
  tireAlerts: number;
  oilAlerts: number;
  onNavigate: (target: WebRouteTarget) => void;
}

export const SideMenuDrawer: React.FC<SideMenuDrawerProps> = ({
  open,
  onClose,
  activeKey,
  tireAlerts,
  oilAlerts,
  onNavigate,
}) => {
  const { status, isConfigured, email, membership, signOut, exitOfflineDemo } = useAuth();
  const go = (target: WebRouteTarget) => {
    onClose();
    onNavigate(target);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="relative z-10 w-[290px] max-w-[85vw] h-full liquid-glass-elevated flex flex-col p-4"
            style={{ borderRight: '1px solid var(--line)' }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between pb-3.5 border-b"
              style={{ borderColor: 'var(--line)' }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center text-sm font-extrabold"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--on-accent)',
                  }}
                >
                  AP
                </div>
                <div>
                  <div className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
                    AxlePulse
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    Namakkal Fleet · Owner
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer border"
                style={{
                  backgroundColor: 'var(--surface-muted)',
                  borderColor: 'var(--line)',
                  color: 'var(--ink-muted)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Links */}
            <div className="flex-1 overflow-y-auto py-4 space-y-5 text-xs">
              <Section title="Overview">
                <MenuBtn
                  active={activeKey === 'home'}
                  icon={<LayoutGrid className="w-4 h-4" />}
                  label="Home"
                  onClick={() => go({ kind: 'tab', tab: 'home' })}
                />
                <MenuBtn
                  active={activeKey === 'overview'}
                  icon={<LayoutGrid className="w-4 h-4" />}
                  label="Detailed overview"
                  onClick={() => go({ kind: 'tab', tab: 'overview' })}
                />
                <MenuBtn
                  active={activeKey === 'insights'}
                  icon={<BarChart3 className="w-4 h-4" />}
                  label="Insights"
                  onClick={() => go({ kind: 'tab', tab: 'insights' })}
                />
              </Section>

              <Section title="Quick Navigation">
                <MenuBtn
                  active={activeKey === 'manage-tyre'}
                  accentText
                  icon={<Disc className="w-4 h-4" />}
                  label="Tyre Management"
                  badge={tireAlerts > 0 ? tireAlerts : undefined}
                  badgeTone="danger"
                  onClick={() =>
                    go({ kind: 'tab', tab: 'manage', manageSub: 'tyre' })
                  }
                />
                <MenuBtn
                  active={activeKey === 'manage-oil'}
                  accentText
                  icon={<Droplets className="w-4 h-4" />}
                  label="Oil & Grease"
                  badge={oilAlerts > 0 ? oilAlerts : undefined}
                  badgeTone="warning"
                  onClick={() =>
                    go({ kind: 'tab', tab: 'manage', manageSub: 'oil' })
                  }
                />
                <MenuBtn
                  active={activeKey === 'trips_diesel'}
                  icon={<Fuel className="w-4 h-4" />}
                  label="Trips & Diesel"
                  onClick={() => go({ kind: 'tab', tab: 'trips_diesel' })}
                />
              </Section>

              <Section title="Masters">
                <MenuBtn
                  active={activeKey === 'master-lorries'}
                  icon={<Truck className="w-4 h-4" />}
                  label="Lorries (10W–16W)"
                  onClick={() => go({ kind: 'master', section: 'lorries' })}
                />
                <MenuBtn
                  active={activeKey === 'master-routes'}
                  icon={<MapPin className="w-4 h-4" />}
                  label="Routes & km/L Goals"
                  onClick={() => go({ kind: 'master', section: 'routes' })}
                />
                <MenuBtn
                  active={activeKey === 'master-drivers'}
                  icon={<Users className="w-4 h-4" />}
                  label="Drivers"
                  onClick={() => go({ kind: 'master', section: 'drivers' })}
                />
                <MenuBtn
                  active={activeKey === 'master-history'}
                  icon={<History className="w-4 h-4" />}
                  label="Tyre History Archive"
                  onClick={() => go({ kind: 'master', section: 'history' })}
                />
              </Section>

              <Section title="App">
                <MenuBtn
                  active={activeKey === 'settings'}
                  icon={<SlidersHorizontal className="w-4 h-4" />}
                  label="Master Settings"
                  onClick={() => go({ kind: 'settings' })}
                />
              </Section>
            </div>

            <div
              className="pt-3 border-t space-y-2"
              style={{ borderColor: 'var(--line)' }}
            >
              {status === 'signedIn' && membership ? (
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <div
                      className="flex items-center gap-1.5 text-[11px] font-bold truncate"
                      style={{ color: 'var(--ink)' }}
                    >
                      <Cloud className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                      <span className="truncate">{membership.orgName}</span>
                    </div>
                    <div className="text-[10px] truncate" style={{ color: 'var(--ink-faint)' }}>
                      {email ?? membership.role}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      void signOut();
                    }}
                    className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer flex items-center gap-1 shrink-0"
                    style={{
                      backgroundColor: 'var(--surface-muted)',
                      borderColor: 'var(--line)',
                      color: 'var(--ink)',
                    }}
                  >
                    <LogOut className="w-3 h-3" />
                    Sign Out
                  </button>
                </div>
              ) : isConfigured ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    exitOfflineDemo();
                  }}
                  className="w-full py-2 px-3 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-strong)',
                  }}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In to Supabase Cloud
                </button>
              ) : (
                <div
                  className="text-[11px] text-center font-medium"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  Owner Mode · Cyan Telemetry
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <div className="space-y-1">
    <div
      className="px-2.5 text-[10px] font-bold uppercase tracking-wider"
      style={{ color: 'var(--ink-faint)' }}
    >
      {title}
    </div>
    {children}
  </div>
);

const MenuBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  accentText?: boolean;
  badge?: number;
  badgeTone?: 'danger' | 'warning';
  onClick: () => void;
}> = ({
  icon,
  label,
  active,
  accentText,
  badge,
  badgeTone = 'danger',
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left cursor-pointer transition-colors"
    style={{
      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
      color: active || accentText ? 'var(--accent-strong)' : 'var(--ink)',
    }}
  >
    <span style={{ color: active || accentText ? 'var(--accent)' : 'var(--ink-muted)' }}>
      {icon}
    </span>
    <span className="flex-1 font-semibold">{label}</span>
    {badge !== undefined && (
      <span
        className="px-1.5 py-0.5 rounded-full text-[10px] font-bold"
        style={{
          backgroundColor:
            badgeTone === 'danger' ? 'var(--absent-soft)' : 'var(--half-soft)',
          color: badgeTone === 'danger' ? 'var(--absent)' : 'var(--half)',
        }}
      >
        {badge}
      </span>
    )}
  </button>
);

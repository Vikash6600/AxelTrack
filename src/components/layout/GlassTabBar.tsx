import React from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Database,
  Disc,
  Fuel,
  LayoutGrid,
} from 'lucide-react';

export type AppScreenTab =
  | 'home'
  | 'chassis'
  | 'insights'
  | 'trips_diesel'
  | 'masters';

interface GlassTabBarProps {
  activeTab: AppScreenTab;
  onChangeTab: (tab: AppScreenTab) => void;
  alertCount?: number;
}

export const GlassTabBar: React.FC<GlassTabBarProps> = ({
  activeTab,
  onChangeTab,
  alertCount = 0,
}) => {
  const tabs: Array<{
    id: AppScreenTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'home',
      label: 'Home',
      icon: <LayoutGrid className="w-[18px] h-[18px]" />,
    },
    {
      id: 'chassis',
      label: 'Chassis',
      icon: <Disc className="w-[18px] h-[18px]" />,
      badge: alertCount > 0 ? alertCount : undefined,
    },
    {
      id: 'insights',
      label: 'Insights',
      icon: <BarChart3 className="w-[18px] h-[18px]" />,
    },
    {
      id: 'trips_diesel',
      label: 'Trips',
      icon: <Fuel className="w-[18px] h-[18px]" />,
    },
    {
      id: 'masters',
      label: 'Masters',
      icon: <Database className="w-[18px] h-[18px]" />,
    },
  ];

  return (
    <nav
      aria-label="Primary App Navigation"
      className="fixed bottom-3.5 left-1/2 -translate-x-1/2 z-40 w-[min(calc(100%-20px),540px)]"
    >
      <div className="glass-tab-capsule rounded-full p-1.5 grid grid-cols-5 gap-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex flex-col items-center justify-center py-1.5 px-1 rounded-[22px] transition-transform active:scale-95 cursor-pointer select-none"
            >
              {/* Sliding Liquid Glass Lens */}
              {isActive && (
                <motion.div
                  layoutId="borewiseGlassLens"
                  className="absolute inset-0 rounded-[22px]"
                  style={{
                    background: 'var(--glass-fill)',
                    border: '1px solid var(--glass-edge)',
                    boxShadow: 'inset 0 1px 0 var(--glass-shine)',
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 340,
                    damping: 30,
                  }}
                />
              )}

              <div className="relative z-10 flex items-center justify-center">
                <span
                  style={{
                    color: isActive ? 'var(--accent-strong)' : 'var(--ink-muted)',
                  }}
                >
                  {tab.icon}
                </span>
                {tab.badge !== undefined && (
                  <span
                    className="absolute -top-1 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-mono-tabular font-bold flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--half)',
                      color: '#0B0F0E',
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </div>

              <span
                className="relative z-10 text-[10px] font-semibold mt-0.5 tracking-tight whitespace-nowrap"
                style={{
                  color: isActive ? 'var(--accent-strong)' : 'var(--ink-muted)',
                }}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

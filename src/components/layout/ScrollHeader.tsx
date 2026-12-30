import { sync } from '../../api/fleetApi';
import React from 'react';
import { useAppTheme } from '../../store/useTheme';
import { Menu, SunMoon } from 'lucide-react';

interface ScrollHeaderProps {
  caption: string;
  label: string;
  onOpenMenu: () => void;
}

/**
 * Borewise-style top row rendered inside the scrolling canvas
 * so it scrolls cleanly off screen alongside content.
 */
export const ScrollHeader: React.FC<ScrollHeaderProps> = ({
  caption,
  label,
  onOpenMenu,
}) => {
  const { toggleScheme } = useAppTheme();
  const status = React.useSyncExternalStore(sync.subscribe, sync.status, sync.status);
  return (
    <div className="flex items-center gap-3 pb-1">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open side menu"
        className="w-10 h-10 rounded-full liquid-glass flex items-center justify-center cursor-pointer transition-transform active:scale-95"
        style={{ color: 'var(--ink)' }}
      >
        <Menu className="w-5 h-5" />
      </button>

      <div className="flex-1 min-w-0">
        <div className="text-lg tracking-tight font-bold">Axle<span className="font-medium">Pulse</span></div>
        <div className="text-xs text-[var(--ink-muted)] truncate">{caption}{label && ' · ' + label}</div>
      </div>
      {status && <button type="button" onClick={sync.retry} className="text-xs px-2 py-2" style={{color: 'var(--accent)'}}>{status}</button>}
      <button aria-label="Switch theme" onClick={toggleScheme} className="liquid-glass rounded-full p-3 cursor-pointer">
        <SunMoon size={19} />
      </button>
    </div>
  );
};

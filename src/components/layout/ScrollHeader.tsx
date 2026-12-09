import React from 'react';
import { Menu } from 'lucide-react';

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
  return (
    <div className="flex items-center justify-between pb-1">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open side menu"
        className="w-10 h-10 rounded-[14px] liquid-glass flex items-center justify-center cursor-pointer transition-transform active:scale-95"
        style={{ color: 'var(--ink)' }}
      >
        <Menu className="w-5 h-5" />
      </button>

      <div className="text-right">
        <div
          className="text-[11px] font-medium"
          style={{ color: 'var(--ink-muted)' }}
        >
          {caption}
        </div>
        <div
          className="text-xs font-bold"
          style={{ color: 'var(--ink)' }}
        >
          {label}
        </div>
      </div>
    </div>
  );
};

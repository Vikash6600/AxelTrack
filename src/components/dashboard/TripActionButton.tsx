import type { ButtonHTMLAttributes } from 'react';
import { Plus } from 'lucide-react';

type TripActionButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary';
};

export function TripActionButton({
  children,
  className = '',
  type = 'button',
  variant = 'primary',
  ...props
}: TripActionButtonProps) {
  const primary = variant === 'primary';

  return (
    <button
      {...props}
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-opacity enabled:hover:opacity-85 disabled:opacity-50 cursor-pointer ${className}`}
      style={{
        backgroundColor: primary ? 'var(--accent)' : 'var(--surface-muted)',
        borderColor: primary ? 'transparent' : 'var(--line)',
        color: primary ? 'var(--on-accent)' : 'var(--ink)',
      }}
    >
      {children}
    </button>
  );
}

export function LogTripButton({ onClick }: { onClick: () => void }) {
  return (
    <TripActionButton onClick={onClick}>
      <Plus aria-hidden="true" className="h-4 w-4 shrink-0" />
      Log trip
    </TripActionButton>
  );
}

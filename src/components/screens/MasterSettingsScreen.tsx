import { isApiConfigured } from '../../api/fleetApi';
import React from 'react';
import { ChevronRight, RotateCcw } from 'lucide-react';
import {
  HOME_SECTION_META,
  useHomeSections,
} from '../../store/homeSectionsStore';
import { useAppTheme, type ThemePreference } from '../../store/useTheme';

interface MasterSettingsScreenProps {
  onBackHome: () => void;
  onResetDemo: () => void;
}

export const MasterSettingsScreen: React.FC<MasterSettingsScreenProps> = ({
  onBackHome,
  onResetDemo,
}) => {
  const { preference, setPreference } = useAppTheme();
  const { sections, toggle, reset } = useHomeSections();

  const themeOptions: Array<{
    id: ThemePreference;
    label: string;
    hint: string;
  }> = [
    { id: 'light', label: 'Glacier Light', hint: 'Bright cyan glass' },
    { id: 'dark', label: 'Obsidian Dark', hint: 'Smoked cyan glass' },
    { id: 'system', label: 'System', hint: 'Follows device' },
  ];

  return (
    <div className="max-w-[780px] mx-auto space-y-5">
      <div>
        <h1
          className="text-2xl sm:text-3xl font-extrabold tracking-tight"
          style={{ color: 'var(--ink)' }}
        >
          Master Settings
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
          Customize your Home dashboard layout, Glacier/Obsidian theme &amp; fleet data
        </p>
      </div>

      {/* Customize Home Screen */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-base font-bold" style={{ color: 'var(--ink)' }}>
            Customize Home Screen
          </h2>
          <button
            type="button"
            onClick={reset}
            className="text-xs font-semibold cursor-pointer"
            style={{ color: 'var(--accent-strong)' }}
          >
            Reset defaults
          </button>
        </div>

        <div className="rounded-3xl liquid-glass divide-y" style={{ borderColor: 'var(--line)' }}>
          {HOME_SECTION_META.map((item) => {
            const on = sections[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggle(item.id)}
                className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left cursor-pointer hover:opacity-90"
              >
                <div>
                  <div
                    className="text-sm font-semibold"
                    style={{ color: 'var(--ink)' }}
                  >
                    {item.title}
                  </div>
                  <div
                    className="text-xs mt-0.5"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {item.description}
                  </div>
                </div>
                <span
                  className="w-11 h-6 rounded-full p-0.5 flex items-center transition-all shrink-0"
                  style={{
                    backgroundColor: on
                      ? 'var(--accent)'
                      : 'var(--surface-muted)',
                    justifyContent: on ? 'flex-end' : 'flex-start',
                    border: '1px solid var(--line)',
                  }}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow" />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Theme Selector */}
      <div className="space-y-2.5">
        <h2 className="text-base font-bold px-1" style={{ color: 'var(--ink)' }}>
          Appearance
        </h2>
        <div className="rounded-3xl p-4 sm:p-5 liquid-glass space-y-3">
          <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            Switch between Glacier Cyan (Light) and Obsidian Cyan (Dark)
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {themeOptions.map((opt) => {
              const active = preference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreference(opt.id)}
                  className="py-2.5 px-3 rounded-2xl border text-center cursor-pointer transition-all"
                  style={{
                    backgroundColor: active
                      ? 'var(--accent)'
                      : 'var(--surface-muted)',
                    borderColor: active ? 'var(--accent)' : 'var(--line)',
                    color: active ? 'var(--on-accent)' : 'var(--ink)',
                  }}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[10px] opacity-80 mt-0.5">{opt.hint}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Fleet Data */}
      {!isApiConfigured() && (      <div className="space-y-2.5">
        <h2 className="text-base font-bold px-1" style={{ color: 'var(--ink)' }}>
          Fleet Data
        </h2>
        <button
          type="button"
          onClick={() => {
            onResetDemo();
            onBackHome();
          }}
          className="w-full rounded-3xl p-4 liquid-glass flex items-center justify-between text-left cursor-pointer hover:opacity-90"
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-strong)',
              }}
            >
              <RotateCcw className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
                Restore Sample Namakkal Fleet
              </div>
              <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Resets vehicles, trips, tyres &amp; oil intervals to initial demo data
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4" style={{ color: 'var(--ink-faint)' }} />
        </button>
      </div>)}

      <button
        type="button"
        onClick={onBackHome}
        className="w-full py-3 rounded-2xl text-sm font-bold cursor-pointer"
        style={{
          backgroundColor: 'var(--accent)',
          color: 'var(--on-accent)',
        }}
      >
        Back to Home
      </button>
    </div>
  );
};

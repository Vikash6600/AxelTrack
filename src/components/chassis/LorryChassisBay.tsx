import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Crosshair,
  Eye,
  Maximize2,
  Pause,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import type { TirePosition, Vehicle } from '../../types/fleet';
import { buildChassisGeometry } from '../../utils/axleLayouts';
import { LorryVectorSvg } from './LorryVectorSvg';

interface LorryChassisBayProps {
  vehicle: Vehicle;
  tires: TirePosition[];
  selectedTireIds: Set<string>;
  pairMode: boolean;
  onTogglePairMode: (nextPairMode: boolean) => void;
  justReplacedIds: Set<string>;
  onSelectTire: (tire: TirePosition) => void;
  onClearSelection: () => void;
  compactMobile?: boolean;
}

export const LorryChassisBay: React.FC<LorryChassisBayProps> = React.memo(({
  vehicle,
  tires,
  selectedTireIds,
  pairMode,
  onTogglePairMode,
  justReplacedIds,
  onSelectTire,
  onClearSelection,
  compactMobile = false,
}) => {
  const [cameraFocus, setCameraFocus] = useState(true);
  const [autoScan, setAutoScan] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 520, height: 640 });

  const geom = useMemo(
    () => buildChassisGeometry(vehicle.wheel_config),
    [vehicle.wheel_config]
  );

  // Measure viewport to compute crisp camera pan/zoom offsets
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Build ordered tour targets for Auto-Scan inspection tour
  const scanTargets = useMemo(() => {
    const targets: TirePosition[] = [];
    for (const axle of geom.axles) {
      for (const side of ['L', 'R'] as const) {
        const match = tires.find(
          (t) =>
            t.axle_id === axle.axle_id &&
            t.side === side &&
            (t.sub_position === 'outer' || t.sub_position === 'single')
        );
        if (match) targets.push(match);
      }
    }
    return targets;
  }, [geom.axles, tires]);

  // Auto-Scan tour stepper
  useEffect(() => {
    if (!autoScan || scanTargets.length === 0) return;

    let currentIdx = scanTargets.findIndex((t) => selectedTireIds.has(t.id));
    if (currentIdx === -1) {
      onSelectTire(scanTargets[0]);
      currentIdx = 0;
    }

    const timer = window.setInterval(() => {
      currentIdx = (currentIdx + 1) % scanTargets.length;
      onSelectTire(scanTargets[currentIdx]);
    }, 2700);

    return () => window.clearInterval(timer);
  }, [autoScan, scanTargets, selectedTireIds, onSelectTire]);

  // Compute camera pan & zoom transform when an axle/tire is selected
  const cameraTransform = useMemo(() => {
    if (!cameraFocus || selectedTireIds.size === 0) {
      return { scale: 1, x: 0, y: 0 };
    }

    const firstSelected = tires.find((t) => selectedTireIds.has(t.id));
    if (!firstSelected) return { scale: 1, x: 0, y: 0 };

    const axle = geom.axles.find((a) => a.axle_id === firstSelected.axle_id);
    if (!axle) return { scale: 1, x: 0, y: 0 };

    // Normalized position in SVG (0..1) relative to center (0.5, 0.5)
    const normX =
      firstSelected.side === 'L' ? -0.14 : 0.14;
    const normY = axle.y / geom.viewBoxHeight - 0.5;

    const zoomScale = compactMobile ? 1.32 : 1.48;
    const panX = -normX * containerSize.width * 0.55;
    // Keep axle well inside the upper half on mobile so the bottom sheet never covers it
    const mobileOffset = compactMobile ? -containerSize.height * 0.16 : 0;
    const panY =
      -normY * containerSize.height * (compactMobile ? 1.08 : 0.72) +
      mobileOffset;

    return {
      scale: zoomScale,
      x: Math.max(-140, Math.min(140, panX)),
      y: Math.max(compactMobile ? -260 : -190, Math.min(200, panY)),
    };
  }, [
    cameraFocus,
    selectedTireIds,
    tires,
    geom.axles,
    geom.viewBoxHeight,
    containerSize.width,
    containerSize.height,
    compactMobile,
  ]);

  const handleTireClick = useCallback(
    (tire: TirePosition) => {
      if (autoScan) setAutoScan(false);
      onSelectTire(tire);
    },
    [autoScan, onSelectTire]
  );

  const handleFullView = useCallback(() => {
    setAutoScan(false);
    onClearSelection();
  }, [onClearSelection]);

  return (
    <div className="relative flex flex-col h-full rounded-3xl border overflow-hidden" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line)' }}>
      {/* Service-Bay Top Control Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b z-10"
        style={{
          borderColor: 'var(--line)',
          backgroundColor: 'var(--surface)',
        }}
      >
        {/* Pair Mode / Single Tire Segmented Toggle */}
        <div
          className="inline-flex items-center p-0.5 rounded-xl border"
          style={{
            backgroundColor: 'var(--surface-muted)',
            borderColor: 'var(--line)',
          }}
          role="group"
          aria-label="Tire selection mode"
        >
          <button
            type="button"
            onClick={() => onTogglePairMode(true)}
            className="px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer"
            style={
              pairMode
                ? { backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }
                : { color: 'var(--ink-muted)' }
            }
          >
            Pair Mode
          </button>
          <button
            type="button"
            onClick={() => onTogglePairMode(false)}
            className="px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer"
            style={
              !pairMode
                ? { backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }
                : { color: 'var(--ink-muted)' }
            }
          >
            Single Tire
          </button>
        </div>

        {/* Camera & Auto-Scan Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCameraFocus((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-xl border transition-all cursor-pointer"
            style={
              cameraFocus
                ? {
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-strong)',
                    borderColor: 'var(--accent)',
                  }
                : {
                    backgroundColor: 'var(--surface-muted)',
                    color: 'var(--ink-muted)',
                    borderColor: 'var(--line)',
                  }
            }
            title="Toggle automatic axle camera zoom when tapping a tire"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Focus</span>{' '}
            <span>{cameraFocus ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={handleFullView}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-xl border transition-all cursor-pointer"
            style={{
              backgroundColor: 'var(--surface-muted)',
              color: 'var(--ink-muted)',
              borderColor: 'var(--line)',
            }}
            title="Reset to full lorry chassis view"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Full View</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!autoScan) setCameraFocus(true);
              setAutoScan((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-xl border transition-all cursor-pointer"
            style={
              autoScan
                ? {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--on-accent)',
                    borderColor: 'var(--accent)',
                  }
                : {
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-strong)',
                    borderColor: 'var(--line)',
                  }
            }
          >
            {autoScan ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Stop Scan</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Auto Scan</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Blueprint Service Bay Viewport */}
      <div
        ref={containerRef}
        onClick={onClearSelection}
        className="relative flex-1 min-h-[340px] lg:min-h-[460px] service-bay-grid overflow-hidden flex items-center justify-center p-3 sm:p-4"
      >
        {/* Subtle Bay Corner Coordinates & Status Pill */}
        <div className="pointer-events-none absolute top-3 left-3.5 flex items-center gap-2 z-10">
          <span
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-mono-tabular font-semibold"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line)',
              color: 'var(--ink-muted)',
            }}
          >
            <Eye className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            {cameraFocus && selectedTireIds.size > 0
              ? `AXLE FOCUS · ${cameraTransform.scale.toFixed(2)}×`
              : 'BAY FULL VIEW · 1.00×'}
          </span>
          {autoScan && (
            <span
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold animate-pulse"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
              }}
            >
              AUTO SCANNING
            </span>
          )}
        </div>

        {/* Mode Hint Pill */}
        <div
          className="pointer-events-none absolute top-3 right-3.5 hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-medium z-10"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
            color: 'var(--ink-muted)',
          }}
        >
          <SlidersHorizontal className="w-3 h-3" style={{ color: 'var(--accent)' }} />
          {pairMode
            ? 'Rear duals grouped in pairs'
            : 'Single-wheel inspection active'}
        </div>

        {/* Camera Pan/Zoom Container (GPU-composited transform only) */}
        <motion.div
          className="w-full h-full max-w-[430px] flex items-center justify-center will-change-transform"
          animate={{
            scale: cameraTransform.scale,
            x: cameraTransform.x,
            y: cameraTransform.y,
          }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="w-full h-full max-h-[640px] flex items-center justify-center">
            <LorryVectorSvg
              vehicle={vehicle}
              tires={tires}
              selectedTireIds={selectedTireIds}
              pairMode={pairMode}
              justReplacedIds={justReplacedIds}
              onSelectTire={handleTireClick}
            />
          </div>
        </motion.div>

        {/* Bottom Wear Health Legend */}
        <div className="pointer-events-none absolute bottom-3 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2 z-10">
          <div
            className="inline-flex items-center gap-2.5 sm:gap-3 px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line)',
              color: 'var(--ink-muted)',
            }}
          >
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-[#4CB07D]" />
              Good &lt;70%
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-[#E0A445]" />
              <span className="sm:hidden">Soon 70–90%</span>
              <span className="hidden sm:inline">Due Soon 70–90%</span>
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-[#E2766B]" />
              <span className="sm:hidden">Due &gt;90%</span>
              <span className="hidden sm:inline">Change Now &gt;90%</span>
            </span>
          </div>

          <span
            className="hidden sm:inline-block px-2 py-1 rounded-lg border text-[10px] font-mono-tabular"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line)',
              color: 'var(--ink-muted)',
            }}
          >
            Tap any wheel to inspect
          </span>
        </div>
      </div>
    </div>
  );
});

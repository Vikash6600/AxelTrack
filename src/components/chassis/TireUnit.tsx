import React from 'react';
import { motion } from 'framer-motion';
import type { HealthStatus, TirePosition } from '../../types/fleet';
import { formatKm } from '../../utils/format';
import { computeTireTelemetry } from '../../utils/telemetry';

interface TireUnitProps {
  tire: TirePosition;
  x: number;
  y: number;
  width: number;
  height: number;
  currentOdometer: number;
  isSelected: boolean;
  hasSelection: boolean;
  isPairHighlightLeader: boolean;
  justReplaced: boolean;
  labelBadge?: string;
  onSelect: (tire: TirePosition) => void;
}

const HEALTH_COLORS: Record<
  HealthStatus,
  { stroke: string; glow: string; pillBg: string; dot: string }
> = {
  healthy: {
    stroke: '#10B981',
    glow: 'rgba(16, 185, 129, 0.45)',
    pillBg: '#059669',
    dot: '#34D399',
  },
  warning: {
    stroke: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.45)',
    pillBg: '#D97706',
    dot: '#FBBF24',
  },
  critical: {
    stroke: '#EF4444',
    glow: 'rgba(239, 68, 68, 0.5)',
    pillBg: '#DC2626',
    dot: '#F87171',
  },
};

const TireUnitComponent: React.FC<TireUnitProps> = ({
  tire,
  x,
  y,
  width,
  height,
  currentOdometer,
  isSelected,
  hasSelection,
  isPairHighlightLeader,
  justReplaced,
  labelBadge,
  onSelect,
}) => {
  const telemetry = computeTireTelemetry(tire, currentOdometer);
  const colors = HEALTH_COLORS[telemetry.health];
  const dimmed = hasSelection && !isSelected;
  const isLeft = tire.side === 'L';

  const halfW = width / 2;
  const halfH = height / 2;

  // For outer dual rear tires (far left/right), place pill neatly above tire;
  // for single steer/lift tires, always route outward past cabin mirrors so cab never overlaps the pill.
  const pillWidth = 98;
  const isOuterDual = tire.sub_position === 'outer';
  const rawLeaderStartX = isLeft ? x - halfW - 3 : x + halfW + 3;
  const clampedOutwardPillX = isLeft
    ? Math.max(8, x - halfW - 22 - pillWidth)
    : Math.min(412 - pillWidth, x + halfW + 22);
  const clampedOutwardEndX = isLeft
    ? clampedOutwardPillX + pillWidth
    : clampedOutwardPillX;

  const leaderStartX = isOuterDual ? x : rawLeaderStartX;
  const leaderStartY = isOuterDual ? y - halfH - 3 : y;
  const leaderPath = isOuterDual
    ? `M ${x} ${y - halfH - 3} L ${x} ${y - halfH - 15} L ${
        isLeft ? x + 16 : x - 16
      } ${y - halfH - 15}`
    : `M ${rawLeaderStartX} ${y} L ${
        isLeft ? x - halfW - 14 : x + halfW + 14
      } ${y - 12} L ${clampedOutwardEndX} ${y - 12}`;
  const pillX = isOuterDual
    ? Math.max(8, Math.min(412 - pillWidth, isLeft ? x - 12 : x - pillWidth + 12))
    : clampedOutwardPillX;
  const pillY = isOuterDual ? y - halfH - 45 : y - 26;

  return (
    <motion.g
      className="cursor-pointer select-none"
      onClick={(e) => {
        e.stopPropagation();
        onSelect(tire);
      }}
      initial={false}
      animate={{
        opacity: dimmed ? 0.28 : 1,
        scale: isSelected ? 1.06 : 1,
      }}
      whileHover={{ scale: isSelected ? 1.07 : 1.04 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      style={{ transformOrigin: `${x}px ${y}px` }}
      role="button"
      tabIndex={0}
      aria-label={`${tire.axle_id} ${tire.side} ${tire.sub_position} ${tire.tire_type}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(tire);
        }
      }}
    >
      {/* Soft radial green spotlight beneath selected wheel */}
      {isSelected && (
        <motion.ellipse
          cx={x}
          cy={y}
          rx={width * 1.15}
          ry={height * 0.85}
          fill="url(#selectedTireSpotlight)"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 0.95, scale: 1 }}
          transition={{ duration: 0.3 }}
        />
      )}

      {/* Expanding green radar pulse ring when selected */}
      {isSelected && (
        <motion.rect
          x={x - halfW - 5}
          y={y - halfH - 5}
          width={width + 10}
          height={height + 10}
          rx={8}
          fill="none"
          stroke="#10B981"
          strokeWidth={1.6}
          initial={{ opacity: 0.85, scale: 0.96 }}
          animate={{ opacity: [0.85, 0], scale: [0.98, 1.32] }}
          transition={{ duration: 1.7, repeat: Infinity, ease: 'easeOut' }}
          style={{ transformOrigin: `${x}px ${y}px` }}
        />
      )}

      {/* Confirmation green burst ring right after tire replacement */}
      {justReplaced && (
        <motion.rect
          x={x - halfW - 6}
          y={y - halfH - 6}
          width={width + 12}
          height={height + 12}
          rx={9}
          fill="rgba(16, 185, 129, 0.22)"
          stroke="#059669"
          strokeWidth={2.5}
          initial={{ opacity: 1, scale: 0.9 }}
          animate={{ opacity: 0, scale: 1.45 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          style={{ transformOrigin: `${x}px ${y}px` }}
        />
      )}

      {/* Tire drop shadow */}
      <rect
        x={x - halfW + 1.5}
        y={y - halfH + 2.5}
        width={width}
        height={height}
        rx={5}
        fill="rgba(10, 31, 22, 0.24)"
      />

      {/* Sculpted 3D tire body */}
      <rect
        x={x - halfW}
        y={y - halfH}
        width={width}
        height={height}
        rx={5}
        fill="url(#tireRubberGrad)"
        stroke={isSelected ? '#10B981' : colors.stroke}
        strokeWidth={isSelected ? 2.2 : 1.7}
      />

      {/* Sidewall contour highlight */}
      <rect
        x={x - halfW + 2.5}
        y={y - halfH + 2.5}
        width={width - 5}
        height={height - 5}
        rx={3}
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth={0.8}
      />

      {/* Tread grooves — clipped inside tire casing with subtle rolling motion when selected */}
      <defs>
        <clipPath id={`clip-${tire.id}`}>
          <rect
            x={x - halfW + 2}
            y={y - halfH + 2}
            width={width - 4}
            height={height - 4}
            rx={3}
          />
        </clipPath>
      </defs>

      <g clipPath={`url(#clip-${tire.id})`}>
        <motion.g
          animate={isSelected ? { y: [0, 8] } : { y: 0 }}
          transition={
            isSelected
              ? { duration: 1.1, repeat: Infinity, ease: 'linear' }
              : { duration: 0.2 }
          }
        >
          {[-24, -16, -8, 0, 8, 16, 24].map((offset) => (
            <g key={offset}>
              <line
                x1={x - halfW + 3}
                y1={y + offset}
                x2={x - 1.5}
                y2={y + offset + 2.5}
                stroke="rgba(255,255,255,0.19)"
                strokeWidth={1.3}
                strokeLinecap="round"
              />
              <line
                x1={x + 1.5}
                y1={y + offset + 2.5}
                x2={x + halfW - 3}
                y2={y + offset}
                stroke="rgba(255,255,255,0.19)"
                strokeWidth={1.3}
                strokeLinecap="round"
              />
            </g>
          ))}
        </motion.g>

        {/* Vertical green laser scan sweep on selected tire */}
        {isSelected && (
          <motion.g
            initial={{ y: -halfH }}
            animate={{ y: [-halfH, halfH, -halfH] }}
            transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect
              x={x - halfW}
              y={y - 4}
              width={width}
              height={8}
              fill="url(#laserSweepGrad)"
            />
            <line
              x1={x - halfW}
              y1={y}
              x2={x + halfW}
              y2={y}
              stroke="#34D399"
              strokeWidth={1.6}
            />
          </motion.g>
        )}
      </g>

      {/* Center wear status indicator bar */}
      <rect
        x={x - halfW + 3}
        y={y + halfH - 5.5}
        width={width - 6}
        height={2.5}
        rx={1.2}
        fill={colors.stroke}
      />

      {/* Optional mini label (e.g. OUT / IN in single mode) */}
      {labelBadge && (
        <text
          x={x}
          y={y - halfH - 4}
          textAnchor="middle"
          fontSize="7"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="600"
          fill="#4A6659"
        >
          {labelBadge}
        </text>
      )}

      {/* Animated SVG leader line & floating telemetry pill */}
      {isSelected && isPairHighlightLeader && (
        <g pointerEvents="none">
          <motion.path
            d={leaderPath}
            fill="none"
            stroke="#059669"
            strokeWidth={1.5}
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          />
          <motion.circle
            cx={leaderStartX}
            cy={leaderStartY}
            r={2.5}
            fill="#10B981"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.2 }}
          />
          <motion.g
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.16, duration: 0.22 }}
          >
            <rect
              x={pillX}
              y={pillY}
              width={pillWidth}
              height={28}
              rx={7}
              fill="#0A1F16"
              stroke="#10B981"
              strokeWidth={1.1}
            />
            <circle cx={pillX + 10} cy={pillY + 9} r={2.6} fill={colors.dot} />
            <text
              x={pillX + 16}
              y={pillY + 12}
              fontSize="7.2"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              letterSpacing="0.06em"
              fill="#A7F3D0"
            >
              {tire.tire_type.toUpperCase()}
            </text>
            <text
              x={pillX + 10}
              y={pillY + 23}
              fontSize="8.8"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="600"
              fill="#FFFFFF"
            >
              {formatKm(telemetry.kmRun)}
            </text>
          </motion.g>
        </g>
      )}
    </motion.g>
  );
};

export const TireUnit = React.memo(TireUnitComponent);

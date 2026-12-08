import React from 'react';
import { motion } from 'framer-motion';
import type { TirePosition, Vehicle } from '../../types/fleet';
import { buildChassisGeometry } from '../../utils/axleLayouts';
import { TireUnit } from './TireUnit';

interface LorryVectorSvgProps {
  vehicle: Vehicle;
  tires: TirePosition[];
  selectedTireIds: Set<string>;
  pairMode: boolean;
  justReplacedIds: Set<string>;
  onSelectTire: (tire: TirePosition) => void;
}

const LorryVectorSvgComponent: React.FC<LorryVectorSvgProps> = ({
  vehicle,
  tires,
  selectedTireIds,
  pairMode,
  justReplacedIds,
  onSelectTire,
}) => {
  const geom = buildChassisGeometry(vehicle.wheel_config);
  const hasSelection = selectedTireIds.size > 0;
  const cx = geom.centerX;

  const tiresByAxle = new Map<string, TirePosition[]>();
  for (const t of tires) {
    const list = tiresByAxle.get(t.axle_id) ?? [];
    list.push(t);
    tiresByAxle.set(t.axle_id, list);
  }

  // Generate cross-members cleanly between frame rails
  const crossMemberYs: number[] = [];
  for (let y = geom.railStartY + 24; y < geom.railEndY - 12; y += 44) {
    crossMemberYs.push(y);
  }

  return (
    <svg
      viewBox={`0 0 ${geom.viewBoxWidth} ${geom.viewBoxHeight}`}
      className="w-full h-full select-none overflow-visible"
      aria-label={`Interactive top-down schematic of ${vehicle.reg_number}`}
    >
      <defs>
        {/* Sculpted rubber tire gradient */}
        <linearGradient id="tireRubberGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#1E352B" />
          <stop offset="35%" stopColor="#0F2119" />
          <stop offset="65%" stopColor="#1A2F26" />
          <stop offset="100%" stopColor="#0B1812" />
        </linearGradient>

        {/* Metallic cabin roof gradient (adapts cleanly to Dark/Light theme) */}
        <linearGradient id="cabinBodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="var(--surface)" />
          <stop offset="55%" stopColor="var(--surface-muted)" />
          <stop offset="100%" stopColor="var(--accent-soft)" />
        </linearGradient>

        {/* Panoramic curved windshield gradient */}
        <linearGradient id="windshieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0A1F16" />
          <stop offset="45%" stopColor="#163E2E" />
          <stop offset="100%" stopColor="#081710" />
        </linearGradient>

        {/* Steel ladder frame gradient */}
        <linearGradient id="steelRailGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="50%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>

        {/* Green spotlight under selected wheel */}
        <radialGradient id="selectedTireSpotlight" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#10B981" stopOpacity="0.45" />
          <stop offset="65%" stopColor="#10B981" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
        </radialGradient>

        {/* Vertical laser scan gradient */}
        <linearGradient id="laserSweepGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#10B981" stopOpacity="0" />
          <stop offset="50%" stopColor="#10B981" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
        </linearGradient>

        {/* Soft under-truck shadow */}
        <radialGradient id="truckShadowGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0A1F16" stopOpacity="0.16" />
          <stop offset="70%" stopColor="#0A1F16" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#0A1F16" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Animated truck drive-in entrance when switching lorry or wheel config */}
      <motion.g
        key={`${vehicle.id}-${vehicle.wheel_config}`}
        initial={{ y: 34, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 170, damping: 22 }}
      >
        {/* Soft under-truck floor shadow */}
        <ellipse
          cx={cx}
          cy={(geom.cabinTopY + geom.railEndY) / 2 + 8}
          rx={106}
          ry={(geom.railEndY - geom.cabinTopY) * 0.54}
          fill="url(#truckShadowGrad)"
        />

        {/* Steel ladder-frame longitudinal rails */}
        <motion.rect
          x={cx - 38}
          y={geom.railStartY}
          width={9}
          rx={2}
          fill="url(#steelRailGrad)"
          stroke="#334155"
          strokeWidth={0.8}
          initial={{ height: 120 }}
          animate={{ height: geom.railEndY - geom.railStartY }}
          transition={{ type: 'spring', stiffness: 200, damping: 24 }}
        />
        <motion.rect
          x={cx + 29}
          y={geom.railStartY}
          width={9}
          rx={2}
          fill="url(#steelRailGrad)"
          stroke="#334155"
          strokeWidth={0.8}
          initial={{ height: 120 }}
          animate={{ height: geom.railEndY - geom.railStartY }}
          transition={{ type: 'spring', stiffness: 200, damping: 24 }}
        />

        {/* Bolted cross-members */}
        {crossMemberYs.map((cy) => (
          <g key={cy}>
            <rect
              x={cx - 30}
              y={cy}
              width={60}
              height={6}
              rx={1}
              fill="#94A3B8"
              stroke="#475569"
              strokeWidth={0.7}
            />
            <circle cx={cx - 25} cy={cy + 3} r={1} fill="#334155" />
            <circle cx={cx + 25} cy={cy + 3} r={1} fill="#334155" />
          </g>
        ))}

        {/* Central Propeller / Driveshaft */}
        <line
          x1={cx}
          y1={geom.driveshaftStartY}
          x2={cx}
          y2={geom.driveshaftEndY}
          stroke="#475569"
          strokeWidth={5.5}
          strokeLinecap="round"
        />
        <line
          x1={cx - 1}
          y1={geom.driveshaftStartY + 2}
          x2={cx - 1}
          y2={geom.driveshaftEndY - 2}
          stroke="#CBD5E1"
          strokeWidth={1.4}
        />

        {/* Side Diesel Tank (Left Rail) */}
        <g>
          <rect
            x={cx - 66}
            y={geom.fuelTankY}
            width={24}
            height={46}
            rx={6}
            fill="var(--surface-muted)"
            stroke="#64748B"
            strokeWidth={1.1}
          />
          {/* Tank straps */}
          <line
            x1={cx - 66}
            y1={geom.fuelTankY + 11}
            x2={cx - 42}
            y2={geom.fuelTankY + 11}
            stroke="var(--accent)"
            strokeWidth={2}
          />
          <line
            x1={cx - 66}
            y1={geom.fuelTankY + 35}
            x2={cx - 42}
            y2={geom.fuelTankY + 35}
            stroke="var(--accent)"
            strokeWidth={2}
          />
          <circle cx={cx - 58} cy={geom.fuelTankY + 23} r={3.2} fill="var(--ink-muted)" />
          <text
            x={cx - 54}
            y={geom.fuelTankY + 42.5}
            textAnchor="middle"
            fontSize="5.4"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
            fill="var(--ink)"
          >
            DIESEL
          </text>
        </g>

        {/* Battery Box & Air Reservoirs (Right Rail) */}
        <g>
          <rect
            x={cx + 42}
            y={geom.batteryBoxY}
            width={23}
            height={30}
            rx={3}
            fill="#1E293B"
            stroke="#475569"
            strokeWidth={1}
          />
          <text
            x={cx + 53.5}
            y={geom.batteryBoxY + 17}
            textAnchor="middle"
            fontSize="5.8"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
            fill="#34D399"
          >
            24V
          </text>
          {/* Twin air brake tanks */}
          <rect
            x={cx + 42}
            y={geom.batteryBoxY + 34}
            width={21}
            height={11}
            rx={5}
            fill="#94A3B8"
            stroke="#475569"
            strokeWidth={0.9}
          />
        </g>

        {/* Rear Bumper & Tail Lamp Clusters */}
        <g>
          <rect
            x={cx - 72}
            y={geom.railEndY - 2}
            width={144}
            height={11}
            rx={3}
            fill="#1E293B"
            stroke="#0A1F16"
            strokeWidth={1}
          />
          {/* Left tail lamp */}
          <rect x={cx - 67} y={geom.railEndY + 0.5} width={16} height={5.5} rx={1.5} fill="#EF4444" />
          <rect x={cx - 49} y={geom.railEndY + 0.5} width={7} height={5.5} rx={1.5} fill="#F59E0B" />
          {/* Right tail lamp */}
          <rect x={cx + 42} y={geom.railEndY + 0.5} width={7} height={5.5} rx={1.5} fill="#F59E0B" />
          <rect x={cx + 51} y={geom.railEndY + 0.5} width={16} height={5.5} rx={1.5} fill="#EF4444" />
          {/* Mudflap / Registration bar */}
          <rect x={cx - 24} y={geom.railEndY + 1} width={48} height={5} rx={1} fill="#334155" />
        </g>

        {/* Axles & Sculpted Tires with staggered spring lock-in */}
        {geom.axles.map((axle, axleIndex) => {
          const axleTires = tiresByAxle.get(axle.axle_id) ?? [];
          const leftTires = axleTires.filter((t) => t.side === 'L');
          const rightTires = axleTires.filter((t) => t.side === 'R');

          const leftOuter = leftTires.find((t) => t.sub_position === 'outer');
          const leftInner = leftTires.find((t) => t.sub_position === 'inner');
          const leftSingle = leftTires.find((t) => t.sub_position === 'single');

          const rightOuter = rightTires.find((t) => t.sub_position === 'outer');
          const rightInner = rightTires.find((t) => t.sub_position === 'inner');
          const rightSingle = rightTires.find((t) => t.sub_position === 'single');

          const axleBeamLeftX = axle.isDual ? cx - 96 : cx - 72;
          const axleBeamRightX = axle.isDual ? cx + 96 : cx + 72;

          return (
            <motion.g
              key={axle.axle_id}
              initial={{ opacity: 0, scaleX: 0.88 }}
              animate={{ opacity: 1, scaleX: 1 }}
              transition={{
                type: 'spring',
                stiffness: 260,
                damping: 22,
                delay: 0.05 + axleIndex * 0.055,
              }}
              style={{ transformOrigin: `${cx}px ${axle.y}px` }}
            >
              {/* Axle beam tube */}
              <rect
                x={axleBeamLeftX}
                y={axle.y - 3.5}
                width={axleBeamRightX - axleBeamLeftX}
                height={7}
                rx={3}
                fill="#475569"
                stroke="#1E293B"
                strokeWidth={0.8}
              />

              {/* Differential pumpkin hub on drive axles */}
              {axle.kind === 'drive' && (
                <g>
                  <circle
                    cx={cx}
                    cy={axle.y}
                    r={14}
                    fill="#334155"
                    stroke="#0F172A"
                    strokeWidth={1.2}
                  />
                  <circle
                    cx={cx}
                    cy={axle.y}
                    r={7.5}
                    fill="#64748B"
                    stroke="#1E293B"
                    strokeWidth={0.8}
                  />
                  <circle cx={cx} cy={axle.y} r={2.5} fill="#10B981" />
                </g>
              )}

              {/* Lift axle air-bellows indicator */}
              {axle.kind === 'lift' && (
                <g>
                  <circle cx={cx - 26} cy={axle.y} r={6} fill="#059669" opacity={0.85} />
                  <circle cx={cx + 26} cy={axle.y} r={6} fill="#059669" opacity={0.85} />
                </g>
              )}

              {/* Axle tag label */}
              <text
                x={cx}
                y={axle.y + (axle.kind === 'drive' ? 23 : 17)}
                textAnchor="middle"
                fontSize="7.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
                fill="var(--ink-muted)"
                letterSpacing="0.06em"
              >
                {axle.shortLabel}
              </text>

              {/* Left Side Tires */}
              {!axle.isDual && leftSingle && (
                <TireUnit
                  tire={leftSingle}
                  x={cx - 72}
                  y={axle.y}
                  width={24}
                  height={50}
                  currentOdometer={vehicle.current_odometer}
                  isSelected={selectedTireIds.has(leftSingle.id)}
                  hasSelection={hasSelection}
                  isPairHighlightLeader={true}
                  justReplaced={justReplacedIds.has(leftSingle.id)}
                  onSelect={onSelectTire}
                />
              )}

              {axle.isDual && leftOuter && leftInner && (
                <>
                  <TireUnit
                    tire={leftInner}
                    x={cx - 70}
                    y={axle.y}
                    width={21}
                    height={48}
                    currentOdometer={vehicle.current_odometer}
                    isSelected={selectedTireIds.has(leftInner.id)}
                    hasSelection={hasSelection}
                    isPairHighlightLeader={!pairMode && selectedTireIds.has(leftInner.id)}
                    justReplaced={justReplacedIds.has(leftInner.id)}
                    labelBadge={!pairMode ? 'IN' : undefined}
                    onSelect={onSelectTire}
                  />
                  <TireUnit
                    tire={leftOuter}
                    x={cx - 95}
                    y={axle.y}
                    width={21}
                    height={48}
                    currentOdometer={vehicle.current_odometer}
                    isSelected={selectedTireIds.has(leftOuter.id)}
                    hasSelection={hasSelection}
                    isPairHighlightLeader={pairMode || selectedTireIds.has(leftOuter.id)}
                    justReplaced={justReplacedIds.has(leftOuter.id)}
                    labelBadge={!pairMode ? 'OUT' : undefined}
                    onSelect={onSelectTire}
                  />
                </>
              )}

              {/* Right Side Tires */}
              {!axle.isDual && rightSingle && (
                <TireUnit
                  tire={rightSingle}
                  x={cx + 72}
                  y={axle.y}
                  width={24}
                  height={50}
                  currentOdometer={vehicle.current_odometer}
                  isSelected={selectedTireIds.has(rightSingle.id)}
                  hasSelection={hasSelection}
                  isPairHighlightLeader={true}
                  justReplaced={justReplacedIds.has(rightSingle.id)}
                  onSelect={onSelectTire}
                />
              )}

              {axle.isDual && rightOuter && rightInner && (
                <>
                  <TireUnit
                    tire={rightInner}
                    x={cx + 70}
                    y={axle.y}
                    width={21}
                    height={48}
                    currentOdometer={vehicle.current_odometer}
                    isSelected={selectedTireIds.has(rightInner.id)}
                    hasSelection={hasSelection}
                    isPairHighlightLeader={!pairMode && selectedTireIds.has(rightInner.id)}
                    justReplaced={justReplacedIds.has(rightInner.id)}
                    labelBadge={!pairMode ? 'IN' : undefined}
                    onSelect={onSelectTire}
                  />
                  <TireUnit
                    tire={rightOuter}
                    x={cx + 95}
                    y={axle.y}
                    width={21}
                    height={48}
                    currentOdometer={vehicle.current_odometer}
                    isSelected={selectedTireIds.has(rightOuter.id)}
                    hasSelection={hasSelection}
                    isPairHighlightLeader={pairMode || selectedTireIds.has(rightOuter.id)}
                    justReplaced={justReplacedIds.has(rightOuter.id)}
                    labelBadge={!pairMode ? 'OUT' : undefined}
                    onSelect={onSelectTire}
                  />
                </>
              )}
            </motion.g>
          );
        })}

        {/* Aerodynamic Front Cabin (Rendered slightly translucent/crisp over steer-1 axle beam) */}
        <g pointerEvents="none">
          {/* Side Wing Mirrors */}
          <path
            d={`M ${cx - 64} 58 L ${cx - 82} 54 L ${cx - 82} 72 L ${cx - 64} 68`}
            fill="none"
            stroke="#334155"
            strokeWidth={2}
          />
          <rect
            x={cx - 87}
            y={50}
            width={7}
            height={22}
            rx={2.5}
            fill="#0A1F16"
            stroke="#10B981"
            strokeWidth={0.9}
          />
          <path
            d={`M ${cx + 64} 58 L ${cx + 82} 54 L ${cx + 82} 72 L ${cx + 64} 68`}
            fill="none"
            stroke="#334155"
            strokeWidth={2}
          />
          <rect
            x={cx + 80}
            y={50}
            width={7}
            height={22}
            rx={2.5}
            fill="#0A1F16"
            stroke="#10B981"
            strokeWidth={0.9}
          />

          {/* Main Cabin Shell */}
          <path
            d={`M ${cx - 56} ${geom.cabinTopY + 12}
               Q ${cx - 56} ${geom.cabinTopY} ${cx - 38} ${geom.cabinTopY}
               L ${cx + 38} ${geom.cabinTopY}
               Q ${cx + 56} ${geom.cabinTopY} ${cx + 56} ${geom.cabinTopY + 12}
               L ${cx + 62} ${geom.cabinTopY + geom.cabinHeight - 10}
               Q ${cx + 62} ${geom.cabinTopY + geom.cabinHeight} ${cx + 50} ${geom.cabinTopY + geom.cabinHeight}
               L ${cx - 50} ${geom.cabinTopY + geom.cabinHeight}
               Q ${cx - 62} ${geom.cabinTopY + geom.cabinHeight} ${cx - 62} ${geom.cabinTopY + geom.cabinHeight - 10}
               Z`}
            fill="url(#cabinBodyGrad)"
            stroke="#059669"
            strokeWidth={1.6}
            fillOpacity={0.92}
          />

          {/* Front Headlamps & Glow */}
          <rect
            x={cx - 48}
            y={geom.cabinTopY - 2}
            width={16}
            height={5}
            rx={2}
            fill="#ECFDF5"
            stroke="#10B981"
            strokeWidth={1}
          />
          <rect
            x={cx + 32}
            y={geom.cabinTopY - 2}
            width={16}
            height={5}
            rx={2}
            fill="#ECFDF5"
            stroke="#10B981"
            strokeWidth={1}
          />

          {/* Front Emerald Grille Accent */}
          <rect
            x={cx - 24}
            y={geom.cabinTopY + 1}
            width={48}
            height={4.5}
            rx={2}
            fill="#059669"
          />

          {/* Curved Windshield */}
          <path
            d={`M ${cx - 48} ${geom.cabinTopY + 16}
               Q ${cx} ${geom.cabinTopY + 8} ${cx + 48} ${geom.cabinTopY + 16}
               L ${cx + 44} ${geom.cabinTopY + 38}
               Q ${cx} ${geom.cabinTopY + 32} ${cx - 44} ${geom.cabinTopY + 38}
               Z`}
            fill="url(#windshieldGrad)"
            stroke="#34D399"
            strokeWidth={0.9}
          />

          {/* Windshield wiper lines */}
          <line
            x1={cx - 28}
            y1={geom.cabinTopY + 34}
            x2={cx - 6}
            y2={geom.cabinTopY + 21}
            stroke="rgba(255,255,255,0.28)"
            strokeWidth={1.1}
          />
          <line
            x1={cx + 8}
            y1={geom.cabinTopY + 34}
            x2={cx + 30}
            y2={geom.cabinTopY + 21}
            stroke="rgba(255,255,255,0.28)"
            strokeWidth={1.1}
          />

          {/* Roof Air Deflector / Sleeper Hatch */}
          <rect
            x={cx - 34}
            y={geom.cabinTopY + 48}
            width={68}
            height={38}
            rx={7}
            fill="var(--surface)"
            stroke="var(--line)"
            strokeWidth={1.1}
          />
          <line
            x1={cx - 24}
            y1={geom.cabinTopY + 58}
            x2={cx + 24}
            y2={geom.cabinTopY + 58}
            stroke="var(--accent)"
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.85}
          />
          <text
            x={cx}
            y={geom.cabinTopY + 76}
            textAnchor="middle"
            fontSize="7.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
            fill="var(--ink)"
            letterSpacing="0.08em"
          >
            {vehicle.reg_number}
          </text>
        </g>
      </motion.g>
    </svg>
  );
};

export const LorryVectorSvg = React.memo(LorryVectorSvgComponent);

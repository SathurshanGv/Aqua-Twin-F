"use client";
import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { SpeciesConfig, BehaviorState, POSITION_Y, STRESS_POSITIONS, CRITICAL_POSITIONS } from './speciesConfig';

/* ── Removed SVG Components, using PNGs from public folder instead ── */

/* ── Bubble ── */
const Bubble = ({ delay, left, size, duration }: { delay: number; left: string; size: number; duration: number }) => (
  <div className="absolute bottom-0 rounded-full bg-white/50 shadow-[inset_0_2px_4px_rgba(255,255,255,0.9)] animate-rise z-10 backdrop-blur-sm border border-white/20" style={{ left, width: `${size}px`, height: `${size}px`, animationDelay: `${delay}s`, animationDuration: `${duration}s` }} />
);

interface TankData { state: string; predicted_do: number; temperature: number; pH: number; }

interface AdvancedTankProps {
  data: TankData;
  selectedSpecies: SpeciesConfig;
  behaviorState: BehaviorState; // 0, 1, 2
}

export default function AdvancedTank({ data, selectedSpecies, behaviorState }: AdvancedTankProps) {
  
  // ── Animation Logic ──
  // Calculate target Y position based on species configuration and current behavior state
  let targetZoneY = 50;
  if (behaviorState === 0) {
    targetZoneY = POSITION_Y[selectedSpecies.healthyPosition] || 50;
  } else if (behaviorState === 1) {
    targetZoneY = STRESS_POSITIONS[selectedSpecies.type] || 80;
  } else if (behaviorState === 2) {
    targetZoneY = CRITICAL_POSITIONS[selectedSpecies.type] || 5;
  }

  // Animation speed modifier: Stress = slow (2x duration), Critical = erratic/fast (0.5x duration)
  const speedModifier = behaviorState === 1 ? 2.0 : behaviorState === 2 ? 0.5 : 1.0;

  // Render abstract Apple-style tracking node instead of fake-transparent PNGs
  const renderCreature = (id: number) => {
    return (
      <div className="relative flex items-center justify-center w-10 h-10">
        <div className={`absolute inset-0 rounded-full animate-pulse opacity-60 ${isCritical ? 'bg-red-500' : isMild ? 'bg-amber-500' : 'bg-emerald-400'}`} style={{ animationDuration: '3s', animationDelay: `${(id * 0.3) % 2}s`, filter: 'blur(6px)' }} />
        <div className="relative flex items-center justify-center w-5 h-5 rounded-full bg-white/50 backdrop-blur-xl border border-white shadow-lg overflow-hidden z-10">
          <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white to-transparent rounded-t-full opacity-80" />
          <div className={`w-2 h-2 rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)] ${isCritical ? 'bg-gradient-to-br from-red-500 to-red-700' : isMild ? 'bg-gradient-to-br from-amber-500 to-amber-700' : 'bg-gradient-to-br from-emerald-500 to-emerald-700'}`} />
        </div>
      </div>
    );
  };

  const isMild = behaviorState === 1;
  const isCritical = behaviorState === 2;

  let zoneLabel = 'Healthy';
  let zoneConf = '94%';
  if (isMild) { zoneLabel = 'Warning'; zoneConf = '82%'; }
  else if (isCritical) { zoneLabel = 'Critical'; zoneConf = '98%'; }

  const labelColor = isCritical ? 'text-red-600' : isMild ? 'text-amber-600' : 'text-emerald-600';
  const labelBg = isCritical ? 'bg-red-50 border-red-200' : isMild ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200';

  // ── Spawn Creatures ──
  const [creatures] = useState([
    { id: 1, delay: 0, speed: 17, xOffset: 18 },
    { id: 2, delay: 3, speed: 20, xOffset: -12 },
    { id: 3, delay: 6.5, speed: 23, xOffset: 30 },
    { id: 4, delay: 1.5, speed: 25, xOffset: -22 },
    { id: 5, delay: 5, speed: 22, xOffset: 8 },
    { id: 6, delay: 0.5, speed: 12, xOffset: -30 },
    { id: 7, delay: 4, speed: 14, xOffset: 5 },
    { id: 8, delay: 7.5, speed: 16, xOffset: 38 },
  ]);

  const [bubbles, setBubbles] = useState<{id: number, delay: number, left: string, size: number, duration: number}[]>([]);

  useEffect(() => {
    setBubbles(Array.from({ length: 15 }, (_, i) => ({
      id: i, delay: i * 1.0, left: `${12 + Math.random() * 76}%`, size: 4 + Math.random() * 6, duration: 6 + Math.random() * 5,
    })));
  }, []);

  return (
    <div className="relative w-full h-full rounded-3xl overflow-hidden tank-container shadow-inner border border-[#E2E8F0] bg-gradient-to-b from-[#E0F2FE] via-[#BAE6FD] to-[#38BDF8]">
      {/* Deep water gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0369A1]/50 to-transparent mix-blend-multiply pointer-events-none" />
      
      {/* Surface light rays (volumetric effect) */}
      <div className="absolute top-0 inset-x-0 h-full overflow-hidden opacity-40 pointer-events-none flex justify-center z-0">
        <div className="w-1/3 h-[150%] bg-gradient-to-b from-white to-transparent -rotate-12 transform origin-top blur-3xl opacity-60 translate-x-10" />
        <div className="w-1/4 h-[120%] bg-gradient-to-b from-white to-transparent rotate-12 transform origin-top blur-2xl opacity-50 -translate-x-20" />
      </div>

      {/* Surface caustic reflection */}
      <div className="absolute top-0 inset-x-0 h-20 bg-gradient-to-b from-white/80 to-transparent pointer-events-none border-t-2 border-white/90 z-10" />

      {/* Subtle Scan line */}
      <div className="absolute left-0 w-full h-[2px] bg-white/40 z-20 animate-scan pointer-events-none shadow-[0_0_10px_rgba(255,255,255,0.8)]" />

      {/* Zone Indicators (moved to right side for cleaner look) */}
      <div className="absolute right-6 inset-y-0 flex flex-col justify-between py-12 opacity-70 pointer-events-none z-10">
        <div className="flex items-center justify-end space-x-3">
          <span className="text-[#0369A1] font-bold tracking-[0.25em] text-[10px] uppercase mix-blend-color-burn">CRITICAL</span>
          <div className="w-6 h-px bg-[#0369A1] mix-blend-color-burn" />
        </div>
        <div className="flex items-center justify-end space-x-3">
          <span className="text-[#0369A1] font-bold tracking-[0.25em] text-[10px] uppercase mix-blend-color-burn">OPTIMAL</span>
          <div className="w-6 h-px bg-[#0369A1] mix-blend-color-burn" />
        </div>
        <div className="flex items-center justify-end space-x-3">
          <span className="text-[#0369A1] font-bold tracking-[0.25em] text-[10px] uppercase mix-blend-color-burn">POOR</span>
          <div className="w-6 h-px bg-[#0369A1] mix-blend-color-burn" />
        </div>
      </div>

      {/* Bubbles */}
      {bubbles.map(b => <Bubble key={b.id} {...b} />)}

      {/* Species Vectors */}
      {creatures.map((c) => {
        const yDrift = (c.id % 2 === 0 ? 1 : -1) * (c.id * 2.5);
        
        // Critical crustaceans climb walls instead of shooting to surface directly in the center
        const isCrustacean = selectedSpecies.type === 'shrimp' || selectedSpecies.type === 'crab' || selectedSpecies.type === 'prawn';
        let xAnim = c.id % 2 === 0 ? ['-10%', '110%'] : ['110%', '-10%']; // Alternate directions for smooth spreading
        
        if (isCrustacean && isCritical) {
           // wall climbing — stay at edges
           xAnim = c.id % 2 === 0 ? ['5%', '10%'] : ['90%', '95%'];
        } else if (isCrustacean && isMild) {
           // wall pacing — small horizontal oscillation
           xAnim = c.id % 2 === 0 ? ['10%', '30%'] : ['70%', '90%'];
        }

        return (
          <motion.div 
            key={c.id} 
            className="absolute left-0 w-full flex items-center" 
            initial={false} 
            animate={{ top: `${targetZoneY + yDrift}%` }} 
            transition={{ top: { duration: 2.5, ease: 'easeInOut' } }}
          >
            <motion.div 
              className="relative flex items-center" 
              initial={{ x: xAnim[0] }} 
              animate={{ x: xAnim }} 
              transition={{ 
                x: { 
                  duration: c.speed * speedModifier, 
                  repeat: Infinity, 
                  repeatType: (isCrustacean && behaviorState !== 0) ? 'mirror' : 'loop', 
                  ease: 'linear', 
                  delay: c.delay 
                } 
              }} 
              style={{ marginTop: `${c.xOffset}px` }}
            >
              <div>
                {renderCreature(c.id)}
              </div>

              {/* Apple-style AI Tag */}
              {(c.id === 1 || c.id === 4) && (
                <div className="absolute -top-12 left-4 bg-white/60 backdrop-blur-xl border border-white/60 rounded-xl px-3 py-1.5 whitespace-nowrap z-50 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.1)] flex flex-col items-start">
                  <div className="flex items-center space-x-1.5 mb-0.5">
                     <div className={`w-1.5 h-1.5 rounded-full shadow-inner ${isCritical ? 'bg-red-500' : isMild ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                     <p className="text-[9px] font-bold text-gray-800 tracking-wider uppercase">
                       {selectedSpecies.name}
                     </p>
                  </div>
                  <p className="text-[10px] font-medium text-gray-600">
                    Status: <span className={labelColor}>{zoneLabel}</span> <span className="text-gray-400 ml-1">({zoneConf})</span>
                  </p>
                  
                  {/* Connector line */}
                  <div className="absolute -bottom-3 left-6 w-px h-3 bg-white/60 shadow-sm" />
                  <div className="absolute -bottom-4 left-[21.5px] w-2 h-2 rounded-full bg-white border border-gray-200 shadow-sm" />
                </div>
              )}
            </motion.div>
          </motion.div>
        );
      })}

      {/* Bottom label overlay */}
      <div className="absolute bottom-3 left-3 bg-white/80 backdrop-blur-sm border border-[#ECEDF2] rounded-xl px-3 py-2 z-20 shadow-sm">
        <div className="flex items-center space-x-1.5">
          <div className={`w-2 h-2 rounded-full ${isCritical ? 'bg-red-500' : isMild ? 'bg-amber-500' : 'bg-emerald-500'} animate-live-pulse`} />
          <span className="text-[10px] font-semibold text-[#1A1D2B]">Digital Twin</span>
        </div>
        <p className="text-[9px] text-[#8B8FA3] mt-0.5">
          DO: {data.predicted_do.toFixed(1)}% · T: {data.temperature.toFixed(1)}°C · pH: {data.pH.toFixed(2)}
        </p>
      </div>
    </div>
  );
}

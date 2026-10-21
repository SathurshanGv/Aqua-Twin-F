"use client";
import React, { useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'framer-motion';
import AdvancedTank from './AdvancedTank';
import { SPECIES, classifyBehavior, BEHAVIOR_LABELS } from './speciesConfig';
import { AQUAVOLT_BE_URL, AQUATWIN_BE_URL, FARM_ID, POND_ID, MOCK_MODE, speciesKeyFor } from '@/lib/apiConfig';
import { doPercentToMgL, doMgLToPercent } from '@/lib/doConversion';
import { runScenario, getAdvisor, getReadiness, calculateReadiness, getTrainingSessions } from '@/lib/api';
import type { ScenarioResult, AdvisorResponse, FarmReadiness, TrainingSession, RiskLevel } from '@/lib/types';
import {
  Activity, BarChart3, Clock, Search, Bell, Settings, ChevronDown,
  Thermometer, Droplets, Wind, Zap, Brain, Cpu, Gauge,
  AlertTriangle, CheckCircle, XCircle, SlidersHorizontal,
  ArrowRight, MoreVertical, CalendarDays, TrendingUp,
  Sparkles, RefreshCw, History, Fish
} from 'lucide-react';

/* ══════════ TYPES ══════════ */
interface SensorData {
  temperature: number;
  pH: number;
  predicted_do: number;
  state: 'Healthy' | 'Mild Stress' | 'Critical';
}
interface PredictionResult {
  predicted_do: number;
  biological_state: string; // From Phase 2, but we'll override it with frontend logic
}

/* ══════════ MAIN ══════════ */
export default function Dashboard() {
  // ── Species Selection ──
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>('vannamei');
  const selectedSpecies = SPECIES.find(s => s.id === selectedSpeciesId) || SPECIES[0];

  // ── Live data ──
  const [data, setData] = useState<SensorData>({ temperature: 28.2, pH: 7.4, predicted_do: 89.5, state: 'Healthy' });
  const [doHistory, setDoHistory] = useState<number[]>([89.5, 90.1, 88.7, 91.2, 89.8, 90.5, 88.2, 89.9]);
  const [rejectedAlert, setRejectedAlert] = useState<string | null>(null);

  useEffect(() => {
    const socket = io(AQUAVOLT_BE_URL);
    socket.on('sensor_update', (d: SensorData) => {
      setData(d);
      setDoHistory(prev => [...prev, d.predicted_do].slice(-12));
    });
    socket.on('sensor_rejected', (d: { entryId: number; reason: string }) => {
      setRejectedAlert(`Reading #${d.entryId} rejected: ${d.reason.replace(/_/g, ' ')}`);
    });
    return () => { socket.disconnect(); };
  }, []);

  // Auto-clear the reject warning after a few seconds
  useEffect(() => {
    if (!rejectedAlert) return;
    const t = setTimeout(() => setRejectedAlert(null), 6000);
    return () => clearTimeout(t);
  }, [rejectedAlert]);

  // ── Scenario Prediction Engine ──
  // Base state sliders (current conditions)
  const [temp, setTemp] = useState(30.0);
  const [ph, setPh] = useState(7.0);
  // What-if adjustments (Sathurshan V ScenarioAdjustment)
  const [feedingPct, setFeedingPct] = useState(0);
  const [aerationHours, setAerationHours] = useState(0);
  const [densityPct, setDensityPct] = useState(0);
  const [tempOffset, setTempOffset] = useState(0);
  const [turbidityOffset, setTurbidityOffset] = useState(0);
  const [durationHours, setDurationHours] = useState(24);

  const [scenarioResult, setScenarioResult] = useState<ScenarioResult | null>(null);
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [scenarioError, setScenarioError] = useState<string | null>(null);

  // Legacy DO prediction (kept for the live DO % display from the Aquavolt backend)
  const [result, setResult] = useState<PredictionResult | null>(null);

  const runPrediction = async () => {
    setScenarioLoading(true); setScenarioError(null);
    try {
      // Base current state — DO from live data converted to mg/L (or slider temp if no live data)
      const baseTemp = temp;
      const liveDoPercent = data.predicted_do;
      const doMgL = doPercentToMgL(liveDoPercent, baseTemp);
      const current = {
        pondId: POND_ID,
        farmId: FARM_ID,
        stationId: 'station1',
        temperature: baseTemp,
        ph,
        dissolvedOxygen: Number(doMgL.toFixed(3)),
        ammonia: 0.1,
        turbidity: 20,
      };
      const adjustments = {
        speciesKey: speciesKeyFor(selectedSpeciesId),
        feedingRatePercentChange: feedingPct,
        aerationHoursChange: aerationHours,
        stockDensityPercentChange: densityPct,
        temperatureOffsetCelsius: tempOffset,
        turbidityOffsetNTU: turbidityOffset,
      };
      const res = await runScenario(current, adjustments, durationHours);
      setScenarioResult(res);
      // Also derive a legacy PredictionResult-like DO % for the behavior classifier
      const predDoMgL = (res.predictedState.dissolvedOxygen ?? doMgL) as number;
      const predDoPercent = doMgLToPercent(predDoMgL, (res.predictedState.temperature ?? baseTemp) as number);
      setResult({ predicted_do: predDoPercent, biological_state: res.riskLevel });
    } catch (e: any) {
      setScenarioError(e?.message || 'Scenario backend unreachable');
    }
    finally { setScenarioLoading(false); }
  };

  // ── Derived State (Species Aware) ──
  const behaviorState = classifyBehavior(selectedSpecies, data.predicted_do, data.temperature, data.pH);
  const liveStatus = BEHAVIOR_LABELS[behaviorState];
  
  const statusClass = liveStatus.bgClass + ' ' + liveStatus.textClass + ' ' + liveStatus.borderClass;
  const statusText = liveStatus.label;
  const statusDotColor = liveStatus.dotClass;

  const tempPercent = Math.min(100, Math.max(0, ((data.temperature - 26) / (35 - 26)) * 100));
  const tempColor = data.temperature > selectedSpecies.tempRange[1] ? '#EF4444' : data.temperature < selectedSpecies.tempRange[0] ? '#EF4444' : '#22C55E';
  
  const phPercent = Math.min(100, Math.max(0, ((data.pH - 6.5) / (8.0 - 6.5)) * 100));

  // ── Mini bar chart from history ──
  const maxDo = Math.max(...doHistory);
  const minDo = Math.min(...doHistory);
  const doRange = maxDo - minDo || 1;

  /* ═══════ RENDER ═══════ */
  return (
    <div className="h-screen w-full bg-[#F5F6FA] text-[#1A1D2B] flex flex-col overflow-hidden">

      {/* ─── TOP NAVBAR ─── */}
      <nav className="h-16 bg-white border-b border-[#ECEDF2] flex items-center justify-between px-6 flex-shrink-0 z-30">
        {/* Left: Logo + Nav */}
        <div className="flex items-center space-x-8">
          <div className="flex items-center space-x-2.5">
            <img src="/logo.png" alt="AquaSense Logo" className="w-auto h-14 object-contain drop-shadow-sm" />
          </div>

          <div className="flex items-center space-x-1">
            <button className="nav-active px-4 py-2 text-sm font-medium flex items-center space-x-2">
              <BarChart3 size={14} />
              <span>Dashboard</span>
            </button>
          </div>
        </div>

        {/* Center: Search */}
        <div className="flex items-center bg-[#F5F6FA] rounded-xl px-4 py-2 w-56">
          <Search size={14} className="text-[#8B8FA3] mr-2" />
          <span className="text-sm text-[#8B8FA3]">Search</span>
        </div>

        {/* Right: Icons + Profile */}
        <div className="flex items-center space-x-4">
          {MOCK_MODE && (
            <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-600 uppercase tracking-wider">Mock Mode</span>
          )}
          <button className="w-9 h-9 rounded-xl bg-[#F5F6FA] flex items-center justify-center hover:bg-[#ECEDF2] transition-colors">
            <Bell size={16} className="text-[#8B8FA3]" />
          </button>
          <button className="w-9 h-9 rounded-xl bg-[#F5F6FA] flex items-center justify-center hover:bg-[#ECEDF2] transition-colors">
            <Settings size={16} className="text-[#8B8FA3]" />
          </button>
          <div className="flex items-center space-x-2 pl-3 border-l border-[#ECEDF2]">
            <div className="w-8 h-8 rounded-full bg-[#4F6AF5] flex items-center justify-center text-white text-xs font-bold">V</div>
            <div className="text-right">
              <p className="text-xs font-semibold text-[#1A1D2B]">Vithusan</p>
              <p className="text-[10px] text-[#8B8FA3]">Researcher</p>
            </div>
          </div>
        </div>
      </nav>

      {/* ─── MAIN CONTENT ─── */}
      <div className="flex-1 flex min-h-0 overflow-hidden">

        {/* ════ LEFT SIDE (Hero Tank) ════ */}
        <div className="w-[42%] flex-shrink-0 p-6 flex flex-col">

          {/* Greeting + Status */}
          <div className="flex items-start justify-between mb-5">
            <div>
              <h1 className="text-2xl font-bold text-[#1A1D2B]">Tank Monitor</h1>
              <p className="text-sm text-[#8B8FA3] mt-0.5 flex items-center space-x-2">
                <span className={`w-2 h-2 rounded-full ${statusDotColor} animate-live-pulse`} />
                <span>Real-time aquaculture monitoring</span>
              </p>
            </div>
            <div className="flex flex-col items-end space-y-1.5">
              <div className={`px-4 py-1.5 rounded-full border text-xs font-semibold flex items-center space-x-2 ${statusClass}`}>
                <Activity size={12} />
                <span>AI Status: {statusText}</span>
              </div>
              {rejectedAlert && (
                <div className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-700 flex items-center space-x-1.5">
                  <AlertTriangle size={11} />
                  <span>{rejectedAlert}</span>
                </div>
              )}
            </div>
          </div>

          {/* Tank Visualization */}
          <div className="flex-1 relative min-h-0">
            <AdvancedTank data={data} selectedSpecies={selectedSpecies} behaviorState={behaviorState} />
            {/* Zoom controls overlaid like the reference */}
            <div className="absolute top-4 right-4 flex flex-col space-y-1.5 z-20">
              {['+', '⛶', '−'].map((icon, i) => (
                <button key={i} className="w-8 h-8 bg-white/90 rounded-lg shadow-sm border border-[#ECEDF2] flex items-center justify-center text-[#8B8FA3] text-sm hover:bg-white transition-colors">
                  {icon}
                </button>
              ))}
            </div>
          </div>

          {/* Bottom Thumbnails */}
          <div className="flex items-center space-x-3 mt-4">
            {[
              { label: 'DO Level', value: `${data.predicted_do.toFixed(0)}%`, color: behaviorState === 0 ? 'border-emerald-300 bg-emerald-50' : behaviorState === 1 ? 'border-amber-300 bg-amber-50' : 'border-red-300 bg-red-50', active: true },
              { label: 'Temp', value: `${data.temperature.toFixed(1)}°C`, color: 'border-[#ECEDF2] bg-white', active: false },
              { label: 'pH', value: `${data.pH.toFixed(2)}`, color: 'border-[#ECEDF2] bg-white', active: false },
            ].map((thumb) => (
              <div key={thumb.label} className={`flex-1 rounded-2xl border-2 ${thumb.color} p-3 text-center transition-all cursor-pointer hover:shadow-md ${thumb.active ? 'shadow-md' : ''}`}>
                <p className="text-[10px] text-[#8B8FA3] font-medium uppercase tracking-wide">{thumb.label}</p>
                <p className="text-lg font-semibold text-[#1A1D2B] mt-0.5">{thumb.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ════ RIGHT SIDE (Data Panels) ════ */}
        <div className="flex-1 p-6 pl-0 overflow-y-auto space-y-4">

          {/* ── Tank Analysis Section ── */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#E8ECFE] flex items-center justify-center">
                  <BarChart3 size={14} className="text-[#4F6AF5]" />
                </div>
                <span className="font-semibold text-sm text-[#1A1D2B]">Tank Analysis</span>
              </div>
              <div className="flex items-center space-x-3">
                {/* Species Selector */}
                <div className="flex items-center space-x-2 bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-1.5 cursor-pointer">
                  <span className="text-base">{selectedSpecies.emoji}</span>
                  <select 
                    className="bg-transparent text-xs font-semibold text-[#4F6AF5] outline-none cursor-pointer"
                    value={selectedSpeciesId}
                    onChange={(e) => setSelectedSpeciesId(e.target.value)}
                  >
                    {SPECIES.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                
                <div className="flex items-center space-x-1 bg-[#F5F6FA] rounded-lg px-3 py-1.5 text-xs text-[#8B8FA3]">
                  <Clock size={12} />
                  <span>Real Time</span>
                  <ChevronDown size={12} />
                </div>
              </div>
            </div>

            {/* 3 Premium Metric Cards */}
            <div className="grid grid-cols-3 gap-4">
              {/* DO Card */}
              <div className="bg-white rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-[#ECEDF2] hover:shadow-md transition-shadow relative overflow-hidden group">
                <div className="absolute -right-6 -top-6 w-24 h-24 bg-gradient-to-br from-blue-50 to-transparent rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-lg bg-blue-50/50 flex items-center justify-center text-blue-500 border border-blue-100/50">
                      <Wind size={16} />
                    </div>
                    <span className="text-xs font-bold text-gray-800">Dissolved Oxygen</span>
                  </div>
                  <MoreVertical size={14} className="text-gray-400 cursor-pointer hover:text-gray-600" />
                </div>
                <div className="flex items-end justify-between relative z-10">
                  <div>
                    <div className="flex items-baseline space-x-1 mb-1.5">
                      <span className="text-3xl font-black tracking-tight" style={{ color: behaviorState === 0 ? '#059669' : behaviorState === 1 ? '#D97706' : '#DC2626' }}>
                        {data.predicted_do.toFixed(1)}
                      </span>
                      <span className="text-sm font-semibold text-gray-400">%</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${behaviorState === 0 ? 'bg-emerald-50 text-emerald-600' : behaviorState === 1 ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-600'}`}>
                        {behaviorState === 0 ? 'Optimal' : behaviorState === 1 ? 'Warning' : 'Critical'}
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">&gt;{selectedSpecies.optimalDo}%</span>
                    </div>
                  </div>
                  <div className="flex items-end space-x-[4px] h-10 pb-1">
                    {doHistory.slice(-6).map((v, i) => {
                      const isLast = i === doHistory.slice(-6).length - 1;
                      const h = Math.max(20, ((v - minDo) / doRange) * 100);
                      return (
                        <div key={i} className="w-1.5 rounded-full transition-all duration-500 relative overflow-hidden shadow-sm" style={{
                          height: `${h}%`,
                          backgroundColor: isLast ? '#4F6AF5' : '#F1F3F9'
                        }}>
                          {isLast && <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-[#3b52cb] to-transparent" />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Temperature Card */}
              <div className="bg-white rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-[#ECEDF2] hover:shadow-md transition-shadow relative overflow-hidden group">
                <div className="absolute -right-6 -top-6 w-24 h-24 bg-gradient-to-br from-amber-50 to-transparent rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-50/50 flex items-center justify-center text-amber-500 border border-amber-100/50">
                      <Thermometer size={16} />
                    </div>
                    <span className="text-xs font-bold text-gray-800">Temperature</span>
                  </div>
                  <MoreVertical size={14} className="text-gray-400 cursor-pointer hover:text-gray-600" />
                </div>
                <div className="flex items-end justify-between relative z-10">
                  <div>
                    <div className="flex items-baseline space-x-1 mb-1.5">
                      <span className="text-3xl font-black tracking-tight text-gray-900">
                        {data.temperature.toFixed(1)}
                      </span>
                      <span className="text-sm font-semibold text-gray-400">°C</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-gray-100 text-gray-600">
                        Range
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">{selectedSpecies.tempRange[0]}-{selectedSpecies.tempRange[1]}°C</span>
                    </div>
                  </div>
                  <div className="w-16 flex flex-col items-end justify-end pb-1">
                    <span className="text-[10px] font-bold mb-1.5" style={{ color: tempColor }}>{tempPercent.toFixed(0)}%</span>
                    <div className="w-full bg-[#F1F3F9] h-2.5 rounded-full overflow-hidden shadow-inner">
                      <div className="h-full rounded-full transition-all duration-700 shadow-sm" style={{ width: `${tempPercent}%`, backgroundColor: tempColor, backgroundImage: 'linear-gradient(90deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0) 100%)' }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* pH Card */}
              <div className="bg-white rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-[#ECEDF2] hover:shadow-md transition-shadow relative overflow-hidden group">
                <div className="absolute -right-6 -top-6 w-24 h-24 bg-gradient-to-br from-emerald-50 to-transparent rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-50/50 flex items-center justify-center text-emerald-500 border border-emerald-100/50">
                      <Droplets size={16} />
                    </div>
                    <span className="text-xs font-bold text-gray-800">pH Level</span>
                  </div>
                  <MoreVertical size={14} className="text-gray-400 cursor-pointer hover:text-gray-600" />
                </div>
                <div className="flex items-end justify-between relative z-10">
                  <div>
                    <div className="flex items-baseline space-x-1 mb-1.5">
                      <span className="text-3xl font-black tracking-tight text-gray-900">
                        {data.pH.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-gray-100 text-gray-600">
                        Range
                      </div>
                      <span className="text-[10px] text-gray-400 font-medium">{selectedSpecies.phRange[0]}-{selectedSpecies.phRange[1]}</span>
                    </div>
                  </div>
                  <div className="w-16 flex flex-col items-center justify-end pb-1.5">
                    <div className="w-full relative h-2.5">
                      <div className="w-full h-full rounded-full overflow-hidden flex shadow-inner">
                        <div className="flex-1 bg-gradient-to-r from-red-400 to-amber-400" />
                        <div className="flex-[2] bg-gradient-to-r from-amber-400 via-emerald-400 to-emerald-400" />
                        <div className="flex-1 bg-gradient-to-r from-emerald-400 to-blue-400" />
                      </div>
                      <div className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border-[3px] shadow-[0_2px_4px_rgba(0,0,0,0.2)] transition-all duration-700 z-10" style={{ left: `${phPercent}%`, transform: 'translateX(-50%) translateY(-50%)', borderColor: '#4F6AF5' }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Bottom Row: Scenario Engine + AI Output ── */}
          <div className="grid grid-cols-2 gap-4">

            {/* Left: Scenario Prediction Engine */}
            <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-[#ECEDF2] relative overflow-hidden group">
              <div className="flex items-center justify-between mb-6 relative z-10">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50/80 flex items-center justify-center text-blue-500 border border-blue-100/50 shadow-sm">
                    <SlidersHorizontal size={18} />
                  </div>
                  <span className="font-bold text-base text-gray-800">Scenario Engine</span>
                </div>
                <MoreVertical size={16} className="text-gray-400 cursor-pointer hover:text-gray-600" />
              </div>

              {/* Model Info */}
              <div className="bg-gradient-to-r from-gray-50 to-white border border-gray-100 rounded-xl p-3 mb-5 flex items-center justify-center space-x-2 shadow-sm relative z-10">
                <Brain size={14} className="text-[#4F6AF5]" />
                <span className="text-xs font-bold text-gray-700 tracking-wide">AquaTwin LSTM/RF + Species-Aware Risk</span>
              </div>

              {/* Base State Sliders */}
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-3">Current Conditions</p>
              <div className="space-y-4 relative z-10 mb-5">
                <div>
                  <div className="flex justify-between items-baseline mb-2">
                    <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Temperature</span>
                    <span className="text-sm font-black text-gray-900">{temp.toFixed(1)}°C</span>
                  </div>
                  <input type="range" min="28.0" max="33.0" step="0.1" value={temp} onChange={(e) => setTemp(parseFloat(e.target.value))} className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4F6AF5]" />
                </div>
                <div>
                  <div className="flex justify-between items-baseline mb-2">
                    <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider">pH Level</span>
                    <span className="text-sm font-black text-gray-900">{ph.toFixed(2)}</span>
                  </div>
                  <input type="range" min="6.6" max="7.5" step="0.01" value={ph} onChange={(e) => setPh(parseFloat(e.target.value))} className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4F6AF5]" />
                </div>
              </div>

              {/* What-If Adjustments */}
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-3">What-If Adjustments</p>
              <div className="space-y-3 relative z-10">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between items-baseline mb-1.5">
                      <span className="text-[10px] text-gray-500 font-semibold uppercase">Feeding</span>
                      <span className="text-xs font-bold text-gray-900">{feedingPct > 0 ? '+' : ''}{feedingPct}%</span>
                    </div>
                    <input type="range" min="-20" max="20" step="1" value={feedingPct} onChange={(e) => setFeedingPct(parseInt(e.target.value))} className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4F6AF5]" />
                  </div>
                  <div>
                    <div className="flex justify-between items-baseline mb-1.5">
                      <span className="text-[10px] text-gray-500 font-semibold uppercase">Aeration</span>
                      <span className="text-xs font-bold text-gray-900">{aerationHours > 0 ? '+' : ''}{aerationHours}h</span>
                    </div>
                    <input type="range" min="-4" max="8" step="1" value={aerationHours} onChange={(e) => setAerationHours(parseInt(e.target.value))} className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4F6AF5]" />
                  </div>
                  <div>
                    <div className="flex justify-between items-baseline mb-1.5">
                      <span className="text-[10px] text-gray-500 font-semibold uppercase">Density</span>
                      <span className="text-xs font-bold text-gray-900">{densityPct > 0 ? '+' : ''}{densityPct}%</span>
                    </div>
                    <input type="range" min="-20" max="30" step="1" value={densityPct} onChange={(e) => setDensityPct(parseInt(e.target.value))} className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4F6AF5]" />
                  </div>
                  <div>
                    <div className="flex justify-between items-baseline mb-1.5">
                      <span className="text-[10px] text-gray-500 font-semibold uppercase">Temp Offset</span>
                      <span className="text-xs font-bold text-gray-900">{tempOffset > 0 ? '+' : ''}{tempOffset}°C</span>
                    </div>
                    <input type="range" min="-3" max="3" step="0.5" value={tempOffset} onChange={(e) => setTempOffset(parseFloat(e.target.value))} className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4F6AF5]" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-baseline mb-1.5">
                    <span className="text-[10px] text-gray-500 font-semibold uppercase">Turbidity Offset (NTU)</span>
                    <span className="text-xs font-bold text-gray-900">{turbidityOffset > 0 ? '+' : ''}{turbidityOffset}</span>
                  </div>
                  <input type="range" min="-20" max="40" step="1" value={turbidityOffset} onChange={(e) => setTurbidityOffset(parseInt(e.target.value))} className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4F6AF5]" />
                </div>
                <div>
                  <div className="flex justify-between items-baseline mb-1.5">
                    <span className="text-[10px] text-gray-500 font-semibold uppercase">Duration (hours)</span>
                    <span className="text-xs font-bold text-gray-900">{durationHours}h</span>
                  </div>
                  <input type="range" min="1" max="72" step="1" value={durationHours} onChange={(e) => setDurationHours(parseInt(e.target.value))} className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#4F6AF5]" />
                </div>
              </div>

              {/* Run Button */}
              <button onClick={runPrediction} disabled={scenarioLoading} className="relative z-10 w-full mt-5 py-3.5 rounded-xl bg-gradient-to-r from-[#4F6AF5] to-[#3b52cb] text-white font-bold text-sm hover:shadow-[0_4px_15px_rgba(79,106,245,0.4)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2">
                {scenarioLoading ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /><span>Processing...</span></>
                ) : (
                  <><Zap size={16} className="text-blue-100" /><span>Run Scenario</span></>
                )}
              </button>
            </div>

            {/* Right: Scenario AI Output */}
            <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-[#ECEDF2] flex flex-col relative overflow-hidden group">
              <div className="flex items-center justify-between mb-6 relative z-10">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50/80 flex items-center justify-center text-emerald-500 border border-emerald-100/50 shadow-sm">
                    <Brain size={18} />
                  </div>
                  <span className="font-bold text-base text-gray-800">Scenario Output</span>
                </div>
                <MoreVertical size={16} className="text-gray-400 cursor-pointer hover:text-gray-600" />
              </div>

              <div className="flex-1 flex flex-col justify-center relative z-10">
                <AnimatePresence mode="wait">
                  {scenarioResult ? (
                    <motion.div key="result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }} className="space-y-4">
                      {/* Predicted DO */}
                      <div className="text-center py-1">
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-1.5">Predicted Dissolved Oxygen</p>
                        <div className="flex items-baseline justify-center space-x-1.5">
                          <span className="text-5xl font-black text-gray-900 tracking-tighter">{(scenarioResult.predictedState.dissolvedOxygen ?? 0).toFixed(2)}</span>
                          <span className="text-xl font-bold text-gray-400">mg/L</span>
                          <span className="text-sm font-semibold text-gray-400 ml-2">({doMgLToPercent(scenarioResult.predictedState.dissolvedOxygen ?? 0, scenarioResult.predictedState.temperature ?? temp).toFixed(1)}%)</span>
                        </div>
                      </div>

                      {/* Risk + Confidence */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className={`rounded-xl p-3 border ${riskStyle(scenarioResult.riskLevel).bg} ${riskStyle(scenarioResult.riskLevel).border}`}>
                          <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider mb-1">Risk Level</p>
                          <div className={`flex items-center space-x-2 ${riskStyle(scenarioResult.riskLevel).text}`}>
                            {riskStyle(scenarioResult.riskLevel).icon}
                            <span className="text-sm font-bold capitalize">{scenarioResult.riskLevel}</span>
                          </div>
                        </div>
                        <div className="rounded-xl p-3 border border-gray-200 bg-gray-50">
                          <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider mb-1">Confidence</p>
                          <div className="flex items-center space-x-2 text-gray-800">
                            <Gauge size={16} />
                            <span className="text-sm font-bold">{(scenarioResult.confidence * 100).toFixed(0)}%</span>
                          </div>
                        </div>
                      </div>

                      {/* Predicted params */}
                      <div className="grid grid-cols-4 gap-2 text-center">
                        {(['ph', 'temperature', 'ammonia', 'turbidity'] as const).map((k) => (
                          <div key={k} className="bg-gray-50 rounded-lg p-2 border border-gray-100">
                            <p className="text-[8px] text-gray-400 font-bold uppercase">{k === 'temperature' ? 'Temp' : k}</p>
                            <p className="text-xs font-bold text-gray-800 mt-0.5">{Number(scenarioResult.predictedState[k] ?? 0).toFixed(k === 'ammonia' ? 3 : 2)}</p>
                          </div>
                        ))}
                      </div>

                      {/* Recommendation */}
                      <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-3">
                        <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider mb-1.5">Recommendation</p>
                        <p className="text-xs text-gray-700 font-medium leading-relaxed whitespace-pre-line">{scenarioResult.recommendation}</p>
                      </div>

                      {/* Projected effects */}
                      {scenarioResult.projectedEffects && Object.keys(scenarioResult.projectedEffects).length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider">Projected Effects</p>
                          {Object.entries(scenarioResult.projectedEffects).map(([param, eff]) => (
                            <div key={param} className="flex items-center justify-between text-[11px] bg-gray-50 rounded-lg px-3 py-1.5 border border-gray-100">
                              <span className="font-semibold text-gray-700 capitalize">{param}</span>
                              <span className={eff.direction === 'increase' ? 'text-red-500 font-bold' : eff.direction === 'decrease' ? 'text-emerald-600 font-bold' : 'text-gray-500 font-bold'}>
                                {eff.direction === 'increase' ? '↑' : eff.direction === 'decrease' ? '↓' : '→'} {eff.magnitudePercent}%
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  ) : scenarioError ? (
                    <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <div className="bg-red-50/50 border border-red-100 rounded-2xl p-6 text-center shadow-sm">
                        <XCircle size={24} className="text-red-500 mx-auto mb-3" />
                        <p className="text-sm font-semibold text-red-600">{scenarioError}</p>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-4 py-6">
                      <div className="w-16 h-16 mx-auto rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center shadow-sm">
                        <Cpu size={28} className="text-gray-300" />
                      </div>
                      <p className="text-sm text-gray-500 font-medium">Set adjustments & click <span className="text-[#4F6AF5] font-bold">Run Scenario</span></p>
                      <p className="text-[10px] font-semibold text-gray-300 uppercase tracking-wider">AquaTwin scenario_predictor.py</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Live Status Footer */}
              <div className="mt-6 pt-4 border-t border-gray-100 relative z-10">
                <div className={`rounded-xl p-3.5 flex items-center justify-between transition-colors shadow-sm ${statusClass} border border-transparent`}>
                  <div className="flex items-center space-x-2.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${statusDotColor} animate-live-pulse shadow-sm`} />
                    <span className="text-sm font-bold tracking-tight">Live Tank Status: {statusText}</span>
                  </div>
                  <ArrowRight size={16} />
                </div>
              </div>
            </div>
          </div>

          {/* ── AI Advisor + Farm Readiness ── */}
          <div className="grid grid-cols-2 gap-4">
            <AdvisorPanel pondState={{ temperature: data.temperature, ph: data.pH, dissolvedOxygen: doPercentToMgL(data.predicted_do, data.temperature), ammonia: 0.1, turbidity: 20 }} speciesName={selectedSpecies.name} />
            <ReadinessPanel />
          </div>

          {/* ── Training History ── */}
          <TrainingHistoryPanel />
        </div>
      </div>
    </div>
  );
}

/* ═══════ RISK STYLE HELPER ═══════ */
function riskStyle(level: RiskLevel) {
  switch (level) {
    case 'critical': return { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-600', icon: <XCircle size={16} /> };
    case 'high': return { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-600', icon: <AlertTriangle size={16} /> };
    case 'medium': return { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-600', icon: <AlertTriangle size={16} /> };
    default: return { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-600', icon: <CheckCircle size={16} /> };
  }
}

/* ═══════ ADVISOR PANEL ═══════ */
function AdvisorPanel({ pondState, speciesName }: { pondState: Record<string, number>, speciesName: string }) {
  const [query, setQuery] = useState(`Is the current water quality safe for ${speciesName}? What should I watch?`);
  const [response, setResponse] = useState<AdvisorResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async () => {
    setLoading(true); setError(null);
    try {
      const res = await getAdvisor(pondState as any, query);
      setResponse(res);
    } catch (e: any) {
      setError(e?.message || 'Advisor unavailable');
    } finally { setLoading(false); }
  };

  return (
    <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-[#ECEDF2] relative overflow-hidden">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50/80 flex items-center justify-center text-purple-500 border border-purple-100/50 shadow-sm">
            <Sparkles size={18} />
          </div>
          <span className="font-bold text-base text-gray-800">AI Advisor</span>
        </div>
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Gemini</span>
      </div>

      <div className="flex space-x-2 mb-4">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask about water quality, species health, actions..."
          className="flex-1 bg-[#F5F6FA] rounded-xl px-4 py-2.5 text-sm text-gray-800 outline-none border border-transparent focus:border-[#4F6AF5] transition-colors"
        />
        <button onClick={ask} disabled={loading} className="px-4 rounded-xl bg-gradient-to-r from-[#4F6AF5] to-[#3b52cb] text-white font-bold text-sm disabled:opacity-50 flex items-center space-x-1.5">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Sparkles size={14} />}
          <span>Ask</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50/50 border border-red-100 rounded-xl p-4 text-center">
          <p className="text-sm font-semibold text-red-600">{error}</p>
        </div>
      )}

      {response && !error && (
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${riskStyle(response.riskLevel).bg} ${riskStyle(response.riskLevel).text}`}>
              {response.riskLevel} risk
            </span>
            <span className="text-[10px] text-gray-400 font-medium">confidence {(response.confidence * 100).toFixed(0)}%</span>
          </div>
          <p className="text-sm text-gray-700 font-medium leading-relaxed">{response.advice}</p>
          {response.actionItems.length > 0 && (
            <div>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1.5">Action Items</p>
              <ul className="space-y-1">
                {response.actionItems.map((item, i) => (
                  <li key={i} className="text-xs text-gray-600 font-medium flex items-start space-x-2">
                    <CheckCircle size={12} className="text-emerald-500 mt-0.5 flex-shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {!response && !error && !loading && (
        <p className="text-xs text-gray-400 font-medium text-center py-4">Ask a question to get species-aware advice from Gemini.</p>
      )}
    </div>
  );
}

/* ═══════ READINESS PANEL ═══════ */
function ReadinessPanel() {
  const [readiness, setReadiness] = useState<FarmReadiness | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setError(null);
    try { setReadiness(await getReadiness(FARM_ID)); }
    catch (e: any) { setError(e?.message || 'Readiness unavailable'); }
    finally { setLoading(false); }
  };

  const recalc = async () => {
    setLoading(true); setError(null);
    try { setReadiness(await calculateReadiness(FARM_ID)); }
    catch (e: any) { setError(e?.message || 'Readiness unavailable'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const score = readiness?.score ?? 0;
  const scoreColor = score >= 80 ? '#22C55E' : score >= 60 ? '#F59E0B' : '#EF4444';

  return (
    <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-[#ECEDF2] relative overflow-hidden">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50/80 flex items-center justify-center text-indigo-500 border border-indigo-100/50 shadow-sm">
            <Gauge size={18} />
          </div>
          <span className="font-bold text-base text-gray-800">Farm Readiness</span>
        </div>
        <button onClick={recalc} disabled={loading} className="w-8 h-8 rounded-lg bg-[#F5F6FA] flex items-center justify-center hover:bg-[#ECEDF2] transition-colors disabled:opacity-50">
          <RefreshCw size={14} className={`text-[#8B8FA3] ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error ? (
        <div className="bg-red-50/50 border border-red-100 rounded-xl p-4 text-center">
          <p className="text-sm font-semibold text-red-600">{error}</p>
        </div>
      ) : readiness ? (
        <div className="space-y-4">
          <div className="flex items-center justify-center py-2">
            <div className="relative w-28 h-28">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" fill="none" stroke="#ECEDF2" strokeWidth="8" />
                <circle cx="50" cy="50" r="42" fill="none" stroke={scoreColor} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(score / 100) * 264} 264`} className="transition-all duration-700" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black text-gray-900">{score}</span>
                <span className="text-[10px] text-gray-400 font-bold uppercase">Score</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'pH', key: 'phRisk' },
              { label: 'Oxygen', key: 'oxygenRisk' },
              { label: 'Ammonia', key: 'ammoniaRisk' },
              { label: 'Temp', key: 'temperatureRisk' },
            ].map(({ label, key }) => {
              const level = (readiness.riskFactors as any)[key] as RiskLevel;
              return (
                <div key={key} className={`rounded-lg p-2 border ${riskStyle(level).bg} ${riskStyle(level).border} flex items-center justify-between`}>
                  <span className="text-[10px] font-semibold text-gray-600 uppercase">{label}</span>
                  <span className={`text-[10px] font-bold capitalize ${riskStyle(level).text}`}>{level}</span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between bg-gray-50 rounded-xl p-3 border border-gray-100">
            <span className="text-xs font-semibold text-gray-600">Overall</span>
            <span className={`text-sm font-bold capitalize ${riskStyle(readiness.riskFactors.overall).text}`}>{readiness.riskFactors.overall}</span>
          </div>
        </div>
      ) : (
        <div className="text-center py-8">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center mb-3">
            <Gauge size={24} className="text-gray-300" />
          </div>
          <p className="text-sm text-gray-400 font-medium">Loading readiness...</p>
        </div>
      )}
    </div>
  );
}

/* ═══════ TRAINING HISTORY PANEL ═══════ */
function TrainingHistoryPanel() {
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getTrainingSessions('aquavolt-dev')
      .then(setSessions)
      .catch((e: any) => setError(e?.message || 'Failed to load history'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-[#ECEDF2]">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50/80 flex items-center justify-center text-amber-500 border border-amber-100/50 shadow-sm">
            <History size={18} />
          </div>
          <span className="font-bold text-base text-gray-800">Training History</span>
        </div>
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{sessions.length} runs</span>
      </div>

      {error ? (
        <div className="bg-red-50/50 border border-red-100 rounded-xl p-4 text-center">
          <p className="text-sm font-semibold text-red-600">{error}</p>
        </div>
      ) : loading ? (
        <div className="text-center py-6">
          <div className="w-6 h-6 border-2 border-gray-200 border-t-[#4F6AF5] rounded-full animate-spin mx-auto" />
        </div>
      ) : sessions.length === 0 ? (
        <div className="text-center py-8">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center mb-3">
            <Fish size={24} className="text-gray-300" />
          </div>
          <p className="text-sm text-gray-400 font-medium">No training sessions yet — run a scenario.</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {sessions.map((s) => (
            <div key={s.sessionId} className="flex items-center justify-between bg-gray-50 rounded-xl p-3 border border-gray-100 hover:border-gray-200 transition-colors">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-gray-800 truncate">{s.title || 'Scenario Run'}</p>
                <div className="flex items-center space-x-2 mt-1">
                  {s.speciesKey && <span className="text-[10px] text-gray-500 font-medium capitalize bg-white rounded px-1.5 py-0.5 border border-gray-200">{s.speciesKey}</span>}
                  {s.source && <span className="text-[10px] text-gray-400 font-medium">{s.source}</span>}
                  <span className="text-[10px] text-gray-400">{new Date(s.completedAt).toLocaleString()}</span>
                </div>
              </div>
              <div className="flex items-center space-x-3 ml-3">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${riskStyle(s.riskLevel || 'low').bg} ${riskStyle(s.riskLevel || 'low').text}`}>
                  {s.riskLevel || '—'}
                </span>
                <span className="text-lg font-black text-gray-900">{s.score}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

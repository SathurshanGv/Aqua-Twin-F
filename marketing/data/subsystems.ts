export interface Subsystem {
  id: string;
  brand: string;
  role: string;
  accent: 'cyan' | 'violet';
  tagline: string;
  features: { title: string; detail: string }[];
}

export const SUBSYSTEMS: Subsystem[] = [
  {
    id: 'aquavolt',
    brand: 'Aquavolt',
    role: 'Edge · Ingestion · Validation',
    accent: 'cyan',
    tagline:
      'The physical layer — an ESP32 sensor node, a hardened validation gateway, and the virtual sensor that turns two cheap probes into a dissolved-oxygen estimate.',
    features: [
      { title: 'ESP32 sensor node', detail: 'pH + DS18B20 temperature with median-of-5 sampling, probe fault detection and dual MQTT/REST transport' },
      { title: 'Validation gateway', detail: 'server.js + validateReading.js — 9 named rule gates plus Gate 10, an ML realism score per station/species' },
      { title: 'Virtual DO sensor', detail: 'predict.py regressor estimates dissolved oxygen from pH + temperature, with a tropical physics fallback' },
      { title: 'Resilient ingestion', detail: 'ThingSpeak archive polling, Upstash Redis queue, sim-sensor fallback and heartbeat monitoring' },
      { title: 'Dashboard', detail: 'Next.js live dashboard with Socket.IO sensor updates, health FSM and validation statistics' },
    ],
  },
  {
    id: 'aquatwin',
    brand: 'Aqua Twin',
    role: 'Digital twin · ML · Mobile',
    accent: 'violet',
    tagline:
      'The intelligence layer — a MongoDB + Socket.IO backend and an Expo mobile app that turns validated readings into predictions, scenarios and advice.',
    features: [
      { title: 'Mobile twin app', detail: 'Expo/React Native — Dashboard, Scenario, Simulation Lab, Readiness, Advisor, Progress and more' },
      { title: 'Station models', detail: 'Per-station RF + LSTM forecasters — murrel, catla and mud crab — trained on 92k+ real pond readings' },
      { title: 'What-if scenarios', detail: 'Species-aware scenario predictor plus 10 tropical models for adjustments like aeration, feeding and density' },
      { title: 'Gemini advisor', detail: 'Context-aware AI advice grounded in live pond state, species profile and prediction output' },
      { title: 'Readiness + behavior', detail: 'Composite readiness scoring, fish-behavior prediction, trend analysis and historical simulation' },
    ],
  },
];

// dual-value cards, fishroute-style: headline metric + secondary
export const METRICS = [
  { label: 'Realism Accuracy', primary: '98.4%', secondary: 'Best station · mud crab' },
  { label: 'Realism Accuracy (avg)', primary: '95–97%', secondary: 'Murrel · Catla' },
  { label: 'Station4 Forecast R²', primary: '0.92', secondary: 'RF · LSTM 0.66' },
  { label: 'Scenario Model R²', primary: '0.98', secondary: 'Tropical mudcrab' },
  { label: 'Training Data', primary: '99k+', secondary: 'readings combined' },
  { label: 'Validation Gates', primary: '10', secondary: '9 rules + 1 learned' },
];

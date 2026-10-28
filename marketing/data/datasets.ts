export interface Dataset {
  no: string;
  name: string;
  records: string;
  description: string;
  sources: string;
  purpose: string;
  bullets: string[];
}

export const DATASETS: Dataset[] = [
  {
    no: '01',
    name: 'Guntur Pond Telemetry',
    records: '92,691',
    description:
      'Continuous multi-pond water-quality telemetry from aquaculture ponds in Andhra Pradesh, India. Each record links pH, temperature, dissolved oxygen, ammonia, turbidity, nitrate and manganese with a station identifier and timestamp, cleaned and unified into a 20-minute cadence frame.',
    sources: 'Guntur pond monitoring records (Pondsdata collection)',
    purpose: 'Train the murrel and catla station forecasters and the per-station realism classifiers.',
    bullets: ['7 water-quality parameters', 'Lag, rolling and trend features', 'RF + LSTM station models'],
  },
  {
    no: '02',
    name: 'Crustacean Pond Data',
    records: '6,705',
    description:
      'Real crustacean pond observations combined from two Asian sources: 4,552 shrimp and prawn records from Bangladesh and 2,153 labeled Indonesian pond samples with pH, temperature, dissolved oxygen and turbidity. These independent snapshots anchor the mud-crab distribution.',
    sources: 'Real-Time Pond Water IoT dataset (Bangladesh) + Zenodo fishpond multisensor (Indonesia)',
    purpose: 'Anchor the station 4 mud-crab temporal model and the real-informed scenario retrain.',
    bullets: ['4,552 shrimp/prawn rows', '2,153 labeled Indonesian rows', 'Distribution anchors for synthesis'],
  },
  {
    no: '03',
    name: 'Scylla serrata Physiology Reference',
    records: 'Experimental',
    description:
      'A 60-day ocean-acidification experiment on Scylla serrata instars covering pH treatments, temperature, salinity and full carbonate chemistry with survival, molting and growth responses. Used as a calibration reference rather than sensor telemetry.',
    sources: 'PANGAEA 971247 (OA-ICC / IAEA compilation)',
    purpose: 'Validate the physiological bands used to generate mud-crab temporal structure.',
    bullets: ['pH treatments 7.0–8.2', 'Temperature + salinity', 'Biological response data'],
  },
  {
    no: '04',
    name: 'ThingSpeak Live Archive',
    records: '51,841',
    description:
      'Six months of pH and temperature readings published by the ESP32 sensor node to ThingSpeak. The gateway polls this channel, validates each reading through the 10-gate pipeline and forwards accepted records to the digital twin.',
    sources: 'ESP32 field channel on ThingSpeak (field1 pH, field2 temperature)',
    purpose: 'Live ingestion source and historical archive for the deployed system.',
    bullets: ['6-month continuous archive', 'pH + temperature fields', 'Validated before persistence'],
  },
  {
    no: '05',
    name: 'RAS Production Logs',
    records: '4 cycles',
    description:
      'Production-cycle logs from a recirculating aquaculture system recording pH, temperature and dissolved oxygen. These cold-water records train the virtual-DO regressor, with a tropical physics fallback applied above 20°C.',
    sources: 'Recirculating aquaculture system production cycles 2–5',
    purpose: 'Train the virtual dissolved-oxygen regressor deployed in the gateway.',
    bullets: ['pH · temperature · DO triples', 'Random-forest regressor', 'Tropical fallback above 20°C'],
  },
];

export const DATA_FLOW = [
  { from: 'Guntur Pond Telemetry', to: 'Station Forecasters + Realism' },
  { from: 'Crustacean Pond Data', to: 'Station 4 Mud-Crab Models' },
  { from: 'Scylla Physiology Reference', to: 'Mud-Crab Band Validation' },
  { from: 'ThingSpeak Live Archive', to: 'Live Gateway Ingestion' },
  { from: 'RAS Production Logs', to: 'Virtual DO Regressor' },
];

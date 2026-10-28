export interface Species {
  key: string;
  name: string;
  scientific: string;
  image?: string;
  station: string;
  ph: string;
  temp: string;
  oxygen: string;
  ammonia: string;
}

// Species with dedicated trained station models (RF + LSTM forecasters
// and per-station realism classifiers — trained on real pond data).
export const SPECIES: Species[] = [
  {
    key: 'murrel', name: 'Murrel', scientific: 'Channa striata',
    station: 'Station 1', ph: '6.5–8.0', temp: '24–32°C',
    oxygen: '4–9 mg/L', ammonia: '≤ 0.5',
  },
  {
    key: 'catla', name: 'Catla', scientific: 'Catla catla',
    station: 'Station 2', ph: '7.0–8.5', temp: '25–32°C',
    oxygen: '5–12 mg/L', ammonia: '≤ 0.3',
  },
  {
    key: 'mudcrab', name: 'Mud Crab', scientific: 'Scylla spp.',
    image: '/species/Mud Crab.png', station: 'Station 4',
    ph: '7.0–8.4', temp: '25–32°C', oxygen: '4–8 mg/L', ammonia: '≤ 0.4',
  },
];

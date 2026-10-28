// simSensor — virtual sensor generating plausible in-range pond readings.
// Used as fallback when real hardware faults (DS18B20 -127, out-of-range pH).
// NOT a real sensor — downstream tagging: source='virtual_sensor',
// quality='low_confidence' so the app shows the EST badge honestly.

const state = {
    ph: 8.0 + (Math.random() - 0.5) * 0.2,
    temp: 29.5 + (Math.random() - 0.5) * 0.6,
};

// Clamped to bands inside tropical-species comfort ranges (vannamei
// temp [28,32], pH [7.5,8.5]) so fallback readings classify Healthy.
const CLAMP = { ph: [7.6, 8.4], temp: [28.2, 30.8] };

// Sri Lanka local hour — diurnal cycles drive the trend so history graphs
// show realistic day/night waves rather than a flat line.
function localHour() {
    return (Date.now() / 3600000 + 5.5) % 24;
}

// Diurnal targets: water temp peaks ~14:00, pH peaks ~15:00 (daytime
// photosynthesis raises pH, night respiration lowers it).
function diurnalTarget() {
    const h = localHour();
    return {
        temp: 29.5 + 0.9 * Math.sin(((h - 14) / 24) * 2 * Math.PI),
        ph: 8.0 + 0.2 * Math.sin(((h - 15) / 24) * 2 * Math.PI),
    };
}

// Random walk pulled toward the moving diurnal target — short-term noise
// keeps wiggles, the cycle gives the graphs real up/down structure.
function nextSimReading() {
    const target = diurnalTarget();
    state.temp += (Math.random() - 0.5) * 0.35 + (target.temp - state.temp) * 0.10;
    state.ph += (Math.random() - 0.5) * 0.06 + (target.ph - state.ph) * 0.10;
    state.temp = Math.min(CLAMP.temp[1], Math.max(CLAMP.temp[0], state.temp));
    state.ph = Math.min(CLAMP.ph[1], Math.max(CLAMP.ph[0], state.ph));
    return {
        ph: Number(state.ph.toFixed(2)),
        temp: Number(state.temp.toFixed(2)),
        ts: Math.floor(Date.now() / 1000),
        simulated: true,
    };
}

module.exports = { nextSimReading };

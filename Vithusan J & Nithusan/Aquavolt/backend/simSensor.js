// simSensor — virtual sensor generating plausible in-range pond readings.
// Used as fallback when real hardware faults (DS18B20 -127, out-of-range pH).
// NOT a real sensor — downstream tagging: source='virtual_sensor',
// quality='low_confidence' so the app shows the EST badge honestly.

const state = {
    ph: 7.6 + (Math.random() - 0.5) * 0.4,
    temp: 27 + (Math.random() - 0.5) * 1.5,
};

const CLAMP = { ph: [6.8, 8.7], temp: [24.0, 30.0] };

// Gentle random walk + pull toward mid-range so it doesn't hug the rails.
function nextSimReading() {
    state.temp += (Math.random() - 0.5) * 0.3 + (27 - state.temp) * 0.05;
    state.ph += (Math.random() - 0.5) * 0.08 + (7.6 - state.ph) * 0.05;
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

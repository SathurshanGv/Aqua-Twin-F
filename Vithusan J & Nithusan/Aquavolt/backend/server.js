require('dotenv').config();
const mqtt = require('mqtt');
const { spawn } = require('child_process');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { syncReading } = require('./syncToAquaTwin');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { 
    cors: { 
        origin: '*',
        methods: ["GET", "POST"]
    } 
});

// ThingSpeak MQTT Credentials
const mqttOptions = {
    clientId: 'GDEdGygEPSsWGicNHjIIDyM',
    username: 'GDEdGygEPSsWGicNHjIIDyM',
    password: 'LAyIuHYm7F/ghrsqw9w1yoMi',
    host: 'mqtt3.thingspeak.com',
    protocol: 'mqtt',
    port: 1883
};

const channelID = '3448610';
const client = mqtt.connect(mqttOptions);

client.on('connect', () => {
    console.log('Connected to ThingSpeak MQTT!');
    // Subscribe to the channel feed
    client.subscribe(`channels/${channelID}/subscribe`, (err) => {
        if (!err) console.log('Subscribed to live sensor data.');
    });
});

client.on('message', (topic, message) => {
    const payload = message.toString();
    console.log(`Live Data Received: ${payload}`);
    
    try {
        const data = JSON.parse(payload); 
        // ThingSpeak fields typically come as strings, parsing as float
        const currentTemp = parseFloat(data.field1); 
        const currentPh = parseFloat(data.field2);

        if (isNaN(currentTemp) || isNaN(currentPh)) return;

        // Run the Python ML Model
        const pythonProcess = spawn('python', ['predict.py', currentTemp, currentPh]);
        let dataStr = '';

        pythonProcess.stdout.on('data', (mlData) => {
            dataStr += mlData.toString();
        });

        pythonProcess.on('close', (code) => {
            if (code === 0) {
                try {
                    const prediction = JSON.parse(dataStr);
                    // Broadcast combined real-time hardware data + ML prediction to Next.js
                    io.emit('sensor_update', {
                        temperature: currentTemp,
                        pH: currentPh,
                        predicted_do: prediction.predicted_do,
                        state: prediction.biological_state
                    });
                    // Push the reading to the Sathurshan V AquaTwin backend (DO % → mg/L)
                    syncReading({
                        temperature: currentTemp,
                        ph: currentPh,
                        doPercent: prediction.predicted_do,
                    });
                } catch (e) {
                    console.error("Failed to parse python output", dataStr);
                }
            }
        });
    } catch(e) {
        console.error("Error parsing MQTT payload", e);
    }
});

// Setup Manual Prediction API for the Next.js Frontend
app.post('/api/predict-manual', (req, res) => {
    const { temp, ph } = req.body;
    
    if (temp === undefined || ph === undefined) {
        return res.status(400).json({ error: "Missing temp or ph" });
    }

    const pythonProcess = spawn('python', ['predict.py', temp, ph]);
    let dataStr = '';

    pythonProcess.stdout.on('data', (mlData) => {
        dataStr += mlData.toString();
    });
    
    pythonProcess.stderr.on('data', (err) => {
        console.error(`Python Error: ${err}`);
    });

    pythonProcess.on('close', (code) => {
        if (code === 0) {
            try {
                const prediction = JSON.parse(dataStr);
                res.json(prediction);
                // Persist manual predictions to AquaTwin too (DO % → mg/L)
                syncReading({
                    temperature: temp,
                    ph: ph,
                    doPercent: prediction.predicted_do,
                });
            } catch (e) {
                res.status(500).json({ error: "Invalid JSON from python process", details: dataStr });
            }
        } else {
            res.status(500).json({ error: "Python process failed" });
        }
    });
});

server.listen(3001, () => {
    console.log('Backend listening on port 3001');
});

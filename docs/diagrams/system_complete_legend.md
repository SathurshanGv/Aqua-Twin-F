# system_complete.png — numbered flow legend

1. **ESP32 dual publish** — median-filtered pH + fault-checked temp leaves the
   edge every 20 s on TWO independent transports.
2. **Upstash live path** — Redis REST `pond:readings` is the ~1 s low-latency
   queue; ThingSpeak MQTT is the durable archive (51,841 rows).
3. **Gateway consumption** — Node BRPOPs Redis and polls ThingSpeak; the same
   reading schema enters both paths.
4. **Gates 1-9 then Gate 10** — rule gates produce accept/flag/reject; accepted
   readings are scored by `realism_checker.py` against the per-station RF
   classifier (95.4-98.4 % held-out accuracy).
5. **Virtual DO attach** — `predict.py` (Vithusan's RF) attaches DO% to every
   accepted reading; above 20 °C the tropical Henry-band fallback takes over.
6. **Sync contract** — reading + verdict + realism score + virtual DO + sensor
   health cross to aqua-twin-BE via POST /ingest + /ingest/health.
7. **Persist + broadcast** — Mongoose writes to MongoDB; Socket.IO fans out
   `sensor:update`, `sensor:health`, `readiness:update` to farm rooms.
8. **Live twin render** — the mobile app re-classifies species behaviour
   (`classifyBehavior`), repositions the tank creatures, extends charts, and
   refreshes readiness (throttled 5 min).
9. **Intelligence layer** — scenario / water-quality / fish-behavior predictors
   spawn Python; priority chain tropical-RF → station-LSTM → station-RF →
   physics rules; confidence degrades honestly.
10. **Advisory** — Gemini turns structured results into ordered action plans in
    the Advisor chat.

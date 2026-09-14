# IoT Report: ESP32 Edge Device for Low-Cost Aquaculture Water-Quality Sensing

**Sub-system:** Hardware & Data Pipeline (IoT Engineering component of the *Aquaculture Virtual Sensor & Behavior Simulator* project)
**Firmware target:** ESP32 (Arduino framework)
**Purpose of this document:** consolidated technical basis (architecture, calibration math, and code) for the IoT/hardware section of the group's IEEE paper.

> **⚠️ Security note before publishing:** the firmware listing you shared embeds live WiFi credentials, an MQTT client ID/username/password, and a ThingSpeak Write API Key directly in source code. **Do not paste these literal values into the paper, a public repo, or an appendix** — treat them as secrets. Below they are referred to only by role/placeholder (e.g. `<WIFI_PASSWORD>`), and the report includes a recommendation to move them to a non-committed config (Section 6).

---

## 1. Role in the System Architecture

Per the project blueprint, the ESP32 edge device is the first stage of the pipeline:

```
ESP32 (sensors) → MQTT Broker (ThingSpeak) → ML Engine (Virtual DO Regressor) → React Native UI
```

Its job is narrow and deliberate: **collect two low-cost proxy readings (Temperature, pH) and publish them** — it does not run any inference itself. This keeps the edge device cheap and simple, and pushes the DO estimation to the trained ML model described in the companion ML report.

---

## 2. Hardware Stack (Budget-Optimized)

| Component | Part | Approx. Cost | Interface |
|---|---|---|---|
| Microcontroller | ESP32 | — | WiFi + analog/digital I/O |
| Temperature sensor | DS18B20 (waterproof) | ~$3 USD | 1-Wire, GPIO 4 |
| pH sensor | Analog pH probe module (e.g., PH-4502C) | ~$15 USD | Analog, GPIO 35 (ADC) |

This combination replaces a $200+ RS485 Modbus DO probe with two sub-$20 sensors, with the DO value instead inferred by the ML model from Temperature and pH — the central cost-reduction argument for the paper's introduction.

---

## 3. pH Calibration: Two-Point Linear Calibration

### 3.1 Formula structure

```cpp
float estimated_pH = -5.70 * true_voltage + 21.34;
```

This is a linear calibration equation, $y = mx + c$:

| Symbol | Meaning | Value |
|---|---|---|
| $y$ | Estimated pH | (computed) |
| $x$ | `true_voltage` from the sensor (V) | (measured) |
| $m$ | Slope — sensor sensitivity | −5.70 |
| $c$ | Intercept — calibration offset | 21.34 |

The **negative slope** is expected physical behavior for this class of pH probe: as electrode output voltage increases, pH decreases.

### 3.2 Deriving the constants — Two-Point Calibration method

The standard procedure for deriving $(m, c)$ for a pH probe:

1. **Point 1 (neutral buffer):** immerse the probe in a pH 7.0 buffer solution; record the steady-state voltage $V_1$.
2. **Point 2 (acidic buffer):** immerse the probe in a pH 4.0 buffer solution; record the steady-state voltage $V_2$.
3. Compute the slope from the two coordinates $(V_1, 7.0)$ and $(V_2, 4.0)$:

$$m = \frac{pH_2 - pH_1}{V_2 - V_1} = \frac{4.0 - 7.0}{V_2 - V_1}$$

4. Substitute back to solve the intercept: $c = pH_1 - m \cdot V_1$.

Working backward from the constants actually used in the firmware ($m=-5.70$, $c=21.34$), the implied calibration voltages are:

- pH 7.0 buffer → $V_1 \approx 2.52\text{ V}$
- pH 4.0 buffer → $V_2 \approx 3.04\text{ V}$

which is consistent with commonly cited reference values for the PH-4502C module family.

**Methodological note for the paper:** these figures are the commonly quoted "typical" constants for this module, not necessarily the constants measured from *your team's specific probe unit*. Individual probes and even individual PH-4502C boards vary. For scientific rigor, the paper should state whether $(m,c)$ = (−5.70, 21.34) came from the team's own two-point calibration measurement (with your own recorded $V_1$, $V_2$) or was adopted as a manufacturer/typical default — and if the latter, flag it as a source of systematic error and a recommended item for future calibration work.

### 3.3 Voltage conditioning before the formula

```cpp
int rawValue = analogRead(pHSensorPin);          // 0–4095, 12-bit ADC
float esp_voltage = rawValue * (3.3 / 4095.0);    // convert ADC count to volts (0–3.3V ESP32 reference)
float true_voltage = esp_voltage * 2.0;           // undo the sensor module's onboard voltage divider/attenuation
```

The `×2.0` factor compensates for the analog front-end on the PH-4502C breakout (its output stage attenuates the raw electrode signal so it fits within a microcontroller's ADC input range); multiplying by 2 reconstructs the "true" electrode voltage the two-point calibration was performed against. This should be stated in the paper as sensor-conditioning circuitry compensation, not an arbitrary constant.

---

## 4. Temperature Sensing

```cpp
OneWire oneWire(tempSensorPin);
DallasTemperature sensors(&oneWire);
...
sensors.requestTemperatures();
float temperatureC = sensors.getTempCByIndex(0);
```

The DS18B20 communicates over the 1-Wire protocol (single data line, GPIO 4). It returns a digital, factory-calibrated temperature reading directly in °C — no analog conditioning or manual calibration equation is required, which is a useful contrast to draw against the pH sensor in the paper (digital/pre-calibrated vs. analog/field-calibrated sensing).

---

## 5. Connectivity: WiFi → MQTT (ThingSpeak)

### 5.1 WiFi bring-up

```cpp
WiFi.begin(ssid, password);
while (WiFi.status() != WL_CONNECTED) {
  delay(500);
  Serial.print(".");
}
```

Blocking connect loop with serial-monitor feedback — adequate for a lab/demo deployment; for a field deployment the paper could note this as a limitation (no reconnect timeout / fallback AP mode).

### 5.2 MQTT session and auto-reconnect

```cpp
client.setServer(mqttServer, mqttPort);   // mqtt3.thingspeak.com : 1883

void reconnect() {
  while (!client.connected()) {
    if (client.connect(mqttClientID, mqttUsername, mqttPassword)) {
      Serial.println("Connected to ThingSpeak MQTT!");
    } else {
      delay(5000);   // retry every 5s
    }
  }
}
```

This gives the device resilience to transient WiFi/broker drops — `reconnect()` is called at the top of every `loop()` iteration if the client is not currently connected, so the device will self-heal without a manual reset.

### 5.3 Publishing the payload

```cpp
String topicString = "channels/" + String(channelID) + "/publish";
String payload = "api_key=" + String(writeAPIKey)
                + "&field1=" + String(estimated_pH)
                + "&field2=" + String(temperatureC);
client.publish(topicString.c_str(), payload.c_str());
```

Data model: **field1 = pH, field2 = Temperature (°C)**, published as a ThingSpeak-formatted key/value string over MQTT to the channel-specific `channels/<channelID>/publish` topic. A 20-second delay between publishes is used specifically to respect ThingSpeak's free-tier rate limit (minimum ~15s between updates per channel).

**Gap relative to the project blueprint:** the blueprint's data contract specifies a richer JSON payload (`timestamp`, `tank_id`, `sensors.temperature_c`, `sensors.ph`, `context.hour_of_day`, `context.aerator_status`). The current firmware sends only a flat two-field ThingSpeak string with no timestamp, tank ID, hour-of-day, or aerator status. This is worth stating explicitly as a **current implementation gap** in the paper (i.e., "the present firmware implements a reduced two-field telemetry schema; the full JSON contract described in the system design, including aerator state and time-of-day context, is planned future work") rather than silently presenting the blueprint's richer schema as already implemented.

---

## 6. Security & Reliability Observations (for Limitations section)

1. **Hardcoded secrets:** WiFi SSID/password, MQTT client ID/username/password, and the ThingSpeak Write API Key are compiled directly into the firmware source. Recommended fix to mention as future work: move these to a `secrets.h` excluded from version control, or provision them via WiFiManager/BLE at first boot.
2. **Unencrypted MQTT:** the broker connection uses port 1883 (plaintext MQTT) rather than 8883 (MQTTS/TLS) — credentials and payloads are sent in the clear. Worth a sentence in Limitations/Future Work (e.g., "future revisions should adopt `WiFiClientSecure` with the broker's TLS port").
3. **No sensor-fault handling:** `sensors.getTempCByIndex(0)` and the analog pH read have no bounds/error checking (e.g., DS18B20 returns −127 °C on a disconnected/faulty probe); an unfiltered fault reading would currently be published as valid data.
4. **Blocking WiFi connect + fixed 20s duty cycle:** simple and adequate for a bench/demo unit; not yet resilient to long WiFi outages or optimized for battery-powered deployment.

---

## 7. Summary for the Paper

| Item | Value |
|---|---|
| MCU | ESP32 |
| Sensors | DS18B20 (temperature, digital, 1-Wire) + PH-4502C (pH, analog) |
| Total sensor cost | ~$18 USD (vs. $200+ for a physical DO probe) |
| Telemetry channel | MQTT over WiFi to ThingSpeak (`mqtt3.thingspeak.com:1883`) |
| Publish schema (current) | `field1=pH, field2=Temperature(°C)` |
| Publish schema (designed, not yet implemented) | JSON: timestamp, tank_id, temperature_c, ph, hour_of_day, aerator_status |
| Publish interval | 20 s (ThingSpeak rate-limit compliant) |
| pH calibration method | Two-point linear calibration, $pH = -5.70V + 21.34$ |
| Reliability features | MQTT auto-reconnect loop |
| Known gaps | hardcoded secrets, plaintext MQTT, no sensor-fault filtering, reduced telemetry schema vs. design spec |

---

## 8. Suggested Mapping to IEEE Paper Sections

| IEEE section | Source material in this report |
|---|---|
| III. Methodology → Hardware Design | §2 |
| III. Methodology → Sensor Calibration | §3 (two-point calibration derivation — good candidate for a paper equation/figure) |
| III. Methodology → Data Acquisition & Transmission | §4, §5 |
| IV. System Implementation | full firmware listing (place in appendix **with secrets redacted**) |
| V. Deployment / Discussion | §5.3 gap note (JSON schema vs. implemented schema) |
| VI. Limitations & Future Work | §6 |
| VII. Conclusion | §7 |

---

*Source: ESP32/Arduino firmware (WiFi + PubSubClient + OneWire/DallasTemperature), as provided. Pairs with `virtual_do_sensor_ml_report.md` for the ML sub-system.*

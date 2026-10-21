#include <WiFi.h>
#include <PubSubClient.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>

// --- WiFi Settings ---
const char* ssid = "iPhone (2)";
const char* password = "wifipassword";

// --- ThingSpeak MQTT Settings ---
const char* mqttServer = "mqtt3.thingspeak.com";
const int mqttPort = 1883;

const char* mqttClientID = "DgQmLTUqIw89HwwtCCcFChQ";
const char* mqttUsername = "DgQmLTUqIw89HwwtCCcFChQ";
const char* mqttPassword = "32x03tYaCtFu57aLn0XcT/Yf";

// --- Channel details ---
const char* channelID = "3497183";
const char* writeAPIKey = "JPQQZLPTLGBOBO08";

// --- Upstash Redis (instant queue path — backend BRPOPs in ~1s) ---
const char* UPSTASH_REST_URL = "https://quick-imp-95615.upstash.io";
const char* UPSTASH_TOKEN = "gQAAAAAAAXV_AAIgcDI2YjBkMjNmYzliNDU0MTVmOWY2ZTA5Mzc2ZDI5NDg1Yw";
const char* UPSTASH_QUEUE = "pond:readings";

// --- Hardware Settings ---
const int pHSensorPin = 35;
const int tempSensorPin = 4;    // DS18B20 data wire → GPIO 4 (4.7kΩ pull-up)

OneWire oneWire(tempSensorPin);
DallasTemperature tempSensor(&oneWire);

WiFiClient espClient;
PubSubClient client(espClient);
WiFiClientSecure secureClient;

/**
 * Median of 5 ADC reads — kills single-sample spikes at the source.
 * ~10ms apart so the reading stays "now".
 */
int readPHMedian(int pin) {
  int samples[5];
  for (int i = 0; i < 5; i++) {
    samples[i] = analogRead(pin);
    delay(10);
  }
  // insertion sort — 5 elements, trivial cost
  for (int i = 1; i < 5; i++) {
    int key = samples[i], j = i - 1;
    while (j >= 0 && samples[j] > key) {
      samples[j + 1] = samples[j];
      j--;
    }
    samples[j + 1] = key;
  }
  return samples[2];
}

/**
 * Read DS18B20 with fault retry. Returns true and sets `out` on success.
 * -127.0  = sensor disconnected / CRC fail
 *  85.0   = power-on default — conversion never ran
 */
bool readTemperature(float& out) {
  tempSensor.requestTemperatures();
  out = tempSensor.getTempCByIndex(0);
  if (out == -127.0 || out == 85.0) {
    delay(150);  // one retry — transient bus faults recover here
    tempSensor.requestTemperatures();
    out = tempSensor.getTempCByIndex(0);
    if (out == -127.0 || out == 85.0) return false;
  }
  return true;
}

void setup() {
  Serial.begin(115200);
  tempSensor.begin();

  Serial.print("Connecting to WiFi: ");
  Serial.println(ssid);
  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi connected!");

  // NTP — epoch timestamps for the Upstash queue payload
  configTime(19800, 0, "pool.ntp.org", "time.nist.gov"); // UTC+5:30
  secureClient.setInsecure(); // skip cert validation — ESP32 has no cert store

  client.setServer(mqttServer, mqttPort);
}

void reconnect() {
  while (!client.connected()) {
    Serial.print("Attempting MQTT connection...");

    if (client.connect(mqttClientID, mqttUsername, mqttPassword)) {
      Serial.println("Connected to ThingSpeak MQTT!");
    } else {
      Serial.print("Failed, rc=");
      Serial.print(client.state());
      Serial.println(" try again in 5 seconds");
      delay(5000);
    }
  }
}

/**
 * Push the reading to the Upstash queue — backend consumes in ~1s.
 * POST https://<host>/ with body ["RPUSH","pond:readings","{json}"]
 */
void publishToUpstash(float ph, float temp) {
  if (WiFi.status() != WL_CONNECTED) return;

  time_t now = time(nullptr);
  String reading = "{\"ph\":" + String(ph, 2) +
                   ",\"temp\":" + String(temp, 2) +
                   ",\"ts\":" + String((unsigned long)now) + "}";
  reading.replace("\"", "\\\"");  // escape for embedding inside the command array

  String body = "[\"RPUSH\",\"" + String(UPSTASH_QUEUE) + "\",\"" + reading + "\"]";

  HTTPClient https;
  https.begin(secureClient, String(UPSTASH_REST_URL));
  https.addHeader("Authorization", String("Bearer ") + UPSTASH_TOKEN);
  https.addHeader("Content-Type", "application/json");

  int code = https.POST(body);
  Serial.print("Upstash push: ");
  Serial.println(code == 200 ? "OK" : String("HTTP ") + String(code));
  https.end();
}

void loop() {
  if (!client.connected()) {
    reconnect();
  }
  client.loop();

  // ---- 1. Read pH Sensor (median of 5 — kills ADC spikes) ----
  int rawValue = readPHMedian(pHSensorPin);
  float esp_voltage = rawValue * (3.3 / 4095.0);
  float true_voltage = esp_voltage * 2.0;
  float estimated_pH = -5.70 * true_voltage + 21.34;

  // ---- 2. Read Temperature Sensor (fault-aware) ----
  float temperatureC;
  bool tempOk = readTemperature(temperatureC);

  Serial.print("Raw: ");
  Serial.print(rawValue);
  Serial.print(" | True Sensor Volts: ");
  Serial.print(true_voltage);
  Serial.print(" | Est pH: ");
  Serial.print(estimated_pH);
  if (tempOk) {
    Serial.print(" | Temp: ");
    Serial.print(temperatureC);
    Serial.println(" °C");
  } else {
    Serial.println(" | Temp: SENSOR FAULT");
  }

  // ---- 3. Sanity gate — don't publish impossible data ----
  if (!tempOk) {
    Serial.println("Skipping publish — temperature sensor fault.");
    delay(20000);
    return;
  }
  if (estimated_pH < 0 || estimated_pH > 14) {
    Serial.println("Skipping publish — pH out of range (sensor/calibration fault).");
    delay(20000);
    return;
  }

  // ---- 4. Publish both fields ----
  String topicString = "channels/" + String(channelID) + "/publish";
  String payload = "api_key=" + String(writeAPIKey)
                 + "&field1=" + String(estimated_pH, 2)
                 + "&field2=" + String(temperatureC, 2);

  Serial.print("Publishing to ThingSpeak... ");
  if (client.publish(topicString.c_str(), payload.c_str())) {
    Serial.println("Success!");
  } else {
    Serial.println("Failed.");
  }

  // Instant path: also push to the Upstash queue (backend picks it up ~1s)
  publishToUpstash(estimated_pH, temperatureC);

  delay(20000);  // ThingSpeak free limit: 15s min between updates
}

// meow home — ESP32 smart house controller (runs in Wokwi)
//
// Listens on   meow/xayna7i/cmd/<device>    lamp, fairy, mode, target, season, feed
// Publishes    meow/xayna7i/state/<device>  lamp, fairy, mode, target, season, heat, cool,
//                                           temp, humidity (every 5 s), feed, online
//
// The board decides the heater and AC itself: it compares its own DHT22 reading with the
// target temperature the game sends, using a 0.5 °C dead-band so the relays don't flicker.
//
// Yellow LED GPIO 25 lamp · Pink LED GPIO 26 fairy lights · Red LED GPIO 27 heater relay
// Blue LED GPIO 14 AC relay · Servo GPIO 13 food feeder · DHT22 GPIO 15 temperature/humidity

#include <WiFi.h>
#include <PubSubClient.h>
#include <DHTesp.h>
#include <ESP32Servo.h>

const char* WIFI_SSID = "Wokwi-GUEST";
const char* WIFI_PASS = "";
const char* BROKER    = "broker.hivemq.com";
const int   PORT      = 1883;
const char* BASE      = "meow/xayna7i";

const int PIN_LAMP  = 25;
const int PIN_FAIRY = 26;
const int PIN_HEAT  = 27;
const int PIN_COOL  = 14;
const int PIN_SERVO = 13;
const int PIN_DHT   = 15;

const float DEADBAND = 0.5;

WiFiClient net;
PubSubClient mqtt(net);
DHTesp dht;
Servo feeder;

bool lamp = true, fairy = true, heating = false, cooling = false;
String mode = "auto", season = "spring";
float target = 22.0, temp = NAN, humidity = NAN;
unsigned long lastReading = 0;

String topic(const char* kind, const char* dev) { return String(BASE) + "/" + kind + "/" + dev; }

void publishState(const char* dev, const String& value, bool retain = true) {
  mqtt.publish(topic("state", dev).c_str(), value.c_str(), retain);
}

void applyOutputs() {
  digitalWrite(PIN_LAMP, lamp ? HIGH : LOW);
  digitalWrite(PIN_FAIRY, fairy ? HIGH : LOW);
  digitalWrite(PIN_HEAT, heating ? HIGH : LOW);
  digitalWrite(PIN_COOL, cooling ? HIGH : LOW);
}

// Same rule as decide() in js/state.js
void decideClimate() {
  if (isnan(temp)) return;
  bool h = heating, c = cooling;
  if (mode == "off") { h = false; c = false; }
  else {
    if (mode == "heat" || mode == "auto") {
      if (h && temp >= target) h = false;
      else if (!h && temp < target - DEADBAND) h = true;
    } else h = false;
    if (mode == "cool" || mode == "auto") {
      if (c && temp <= target) c = false;
      else if (!c && temp > target + DEADBAND) c = true;
    } else c = false;
    if (h && c) c = false;
  }
  if (h != heating || c != cooling) {
    heating = h; cooling = c;
    applyOutputs();
    publishState("heat", heating ? "on" : "off");
    publishState("cool", cooling ? "on" : "off");
    Serial.printf("climate: %s  heat=%d cool=%d  (%.1f°C, target %.1f°C)\n", mode.c_str(), heating, cooling, temp, target);
  }
}

void feed() {
  Serial.println("feeding Pearl: servo 0 -> 90 -> 0");
  for (int a = 0; a <= 90; a += 5) { feeder.write(a); delay(12); }
  delay(400);
  for (int a = 90; a >= 0; a -= 5) { feeder.write(a); delay(12); }
  publishState("feed", "done", false);
}

void onMessage(char* t, byte* payload, unsigned int len) {
  String msg; msg.reserve(len);
  for (unsigned int i = 0; i < len; i++) msg += (char)payload[i];
  String dev = String(t).substring(String(BASE).length() + 5); // after "<base>/cmd/"
  Serial.printf("<- %s = %s\n", dev.c_str(), msg.c_str());

  if (dev == "lamp")        { lamp = (msg == "on");  publishState("lamp", lamp ? "on" : "off"); }
  else if (dev == "fairy")  { fairy = (msg == "on"); publishState("fairy", fairy ? "on" : "off"); }
  else if (dev == "mode")   { if (msg == "off" || msg == "heat" || msg == "cool" || msg == "auto") { mode = msg; publishState("mode", mode); } }
  else if (dev == "target") { float v = msg.toFloat(); if (v >= 10 && v <= 35) { target = v; publishState("target", String(target, 1)); } }
  else if (dev == "season") { season = msg; publishState("season", season); }
  else if (dev == "feed")   { feed(); }
  applyOutputs();
  decideClimate();
}

void connectWiFi() {
  Serial.print("WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASS, 6);
  while (WiFi.status() != WL_CONNECTED) { delay(250); Serial.print("."); }
  Serial.println(" connected");
}

void connectMqtt() {
  while (!mqtt.connected()) {
    String id = "meow-esp32-" + String((uint32_t)ESP.getEfuseMac(), HEX);
    String will = topic("state", "online");
    Serial.print("MQTT... ");
    if (mqtt.connect(id.c_str(), will.c_str(), 0, true, "0")) {
      Serial.println("connected");
      publishState("online", "1");
      mqtt.subscribe(topic("cmd", "#").c_str());
      publishState("lamp", lamp ? "on" : "off");
      publishState("fairy", fairy ? "on" : "off");
      publishState("mode", mode);
      publishState("target", String(target, 1));
      publishState("heat", heating ? "on" : "off");
      publishState("cool", cooling ? "on" : "off");
    } else {
      Serial.printf("failed (%d), retrying\n", mqtt.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LAMP, OUTPUT); pinMode(PIN_FAIRY, OUTPUT);
  pinMode(PIN_HEAT, OUTPUT); pinMode(PIN_COOL, OUTPUT);
  applyOutputs();
  dht.setup(PIN_DHT, DHTesp::DHT22);
  feeder.attach(PIN_SERVO, 500, 2400);
  feeder.write(0);
  connectWiFi();
  mqtt.setServer(BROKER, PORT);
  mqtt.setCallback(onMessage);
  connectMqtt();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  if (!mqtt.connected()) connectMqtt();
  mqtt.loop();

  if (millis() - lastReading > 5000) {
    lastReading = millis();
    TempAndHumidity r = dht.getTempAndHumidity();
    if (dht.getStatus() == 0) {
      temp = r.temperature; humidity = r.humidity;
      publishState("temp", String(temp, 1), false);
      publishState("humidity", String(humidity, 1), false);
      decideClimate();
    }
  }
}

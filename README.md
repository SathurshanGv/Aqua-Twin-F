# Aqua Twin — Digital Twin Aquaculture Platform with IoT Integration and ML-Based Scenario Prediction

## Project Overview

This research project aims to develop an integrated digital twin aquaculture platform that combines real-time IoT sensor data ingestion, machine learning-based dissolved oxygen prediction, species-aware scenario forecasting, and an AI advisor into a single mobile application for pond managers and farmers.

The proposed system utilizes live sensor data from ThingSpeak IoT (temperature, pH) to predict dissolved oxygen levels using a Random Forest model, forwards the readings to a central backend for persistence and scenario analysis using LSTM/Random Forest models, and provides species-aware risk assessment, personalized advisory, and farm readiness scoring through a React Native mobile application. The system supports 16 aquaculture species across fish, shrimp, crab, and prawn categories.

## Research Objectives

1. Predict dissolved oxygen levels in aquaculture ponds using real-time IoT sensor data (temperature, pH).
2. Forecast pond water quality under hypothetical "what-if" scenarios using LSTM and Random Forest models.
3. Provide species-aware risk assessment for 16 aquaculture species with species-specific optimal ranges.
4. Deliver personalized aquaculture advice using Google Gemini AI integration.
5. Calculate and monitor farm readiness scores based on multi-parameter water quality metrics.
6. Enable pond managers to access all monitoring, prediction, and advisory tools through a single mobile application.

## System Components

### Component 1 — Real-Time IoT Sensor Data Ingestion & Dissolved Oxygen Prediction

**Purpose:** Subscribe to live ThingSpeak MQTT sensor feeds (temperature, pH), predict dissolved oxygen using a Random Forest regressor, and sync readings to the central backend with temperature-aware DO% → mg/L conversion.

**Technologies:**
- Node.js
- Express
- MQTT (mqtt3.thingspeak.com)
- Python (scikit-learn, joblib)
- Socket.IO
- ThingSpeak IoT Platform

**Dataset:**
- Production Cycle Data (Cycles 2, 3, 4, 5)
- Features used:
  - Temperature (°C)
  - pH
  - Temperature²
  - pH²
  - Temperature × pH
- Output:
  - Predicted Dissolved Oxygen (%)
  - Biological State (Healthy / Mild Stress / Critical)
- Source: Aquaculture production cycle sensor logs

**Model:**
- Random Forest Regressor (`virtual_do_regressor.pkl`)
- Trained on 4 production cycles of real pond sensor data

### Component 2 — ML-Based Scenario Prediction & Risk Assessment

**Purpose:** Predict future pond water quality under hypothetical "what-if" scenarios (feeding rate changes, aeration adjustments, stock density changes, temperature/turbidity offsets) using LSTM and Random Forest models with species-aware risk profiling.

**Technologies:**
- TypeScript
- Express
- MongoDB (Mongoose)
- Python (TensorFlow/Keras, scikit-learn)
- Socket.IO
- Redis

**Dataset:**
- Station-based pond sensor datasets (Station 1, 2, 3)
- Features used:
  - Temperature (°C)
  - pH
  - Dissolved Oxygen (mg/L)
  - Ammonia (mg/L)
  - Turbidity (NTU)
  - Nitrate (mg/L)
- Scenario adjustment inputs:
  - Feeding rate % change
  - Aeration hours change
  - Stock density % change
  - Temperature offset (°C)
  - Turbidity offset (NTU)
  - Duration (hours)
  - Species key
- Source: IoTPond / Pondsdata station datasets

**Models:**
- Per-station LSTM models (station1, station2, station3)
- Random Forest fallback model
- Rule-based fallback engine
- 16 species profiles with species-specific optimal ranges:
  - Fish: Tilapia, Catfish, Carp, Murrel, Catla, Seabass, Milkfish, Grouper, Snapper, Pearlspot
  - Shrimp: Whiteleg Shrimp (Vannamei), Black Tiger Shrimp (Monodon)
  - Crab: Mud Crab
  - Prawn: Giant Prawn (Scampi)
  - Composite: Multi-species

### Component 3 — Mobile Digital Twin Dashboard & AI Advisor

**Purpose:** Provide pond managers with a mobile application to view live pond data, run scenario predictions, receive AI-powered advice, monitor farm readiness, and track training session history.

**Inputs:**
- Live pond sensor data (temperature, pH, dissolved oxygen, ammonia, turbidity)
- Scenario adjustment parameters (feeding, aeration, density, temperature, turbidity)
- Advisor queries (natural language questions about pond health)
- Farm ID and Pond ID

**Outputs:**
- Live parameter cards with real-time updates
- Predicted water quality state under what-if scenarios
- Risk level (low / medium / high / critical)
- Confidence score
- Species-aware recommendations
- Projected effects on each parameter
- AI advisor responses with action items
- Farm readiness score with risk factor breakdown
- Training session history and statistics

**Technologies:**
- React Native (Expo)
- TypeScript
- Zustand (state management)
- React Navigation
- Socket.IO Client
- Axios
- NativeWind (Tailwind for React Native)
- react-native-chart-kit

## Methodology

IoT Sensor Data (ThingSpeak MQTT) ↓ Data Ingestion (MQTT Subscribe) ↓ Dissolved Oxygen Prediction (Random Forest) ↓ Unit Conversion (DO% → mg/L, temperature-aware) ↓ Backend Persistence (MongoDB) ↓ Real-Time WebSocket Broadcast (pond:update) ↓ Scenario ML Prediction (LSTM/RF) ↓ Species-Aware Risk Assessment ↓ AI Advisory (Google Gemini) ↓ Farm Readiness Scoring ↓ Mobile Dashboard Display (React Native)

## Technologies Used

- Node.js
- Express
- TypeScript
- Python
- TensorFlow / Keras (LSTM models)
- Scikit-learn (Random Forest, MLP)
- Joblib (model serialization)
- MongoDB / Mongoose
- Redis / ioredis
- MQTT (ThingSpeak)
- Socket.IO
- React Native (Expo)
- Next.js 16
- Zustand
- React Navigation
- Axios
- NativeWind / Tailwind CSS
- Google Gemini API
- Firebase Auth
- AWS S3 / SES / SQS
- Jupyter Notebook
- Git
- GitHub

## Current Progress

### Component 1 — Real-Time IoT Sensor Data Ingestion & DO Prediction

**Completed**
- ThingSpeak MQTT Integration
- Random Forest DO Prediction Model Training
- Model Evaluation and Saving (`virtual_do_regressor.pkl`)
- Socket.IO Real-Time Broadcast
- Manual Prediction API (`POST /api/predict-manual`)
- DO% → mg/L Temperature-Aware Conversion Module
- Backend Sync Module (`syncToAquaTwin.js`)
- Integration with Central Backend (`POST /api/v1/ingest`)
- Environment Configuration (dotenv)

**In Progress**
- Model Retraining with Expanded Dataset
- Multi-Sensor Support (ammonia, turbidity probes)

**Planned**
- Edge Deployment on IoT Gateway
- Automated Model Retraining Pipeline

### Component 2 — ML-Based Scenario Prediction & Risk Assessment

**Completed**
- Per-Station LSTM Model Training (station1, station2, station3)
- Random Forest Fallback Model
- Rule-Based Fallback Engine
- 16 Species Profiles with Species-Specific Optimal Ranges
- Scenario Adjustment Support (feeding, aeration, density, temp, turbidity)
- Risk Level Classification (low / medium / high / critical)
- Confidence Scoring
- Projected Effects Calculation
- Species-Aware Recommendations Generation
- MongoDB Persistence
- WebSocket Real-Time Updates (pond:update, farm:alert)
- Public API Endpoints for Integration
- Mock Mode for Development Without Dependencies
- Backend TypeScript Build Verification

**In Progress**
- Model Deployment Preparation
- Additional Station Profiles
- Expanded Training Datasets

**Planned**
- Automated Risk Alert Notifications (SMS/Email)
- Historical Trend Analysis Module
- Multi-Pond Concurrent Prediction

### Component 3 — Mobile Digital Twin Dashboard & AI Advisor

**Completed**
- React Native Mobile App Architecture
- Bottom Tab Navigation (Dashboard, Scenario, Advisor, Progress, Readiness, Profile)
- Real-Time Pond Data Display (Socket.IO integration)
- Live Parameter Cards (pH, Temperature, DO, Ammonia, Nitrate, Turbidity)
- Trend Charts (Temperature, Dissolved Oxygen)
- Health Banner with Readiness Score
- What-If Scenario Screen with 13 Species Selector
- Scenario Prediction Result Display (risk, confidence, recommendation, projected effects)
- Local Fallback Simulation Engine (rule-based)
- AI Advisor Screen (Gemini integration)
- Farm Readiness Screen (score circle, metric breakdown, risk factors)
- Training Progress Screen (session history, statistics)
- Authentication Bypass for Development
- Public Route Integration (all services switched to public endpoints)
- Farm/Pond ID Alignment with IoT Bridge
- Species-Aware Risk Thresholds in Mobile App

**In Progress**
- Authentication System (MongoDB JWT)
- User Profile Management
- Push Notification Integration

**Planned**
- Offline Mode with Local Caching
- Multi-Farm / Multi-Pond Switching
- Pond Image Upload and Disease Detection
- Advanced Data Visualization Dashboard

<img width="2752" height="1536" alt="Gemini_Generated_Image_kffhbtkffhbtkffh" src="https://github.com/user-attachments/assets/f94a4324-dfbd-4542-b44d-cda9156dd9ef" />


## Repository Structure

```
Aqua Twin/
│
├── README.md
│
├── Sathurshan V/                          # Backend + Mobile App (ML & Prediction)
│   │
│   ├── aqua-twin-BE/                     # Backend Server (TypeScript/Express)
│   │   │
│   │   ├── src/
│   │   │   ├── config/
│   │   │   │   ├── env.ts                 # Environment validation
│   │   │   │   └── database.ts            # MongoDB connection
│   │   │   ├── controllers/
│   │   │   │   ├── advisorController.ts
│   │   │   │   ├── pondController.ts
│   │   │   │   ├── readinessController.ts
│   │   │   │   ├── scenarioController.ts
│   │   │   │   └── trainingSessionController.ts
│   │   │   ├── routes/
│   │   │   │   ├── advisorRoutes.ts
│   │   │   │   ├── ingestRoutes.ts        # Public IoT ingest endpoint
│   │   │   │   ├── pondRoutes.ts
│   │   │   │   ├── readinessRoutes.ts
│   │   │   │   ├── scenarioRoutes.ts
│   │   │   │   └── trainingRoutes.ts
│   │   │   ├── services/
│   │   │   │   ├── pondService.ts
│   │   │   │   ├── scenarioService.ts
│   │   │   │   ├── geminiService.ts
│   │   │   │   ├── readinessService.ts
│   │   │   │   └── websocketService.ts
│   │   │   ├── integrations/
│   │   │   │   └── pythonBridge.ts        # Python ML process bridge
│   │   │   ├── utils/
│   │   │   │   └── mockMode.ts            # Mock mode utilities
│   │   │   └── server.ts
│   │   │
│   │   ├── ml_models/
│   │   │   ├── scenario_predictor.py     # LSTM/RF + 16 species profiles
│   │   │   ├── water_quality_predictor.py
│   │   │   └── fish_behavior_predictor.py
│   │   │
│   │   └── .env.example
│   │
│   └── aqua-twin-FE/                     # Mobile App (React Native/Expo)
│       │
│       ├── src/
│       │   ├── screens/
│       │   │   ├── DashboardScreen.tsx    # Live pond data + health banner
│       │   │   ├── ScenarioScreen.tsx    # What-if prediction + 13 species
│       │   │   ├── AdvisorScreen.tsx     # Gemini AI advisor
│       │   │   ├── ReadinessScreen.tsx    # Farm readiness score
│       │   │   ├── ProgressScreen.tsx    # Training history
│       │   │   └── AuthScreen.tsx
│       │   ├── services/
│       │   │   ├── api.ts                # Scenario prediction API
│       │   │   ├── pondService.ts
│       │   │   ├── scenarioService.ts
│       │   │   ├── geminiService.ts
│       │   │   ├── readinessScoreService.ts
│       │   │   ├── trainingSessionService.ts
│       │   │   └── websocketService.ts
│       │   ├── constants/
│       │   │   ├── species.ts            # 16 species profiles
│       │   │   └── thresholds.ts         # Risk assessment thresholds
│       │   ├── hooks/
│       │   │   ├── useRealTimePond.ts    # Socket.IO live data hook
│       │   │   ├── useFarmReadiness.ts
│       │   │   └── useAuthListener.ts
│       │   ├── store/
│       │   │   ├── usePondStore.ts
│       │   │   ├── useScenarioStore.ts
│       │   │   ├── useAdvisorStore.ts
│       │   │   ├── useReadinessStore.ts
│       │   │   └── useTrainingStore.ts
│       │   └── navigation/
│       │       ├── AppNavigator.tsx
│       │       └── TabNavigator.tsx
│       │
│       ├── App.tsx
│       └── .env
│
└── Vithusan J & Nithusan/                # IoT Ingestion + Web Dashboard
    │
    └── Aquavolt/
        │
        ├── backend/                      # IoT Backend (Node.js/Express)
        │   ├── server.js                  # MQTT listener + DO prediction
        │   ├── predict.py                 # Random Forest DO regressor
        │   ├── virtual_do_regressor.pkl   # Trained RF model
        │   ├── doConversion.js            # DO% ↔ mg/L conversion
        │   ├── syncToAquaTwin.js          # HTTP bridge to aqua-twin-BE
        │   └── .env.example
        │
        └── frontend/                      # Web Dashboard (Next.js)
            ├── src/
            │   ├── components/
            │   │   ├── Dashboard.tsx       # Main dashboard
            │   │   ├── AdvancedTank.tsx    # Animated tank visualization
            │   │   └── speciesConfig.ts    # 10 species configs
            │   └── lib/
            │       ├── api.ts             # API client
            │       ├── apiConfig.ts        # Centralized API config
            │       ├── doConversion.ts    # DO conversion helpers
            │       ├── mockData.ts        # Mock data for dev
            │       └── types.ts            # Shared types
            └── .env.local.example
```

## Authors

Sathurshan V — [IT22275042]  
Vithusan J — [IT22321404]  
Nithusan — [IT22069818]
]

SLIIT Final Year Research Project

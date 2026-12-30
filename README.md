<div align="center">
  <img src="./assets/images/logo-glow.png" alt="4AM Cardiology Logo" width="130" />
# 🫀 HealthAI Capstone FA26 — Patient Mobile App
### **4AM Cardiology Clinic • Smart Patient Companion**

<p>
  <img src="https://img.shields.io/badge/Expo-SDK%2058-005284?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/React%20Native-0.88.1-0E68A8?style=for-the-badge&logo=react&logoColor=white" alt="React Native 0.88" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Platform-Android%20%7C%20iOS-0F9D58?style=for-the-badge&logo=android&logoColor=white" alt="Android & iOS" />
  <img src="https://img.shields.io/badge/Tests-6%2F6%20Passing-16A34A?style=for-the-badge&logo=node.js&logoColor=white" alt="Tests Passing" />
</p>

<p>
  Mobile application for cardiology clinic patients — supporting online appointment booking, PayOS/VietQR prepayment, electronic medical records (EMR) viewing, personal allergy &amp; medical history tracking, and local 1-hour appointment reminders.
</p>

</div>

---

## ✨ Key Features

| Module | Highlights |
| --- | --- |
| 🔐 **Auth & Session Security** | Email/password login, 6-digit OTP registration, reset password, `expo-secure-store` persistence, 25s timeout & automatic `401` logout. |
| 🏠 **Home & Records Hub (2×2)** | Upcoming appointment hero card, cardiologist directory with one-tap booking deep link, plus quick access to **Consents**, **Invoices**, **Allergies**, and **Medical History**. |
| 📅 **Booking & Reschedule** | Local timezone-safe date picker (`DD-MM-YYYY`), real-time free slots, passed-slot protection, `409` auto-refresh, and follow-up rescheduling. |
| 💳 **PayOS & VietQR Prepayment** | Live QR payment with 10-min countdown, one-tap **Copy** for account number & transfer content (`expo-clipboard`), status polling & transfer proof upload. |
| 🩺 **EMR Results & Prescriptions** | Separate views for **E-Prescriptions (PDF)** and **Paraclinical Results** covering **Blood Lab**, **ECG**, **X-Ray**, and **Echocardiogram (Echo)** with abnormal flags. |
| 🔔 **Notifications & Reminders** | Full-page Notifications (**All / Unread**) + offline-safe local push notifications (`expo-notifications`) reminding patients **1 hour before** appointments. |
| 🪪 **Patient Profile Linking** | Create, edit, and verify-link existing hospital records using **CCCD + Phone Number** matching. |

---

## 🔄 Patient App Flow

```mermaid
flowchart LR
    A[🔐 Login / OTP] --> B[🏠 Home Dashboard]
    B --> C[📅 Book & PayOS/VietQR]
    B --> D[🩺 Results: Lab / ECG / X-Ray / Echo & Rx]
    B --> E[🗂️ Records Hub: Consents / Invoices / Allergies / History]
    B --> F[🔔 Notifications & 1h Local Reminder]
    B --> G[👤 Profile & Security]
```

---

## 🎨 Brand Palette — 4AM Cardiology

| Token | Hex | Preview | Usage |
| --- | --- | --- | --- |
| `Primary` | `#005284` | ![#005284](https://placehold.co/18x18/005284/005284.png) | Primary buttons, active tab, headers |
| `Primary Light` | `#0E68A8` | ![#0E68A8](https://placehold.co/18x18/0E68A8/0E68A8.png) | Gradients, secondary highlights |
| `Primary Soft` | `#E6F1FC` | ![#E6F1FC](https://placehold.co/18x18/E6F1FC/E6F1FC.png) | Soft badges, icon containers |
| `Surface` | `#F7F9FF` | ![#F7F9FF](https://placehold.co/18x18/F7F9FF/F7F9FF.png) | App background canvas |
| `Success` | `#0F9D58` | ![#0F9D58](https://placehold.co/18x18/0F9D58/0F9D58.png) | Completed / Paid / Verified states |

---

## 🛠️ Tech Stack

<p>
  <img src="https://img.shields.io/badge/Expo%20Router-File--Based-000020?style=flat-square&logo=expo&logoColor=white" />
  <img src="https://img.shields.io/badge/Reanimated-v4-5A45FF?style=flat-square" />
  <img src="https://img.shields.io/badge/SecureStore-Token%20Vault-005284?style=flat-square" />
  <img src="https://img.shields.io/badge/Expo%20Notifications-Local%201h%20Reminder-0F9D58?style=flat-square" />
  <img src="https://img.shields.io/badge/PayOS%20%2B%20VietQR-Prepayment-D97706?style=flat-square" />
  <img src="https://img.shields.io/badge/Node%20Test%20Runner-Zero--Dep%20Unit%20Tests-339933?style=flat-square&logo=node.js&logoColor=white" />
</p>

---

## 📂 Project Structure

```text
HealthAI-Capstone-FA26/
├── app.json                       # Expo & native plugin config
├── eas.json                       # EAS Build profiles (development / preview APK / production)
├── src/
│   ├── app/                       # Expo Router screens (index, appointments, results, notifications, account, auth)
│   ├── components/                # UI modules (auth, appointments, patient, results, ui, app-tabs)
│   ├── constants/theme.ts         # Shared BrandColors (#005284) & spacing tokens
│   ├── context/auth-context.tsx   # Auth state, SecureStore persistence & 401 auto-logout
│   ├── services/                  # REST API clients & 1-hour local reminder scheduler
│   └── utils/clinical-pure.ts     # Pure date, slot, allergy & diagnostic helpers
└── tests/
    └── pure-logic.test.mjs        # Automated unit tests (node --test)
```

---

## ⚙️ Environment Configuration

> [!NOTE]
> Create a `.env` file in the project root before running locally. Production & preview APK builds read their environment variables from `eas.json`.

```env
EXPO_PUBLIC_API_URL=https://<your-backend-host>/api/v1
EXPO_PUBLIC_UPLOAD_BASE_URL=https://<your-storage-host>/storage/v1/object/public/capstone

# Static VietQR fallback configuration
EXPO_PUBLIC_VIETQR_BANK_BIN=970407
EXPO_PUBLIC_VIETQR_ACCOUNT_NUMBER=<bank-account-number>
EXPO_PUBLIC_VIETQR_ACCOUNT_NAME=<ACCOUNT HOLDER NAME>
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** `>= 22.6` • **npm** `>= 10`
- Android Studio / Emulator, Xcode Simulator, or a physical device with an Expo Development/Preview build

### Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Start Expo dev server
npx expo start

# Or launch directly
npm run android
npm run ios
```

---

## ✅ Quality Checks & Testing

```bash
# TypeScript strict check
npx tsc --noEmit

# Automated unit tests (validation, DMY <-> ISO, slots, ECG/X-Ray/Echo/Lab, allergies, 1h reminders)
npm test

# Lint
npm run lint
```

---

## 📦 EAS Build

> [!TIP]
> Whenever native modules (`expo-notifications`, `expo-clipboard`, `expo-secure-store`) are added or updated, rebuild the Android APK / development client once.

```bash
# Internal Android APK (Preview)
eas build --platform android --profile preview

# Development Client
eas build --platform android --profile development

# Production Release
eas build --platform android --profile production
```

---

<div align="center">
  <sub>Built for <b>SEP490 • HealthAI Capstone FA26</b> — 4AM Cardiology Clinic</sub>
</div>

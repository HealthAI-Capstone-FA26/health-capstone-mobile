# HealthAI Capstone FA26 — Patient Mobile App (4AM Cardiology Clinic)

Mobile application for cardiology clinic patients built with **Expo (React Native)** and **TypeScript**. The app connects directly to the HealthAI Capstone backend API to support online appointment booking, PayOS/VietQR prepayment, electronic medical records (EMR) viewing, personal allergy & medical history tracking, and local 1-hour appointment reminders.

---

## Key Features

- **Authentication & Session Security**
  - Email/password login, registration with 6-digit email OTP verification, and forgot/reset password flow.
  - Persistent sessions stored securely via `expo-secure-store` (with Remember Me toggle), 25-second request timeout, automatic `401` session logout, and password change modal.
- **Home Dashboard & Patient Records Hub**
  - Upcoming appointment summary card, active cardiologist directory with one-tap deep linking to booking, and a 2×2 **Patient Records Hub**:
    - **Medical Consents:** View policy type, active/expired status, start/end dates, and witness/signer info.
    - **Invoices & Payments:** View billing history and open invoice PDFs inline in the browser.
    - **Allergies:** View, add, and update grouped allergies (`[DRUG]`, `[FOOD]`, `[ENVIRONMENT]`, `[OTHER]`).
    - **Medical History:** View, add, and update chronic conditions, surgeries, cardiac procedures, family history, and risk factors.
- **Appointment Booking, Prepayment & Rescheduling**
  - Select cardiologist, local timezone-safe dates, and real-time free slots (with passed-slot disabling and `409` conflict auto-refresh).
  - Integrated **PayOS** online checkout + **VietQR** fallback with countdown timer, one-tap copy for bank account number & transfer description (`expo-clipboard`), payment status polling, and transfer proof upload.
  - Reschedule follow-up appointments and cancel unpaid/pending bookings.
- **Clinical Results & E-Prescriptions**
  - Dedicated screens for **Prescriptions** (medication details + PDF export) and **Paraclinical Results** covering **Blood Lab**, **ECG**, **X-Ray**, and **Echocardiogram (Echo)** with abnormal value highlighting.
- **Notifications & 1-Hour Local Reminders**
  - Full-page Notifications center with **All / Unread** tabs and mark-as-read actions.
  - Local scheduled notifications (`expo-notifications`) automatically remind patients **1 hour before** confirmed/pending appointments even when the app is closed or the screen is locked.
- **Personal Medical Profile Management**
  - Create, update, and link existing hospital patient records using verified CCCD + phone number matching.

---

## Tech Stack

| Category | Technology |
| --- | --- |
| Framework | Expo SDK 58 (`~58.1.1`), React Native `0.88.1`, React `19.3.0` |
| Language | TypeScript (`~6.0.3`) |
| Navigation | Expo Router (`~58.0.34`, file-based routing) |
| Animations & UI | `react-native-reanimated` 4, `expo-image`, `@expo/vector-icons`, 4AM Cardiology theme (`#005284`) |
| Device & Native | `expo-secure-store`, `expo-notifications`, `expo-clipboard`, `expo-web-browser`, `expo-image-picker` |
| Testing | Built-in Node.js test runner (`node --experimental-strip-types --test`) |
| Build & Delivery | EAS Build (`eas.json` — `development`, `preview` APK, `production`) |

---

## Project Structure

```text
HealthAI-Capstone-FA26/
├── app.json                       # Expo app & native plugin configuration
├── eas.json                       # EAS build profiles (development / preview APK / production)
├── src/
│   ├── app/                       # Expo Router screens
│   │   ├── _layout.tsx            # Root layout, providers & notification tap handler
│   │   ├── index.tsx              # Home dashboard & 2x2 Patient Records Hub
│   │   ├── appointments.tsx       # My Appointments & New Booking flow
│   │   ├── results.tsx            # Prescriptions & Diagnostic Results (Lab, ECG, X-Ray, Echo)
│   │   ├── notifications.tsx      # Notifications center (All / Unread)
│   │   ├── account.tsx            # Account settings, profile & security
│   │   └── auth.tsx               # Auth route wrapper
│   ├── components/
│   │   ├── app-tabs.tsx           # Centralized auth gate & custom floating bottom tab bar
│   │   ├── auth/                  # Login / Register / OTP / Reset Password screen
│   │   ├── appointments/          # PrepayPaymentPanel & RescheduleAppointmentModal
│   │   ├── patient/               # LinkPatientModal, PatientFormModal, PatientRecordsModal, patient-utils
│   │   ├── results/               # EncounterSelectorBar, ResultCards, results-utils
│   │   └── ui/                    # SuccessModal (success & danger confirmation dialogs)
│   ├── constants/
│   │   └── theme.ts               # Shared BrandColors (#005284) & spacing tokens
│   ├── context/
│   │   └── auth-context.tsx       # Auth state, SecureStore persistence & 401 auto-logout
│   ├── services/                  # REST API clients & local reminder scheduler
│   └── utils/
│       └── clinical-pure.ts       # Pure date/slot/allergy/diagnostic helper functions
└── tests/
    └── pure-logic.test.mjs        # Automated unit tests for pure validation & clinical logic
```

---

## Environment Configuration

Create a `.env` file in the project root before running the app:

```env
EXPO_PUBLIC_API_URL=https://<your-backend-host>/api/v1
EXPO_PUBLIC_UPLOAD_BASE_URL=https://<your-storage-host>/storage/v1/object/public/capstone

# Static VietQR fallback configuration
EXPO_PUBLIC_VIETQR_BANK_BIN=970407
EXPO_PUBLIC_VIETQR_ACCOUNT_NUMBER=<bank-account-number>
EXPO_PUBLIC_VIETQR_ACCOUNT_NAME=<ACCOUNT HOLDER NAME>
```

---

## Getting Started

### Prerequisites

- **Node.js** `>= 22.6` (required for `npm test` native TypeScript stripping)
- **npm** `>= 10`
- Android Studio / Android Emulator, Xcode Simulator, or a physical device with a development/preview build

### Installation & Local Development

```bash
# 1. Install dependencies
npm install

# 2. Start Metro bundler
npx expo start

# Or launch directly on a platform
npm run android
npm run ios
```

---

## Scripts & Quality Checks

```bash
# Type-check the entire project
npx tsc --noEmit

# Run automated unit tests (date conversion, patient validation, slot checks, allergy parser, reminder timing)
npm test

# Run ESLint
npm run lint
```

---

## Building with EAS

```bash
# Internal Android APK (uses preview env in eas.json)
eas build --platform android --profile preview

# Development client build (required when adding/updating native modules)
eas build --platform android --profile development

# Production build
eas build --platform android --profile production
```

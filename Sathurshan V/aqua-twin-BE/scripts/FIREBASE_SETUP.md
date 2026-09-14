# Firebase Setup Guide for AquaTwin Trainer

## 1. Create a Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **"Add project"**
3. Name it: `aqua-twin-trainer` (or any unique name)
4. Enable **Google Analytics** (optional but recommended)
5. Wait for project creation to finish

---

## 2. Enable Firestore Database

1. In Firebase Console sidebar, click **Build > Firestore Database**
2. Click **"Create database"**
3. Choose **"Start in production mode"** (or test mode for now — you can change rules later)
4. Select a region close to you (e.g., `asia-south1` for India/Sri Lanka, or `us-central`)
5. Click **Enable**

### Firestore Security Rules (for development)
Go to **Firestore Database > Rules** tab and paste this temporarily:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null || true; // <-- REMOVE '|| true' IN PRODUCTION
    }
  }
}
```

**Remember:** Remove `|| true` before deploying. Use proper auth checks in production.

---

## 3. Get Your Service Account Key (for Admin SDK)

1. In Firebase Console, click the **gear icon** (⚙️) next to **Project Overview** → **Project settings**
2. Go to the **Service accounts** tab
3. Click **"Generate new private key"**
4. A JSON file will download (e.g., `aqua-twin-trainer-firebase-adminsdk-xxx.json`)
5. **Move this file into your project:**
   ```
   aqua-twin-BE/
   └── serviceAccountKey.json    <-- put it here
   ```
6. **Never commit this file to git.** It is already in `.gitignore`.

---

## 4. Create Environment Variables

In `aqua-twin-BE/`, create or update `.env`:

```env
# Firebase
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY_PATH=./serviceAccountKey.json

# Optional: if using Realtime Database instead of Firestore
FIREBASE_DATABASE_URL=https://your-project-id-default-rtdb.firebaseio.com/
```

**Find your Project ID:** It's shown in the top-left of Firebase Console, or in the downloaded JSON file under `"project_id"`.

---

## 5. Install Dependencies (already done)

`firebase-admin` is already in `package.json`. If you need to reinstall:

```bash
npm install
```

---

## 6. Upload Seed Data

Run the seed upload script:

```bash
npx ts-node scripts/upload_seed_to_firestore.ts
```

Or if built:

```bash
npm run build
node dist/scripts/upload_seed_to_firestore.js
```

---

## 7. Verify in Firebase Console

1. Go to **Firestore Database > Data** tab
2. You should see collections:
   - `pondReadings` — 1000 documents
   - `fishHealthThresholds` — 1 document
   - `scenarioTemplates` — 5 documents

---

## Next Steps

- **Frontend:** Use `firebase` (client SDK) in React Native to read from Firestore
- **Rules:** Lock down Firestore rules before production
- **Indexes:** If you query by `pondId` + `timestamp`, create a composite index when prompted

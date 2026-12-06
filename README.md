# District Soccer Stats & Standings (Offline-First PWA)

An offline-first Progressive Web App (PWA) for district middle/high school soccer leagues — featuring League Standings, Boys & Girls school teams, quick score reporting, a half-field interactive Soccer Field live stat tracker, automatic playing-time & goalkeeper tracking, team records, and a privacy-safe public stats portal.

- **Firebase Project:** `menifee-soccer-app` (`https://console.firebase.google.com/project/menifee-soccer-app/overview`)
- **Local Testing:** Even when Firebase is connected in `.env.local`, click **🧪 Launch Local Demo** on the Login page (or visit `/?demo=1`) anytime to test with preloaded local Menifee District data without touching production Firestore. Click **Live Firebase →** in the header to switch back.

---

## 1. One-Time Firebase Console Setup (2 Minutes)

Open the [Firebase Console for `menifee-soccer-app`](https://console.firebase.google.com/project/menifee-soccer-app/overview):

### A. Create Cloud Firestore Database & Publish Rules
1. In the left sidebar, click **Build → Firestore Database → Create database**.
2. Choose **Standard edition**, location **`us-west2` (Los Angeles)** (or nearest US region), and start in **Production mode**.
3. Deploy the hardened security rules from your terminal:
   ```bash
   cd /Users/robertcross/Desktop/soccer-stats-app
   npx -y firebase-tools@latest deploy --only firestore:rules --project menifee-soccer-app --non-interactive
   ```

### B. Set Up Google Sign-In & Sideline Manager Access Codes
1. In the left sidebar, click **Build → Authentication → Get started**.
2. Open the **Sign-in method** tab:
   - Click **Google → Enable**, set **Project support email** (`ddprophoto@gmail.com`), and click **Save**.
   - Click **Anonymous → Enable** and click **Save** *(powers Coach-generated Sideline Manager Access Codes so student managers can sign in on sideline devices without needing a Google account)*.
3. Open **Authentication → Settings → Authorized domains** and add:
   - `localhost` *(already present)*
   - `soccer-stats-app.vercel.app` *(your Vercel project domain)*
   - `soccer.crosstechnow.com` *(your custom domain, once connected)*

---

## 2. Deploy to Vercel + Configure Resend Emails

1. Push this repo to GitHub (e.g. `https://github.com/mrcrossmaths/soccer-stats-app`), then import it in **Vercel → Add New Project**.
2. Add these **Environment Variables** in **Vercel → Project Settings → Environment Variables** (Production + Preview):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN` = `menifee-soccer-app.firebaseapp.com`
   - `VITE_FIREBASE_PROJECT_ID` = `menifee-soccer-app`
   - `VITE_FIREBASE_STORAGE_BUCKET` = `menifee-soccer-app.firebasestorage.app`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID` = `242378332090`
   - `VITE_FIREBASE_APP_ID` = `1:242378332090:web:3d9c8be5c2c12eaf516f83`
   - `VITE_CUSTOM_AUTH_DOMAINS` = `soccer.crosstechnow.com,menifee-soccer.crosstechnow.com`
   - `VITE_SUPER_ADMIN_EMAILS` = `ddprophoto@gmail.com`
3. **Resend Automated Invite Emails (Now or Later):**
   - Add `RESEND_API_KEY` (your Resend API key) and `RESEND_FROM` (e.g. `District Soccer Stats <invites@crosstechnow.com>`) in Vercel Environment Variables and redeploy.
   - Until `RESEND_API_KEY` is added, creating an invite automatically copies the invite link AND shows a 1-click **📧 Open Gmail Draft** button so invites still work immediately.
4. *(Optional)* Add your custom domain `soccer.crosstechnow.com` in **Vercel → Domains** (the same-origin `/__/auth/*` proxy in `vercel.json` is already pre-configured for iOS Safari & PWA Google Sign-In!).

---

## 3. Local Development Commands

```bash
npm install
npm run dev      # Connects to menifee-soccer-app (or click "Launch Local Demo" / open /?demo=1)
npm run lint     # oxlint
npm run build    # Production build + Workbox PWA service worker
```

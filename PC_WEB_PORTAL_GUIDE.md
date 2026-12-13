# Sentinel Safe — Real-Time PC Website Guide (Zero GitHub)

You do **not** need GitHub or any coding tools to run **Sentinel Safe** on a PC browser with real-time sync to your Android app.

The easiest way takes **about 2 minutes** using **Netlify Drop** (free instant HTTPS link like `https://sentinelsafe-ehs.netlify.app`), and you can connect your own `.com` domain (such as `www.sentinelsafe.com`) anytime later.

---

## Launch in 4 Simple Steps (No GitHub Required)

### Step 1: Open the Built-In Setup Wizard in Your Android App
1. Open **Sentinel Safe** as the Super Admin (`rhsingh411@gmail.com`).
2. Go to **Team & Access → Shareable PC Web Portal**.
3. Tap **Launch PC Website (No GitHub)**.

### Step 2: Copy Your Firebase Web App Config (One-Time)
1. Tap **Open Firebase Project Settings** inside the wizard (opens project `gen-lang-client-0924256818`).
2. Scroll down to **Your apps**. If you don't see a Web app (`</>`), click **Add app → Web**, enter `Sentinel Safe PC`, and click **Register app**.
3. Copy the entire `const firebaseConfig = { ... };` block as-is and paste it into Step 1 of the wizard.
4. Tap **Export Pre-Configured Website ZIP** — the app builds `SentinelSafe_PC_Website.zip` with your Firebase connection already wired in, and lets you send it to your PC via WhatsApp, Gmail, or Google Drive.

### Step 3: Drag & Drop onto Netlify (Free Instant Link)
1. On your PC, open **[https://app.netlify.com/drop](https://app.netlify.com/drop)** (sign in free with Google — no GitHub needed).
   - *Updating an existing site?* Open your existing site in Netlify → **Deploys** tab and drag the new ZIP onto the **"Drag and drop your site output folder here"** box to update your same URL in place.
2. You can drop **any** of these three onto Netlify and it will open directly at `/` with zero "Page not found" errors:
   - **`SentinelSafe_PC_Website.zip`** exported from Android **Team & Access** *(Best: already pre-configured with your Firebase connection for the whole team)*.
   - The extracted **`web-portal`** folder from this project.
   - Even the **full project ZIP** downloaded from AI Studio *(root Netlify routing serves only the PC Web Portal at `/` and force-blocks all Android project files with HTTP 404)*.
3. Within seconds, Netlify publishes your site and gives you a live HTTPS URL (for example `https://sentinelsafe-site.netlify.app`).
   - *Tip:* In Netlify **Site configuration → Change site name**, you can rename the free link to something clean like `https://sentinelsafe-ehs.netlify.app`.

### Step 4: Authorize Your Domain & Share With Your Team
1. In the Android wizard, tap **Authorize Domain in Firebase** (opens **Authentication → Settings → Authorized domains**).
2. Click **Add domain** and enter your live Netlify domain (e.g., `sentinelsafe-ehs.netlify.app`).
3. Paste your full `https://...` URL into Step 4 of the wizard and tap **Save & Share Live URL With Team**.
4. Your entire approved team can now open that URL on any PC browser, sign in with their same Google account, and edit, upload, and download records in real time.

---

## Upgrading Later to a Custom `.com` Domain (e.g., `www.sentinelsafe.com`)

Whenever you are ready for a custom `.com` address:
1. **Register an available `.com` domain** (such as `sentinelsafe-ehs.com` or `sentinelsafe.in`) inside **Netlify Domains**, Cloudflare Registrar, or GoDaddy.
2. Open your live site in **Netlify → Domain management → Add a domain** and enter your `.com` address. Netlify configures free HTTPS/SSL automatically.
3. Add your new `.com` domain (both `yourdomain.com` and `www.yourdomain.com`) under **Firebase Console → Authentication → Settings → Authorized domains**.
4. Update the URL in Android **Team & Access → Shareable PC Web Portal** to `https://www.yourdomain.com` and tap **Save**.

---

## Optional: GitHub Pages Auto-Deploy (For Developers)
If you ever push this repository to GitHub, `.github/workflows/deploy-web-portal.yml` is already included: add `FIREBASE_WEB_CONFIG_JSON` as a repository secret, enable **Settings → Pages → Source: GitHub Actions**, and authorize `<username>.github.io` in Firebase Authentication.

# Sentinel Safe — Zero-Coding GitHub APK Publishing Guide

Repository: **`https://github.com/rhsingh114/Sentinel-Safe`**

You do **not** need to write code, install Android Studio, or upload APK files manually. Every time you push Sentinel Safe from AI Studio to GitHub, GitHub Actions automatically builds and publishes **`SentinelSafe.apk`**.

---

## Step 1: Enable Write Permission Once on GitHub (10 Seconds)

1. Open `https://github.com/rhsingh114/Sentinel-Safe/settings/actions`
2. Scroll down to **Workflow permissions**
3. Select **Read and write permissions** and click **Save**

## Step 2: Push Your App from AI Studio

1. In **Google AI Studio**, open the top-right menu and click **Push to GitHub**.
2. Push to **`rhsingh114/Sentinel-Safe`** (keep the repository **Public** so anyone with the link can download `SentinelSafe.apk`).

---

## Step 3: Wait for the Green Checkmark (2–4 Minutes)

1. Open your Actions page:
   `https://github.com/rhsingh114/Sentinel-Safe/actions`
2. Click **Publish SentinelSafe.apk** and wait for the **green checkmark**.
3. Once green, your APK is live on the Releases page:
   `https://github.com/rhsingh114/Sentinel-Safe/releases`

> **Note:** Until the first green build finishes, the direct download link shows 404. Once green, the link works permanently. Even before checking Releases, each run also attaches a backup **`SentinelSafe-APK`** download right inside the Actions run page.
> **Manual 1-Click Rebuild:** Open `https://github.com/rhsingh114/Sentinel-Safe/actions/workflows/publish-apk.yml` and click **Run workflow**.

---

## Step 3: Copy Your Permanent Direct Download Link

Copy and share this exact link anywhere (WhatsApp, email, QR code):

```text
https://github.com/rhsingh114/Sentinel-Safe/releases/latest/download/SentinelSafe.apk
```

---

## Step 4: Connect In-App Live Update Alerts (Copy & Paste)

1. Open **Sentinel Safe** on your phone signed in as **Super-Admin**.
2. Open the side menu → **Site Profile & Security** → scroll to the **App Updates** card.
3. Paste your permanent GitHub link into **Update Link**:
   ```text
   https://github.com/rhsingh114/Sentinel-Safe/releases/latest/download/SentinelSafe.apk
   ```
4. Enter the new version number and release notes, then tap **Publish Update**.
5. Installed phones will display the live update banner pointing straight to your latest `SentinelSafe.apk`.

---

## Step 5 (Recommended Once): Keep Google Sign-In & Smooth Upgrades Working

AI Studio strips `debug.keystore.base64` when pushing to GitHub, so the workflow automatically generates a fallback keystore so your build never fails. However, for **Google Sign-In** and **in-place APK upgrades** to work seamlessly across every future build, save a consistent keystore once in GitHub Secrets:

### Option A — Reuse Your AI Studio Key (Easiest, Matches Existing Firebase SHA-1)
1. In AI Studio's file explorer, open `debug.keystore.base64` and copy all the text inside.
2. On GitHub, open `https://github.com/rhsingh114/Sentinel-Safe/settings/secrets/actions` → **New repository secret**:
   - **Name:** `DEBUG_KEYSTORE_BASE64`
   - **Secret:** *(paste the text you copied)*
3. Click **Add secret**, then re-run **Publish SentinelSafe.apk**. Google Sign-In and in-place updates will now match AI Studio automatically!

### Option B — Custom Production Upload Key (For Play Store / Long-Term Release)
Add these 3 secrets at `https://github.com/rhsingh114/Sentinel-Safe/settings/secrets/actions`:
- `RELEASE_KEYSTORE_BASE64` — Base64 text of your `my-upload-key.jks` file (alias `upload`)
- `STORE_PASSWORD` — Your keystore password
- `KEY_PASSWORD` — Your key password

Then add the **Signing SHA-1** shown in your GitHub Release notes to your Android app in **Firebase Console → Project Settings** so Google Sign-In works with your release key.

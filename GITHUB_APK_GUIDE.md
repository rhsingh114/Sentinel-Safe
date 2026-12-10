# Sentinel Safe — Zero-Coding GitHub APK Publishing Guide

You do **not** need to write code, install Android Studio, or upload APK files manually. Every time you push Sentinel Safe to GitHub, GitHub automatically builds and publishes **`SentinelSafe.apk`** for you.

---

## Step 1: Push Your App to a Public GitHub Repository

1. In **Google AI Studio**, open the top-right menu (Settings / Export) and click **Push to GitHub**.
2. Sign in to GitHub if asked, choose a repository name (for example: `sentinel-safe`), and make sure visibility is set to **Public** so anyone with the link can download the APK.
3. Click **Push**.

---

## Step 2: Wait for the Green Checkmark (3–5 Minutes)

1. Open your repository on `github.com`.
2. Click the **Actions** tab at the top of the page.
3. You will see a workflow named **Publish SentinelSafe.apk** running automatically.
4. Once it shows a **green checkmark**, click **Releases** on the right side of your repo—**`SentinelSafe.apk`** is live!

> **Tip (Manual 1-Click Publish):** You can also republish anytime from GitHub by opening **Actions → Publish SentinelSafe.apk → Run workflow** (with optional custom "What's New" notes).

---

## Step 3: Copy Your Permanent Direct Download Link

Replace `YOUR-USERNAME` and `YOUR-REPO` with your actual GitHub username and repository name:

```text
https://github.com/YOUR-USERNAME/YOUR-REPO/releases/latest/download/SentinelSafe.apk
```

- Anyone who taps this link on Android downloads **`SentinelSafe.apk`** directly (just like `cleanyourtv.apk`).
- You **never** need to change this link—each new push automatically replaces `SentinelSafe.apk` under `latest`.
- The **Download SentinelSafe.apk** button in your repo's `README.md` already uses this link automatically.

---

## Step 4: Connect In-App Live Update Alerts (Copy & Paste)

Sentinel Safe already has a built-in live update banner for installed users:

1. Open **Sentinel Safe** on your phone signed in as **Super-Admin**.
2. Open the side menu → **Site Profile & Security** → scroll to the **App Updates** card.
3. Paste your permanent GitHub link into the **Update Link** field:
   `https://github.com/YOUR-USERNAME/YOUR-REPO/releases/latest/download/SentinelSafe.apk`
4. Enter the new version number and release notes, then tap **Publish Update**.
5. Installed phones will show the live update banner and open your `SentinelSafe.apk` download directly when tapped.

---

## Step 5 (Optional Later): Upgrade to a Private Release Signing Key

By default, the workflow builds using your project's existing AI Studio signing key so **Google Sign-In works immediately with zero setup**.

If you later create a private Android release keystore (`my-upload-key.jks` with alias `upload`) for Google Play or production signing:

1. In your GitHub repo, go to **Settings → Secrets and variables → Actions → New repository secret**.
2. Add these 3 secrets:
   - `RELEASE_KEYSTORE_BASE64` — Base64 text of your `.jks` keystore file
   - `STORE_PASSWORD` — Your keystore password
   - `KEY_PASSWORD` — Your `upload` key password
3. Add your new release keystore's **SHA-1** and **SHA-256** fingerprints to your Android app in **Firebase Console → Project Settings** so Google Sign-In continues working.
4. Push again (or click **Run workflow**)—GitHub Actions will automatically detect the 3 secrets and publish a signed release `SentinelSafe.apk`.

---

## Public Repo Security Checklist

- Keep `.env`, private passwords, and private `.jks` keystores **out** of GitHub (never upload them directly into repo folders—only use GitHub **Secrets**).
- Your users' EHS records live in Firebase Firestore and remain protected by Firebase Authentication and Firestore Security Rules, even when the GitHub repo is Public.

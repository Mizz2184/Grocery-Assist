# Shop Assist — Android app

This folder turns the Shop Assist website into an Android app you can publish on Google Play.
It uses **Capacitor 8** (the same tool will build the iOS app later).

## How it works

The app is a native Android shell that opens your live website
(`https://shop-assist.vercel.app`) full-screen. Your Next.js API routes (store search,
translation, barcode lookup, family invites) keep running on Vercel, so:

- **Website changes appear in the app instantly** — no new Play Store release needed.
- You only rebuild the app when you change something in this `mobile/` folder.
- The app needs an internet connection. If it can't reach the site it shows a branded
  "Can't reach Shop Assist / Reintentar" screen (`www/offline.html`) and retries automatically.

What's already set up:

| Feature | How |
|---|---|
| Barcode scanner | Camera permission added; Android asks the first time the scanner opens |
| Android back button | Goes back a page; exits the app on the first screen (`@capacitor/app`) |
| Status bar / notch | Content stays below the status bar on Android 15–16 (Capacitor SystemBars) |
| Links to store websites | Open in the phone's browser, not inside the app |
| Google sign-in, reset-password and invitation emails | Return into the app via App Links — **needs step 6** |
| Icon, themed icon, splash screen | Forest-green bag icon, light `#F6F7F9` splash (`android/app/src/main/res`) |
| Play Store graphics & listing | `store-listing/play-icon-512.png`, `store-listing/feature-graphic-1024x500.png`, `store-listing/PLAY-STORE-LISTING.md` |
| Compliance pages & security | `/privacy`, `/terms`, `/delete-account`, in-app account deletion, dev/admin routes locked in production |
| Google Play target API | Targets Android 16 (API 36), which Play requires for new apps |

**App ID:** `com.paynecomputervision.shopassist`. This becomes permanent once you upload to
Play. To change it, edit `appId` in `capacitor.config.json` **before** your first upload,
then delete the `android` folder and run `npx cap add android` again (you'd need to redo the
icon/manifest changes, so decide now).

---

## 1. Check the website address

The app opens `https://shop-assist.vercel.app` (the address already in your
`src/lib/emailService.ts`). If your live site is somewhere else, change it in these 4 places:

1. `mobile/capacitor.config.json` → `server.url`
2. `mobile/www/offline.html` → `APP_URL`
3. `mobile/www/index.html` → the `location.replace(...)` URL
4. `mobile/android/app/src/main/AndroidManifest.xml` → `android:host`

Then run `npx cap sync android` (step 3).

## 2. Install the tools (one time)

- **Node.js 22+** — https://nodejs.org
- **Android Studio** (latest version) — https://developer.android.com/studio.
  On first launch let it install the Android SDK. It includes the Java 21 that Capacitor 8 needs.

## 3. Run it on your phone

Open a terminal in the `mobile` folder:

```bash
npm install
npx cap sync android
npx cap open android
```

Android Studio opens the project. Wait for "Gradle sync" to finish (first time takes a few minutes).

- **Real phone:** on the phone, Settings → About phone → tap *Build number* 7 times →
  Developer options → turn on *USB debugging*. Plug it in, pick it in the device list, press ▶ Run.
- **Emulator:** Device Manager → Create device (e.g. Pixel 8, Android 16) → ▶ Run.

Test: log in with email/password, search products, add to list, open the barcode scanner
(allow the camera), press the back button, turn on airplane mode to see the offline screen.

## 4. Build the release file for Google Play (.aab)

In Android Studio: **Build → Generate Signed App Bundle or APK → Android App Bundle**.

1. *Key store path* → **Create new…** Save it somewhere safe **outside** this project
   (e.g. `Documents/keys/shop-assist-upload.jks`). Fill in passwords and your name.
2. Choose the **release** build variant → Create.
3. The file appears at `mobile/android/app/release/app-release.aab`.

> ⚠️ Back up the `.jks` file and its passwords (password manager + a second copy).
> Play uses it to recognise your updates. The `.gitignore` here keeps it out of git.

**Every new upload** needs a higher `versionCode` in `android/app/build.gradle`
(1 → 2 → 3…). Update `versionName` ("1.0.0" → "1.0.1") as the version users see.

## 5. Set up Google Play Console

1. Create a developer account at https://play.google.com/console ($25 one-time, ID verification).
2. **Create app** → name "Shop Assist", App, Free.
3. **Store listing:** short + full description, the icon and feature graphic from
   `store-listing/`, and at least 2 phone screenshots (take them on your phone or emulator).
4. **App content** (left menu → Policy → App content). Each item must be completed:
   - **Privacy policy URL** — required. Your site has none yet; add a `/privacy` page.
   - **Data safety** — you collect email/name (account), shopping lists and family members
     (stored in Supabase). The camera is only used for scanning, nothing is uploaded.
   - **Account deletion** — required because users can register. See "Before you submit".
   - Content rating questionnaire, target audience (18+ or 13+ is simplest), ads (none).
5. **App signing:** keep the default "Google Play App Signing".

## 6. Turn on App Links (Google sign-in inside the app)

Email/password login works in the app right away. **Google sign-in** opens Chrome (Google
blocks sign-in inside apps), and needs this step so Chrome sends the user back into the app:

1. Play Console → your app → **Test and release → App integrity → App signing**.
   Copy the **SHA-256 certificate fingerprint** of the *App signing key*.
   (For testing a build you install from Android Studio, also add the SHA-256 of your
   upload key — same page, "Upload key certificate".)
2. Paste it into `public/.well-known/assetlinks.json` in the web project
   (replace `REPLACE_WITH_SHA256_…`; you can list more than one fingerprint).
3. Deploy the website. Check that
   `https://shop-assist.vercel.app/.well-known/assetlinks.json` loads.
4. In Supabase → Authentication → URL Configuration, make sure
   `https://shop-assist.vercel.app/auth/callback` and `/reset-password` are in the redirect list.

Links that open in the app: `/auth/callback`, `/reset-password`, `/family/invitations/…`,
`/shared-list/…`. All other links to the site still open in the browser.

## 7. Testing track → production

New personal Play accounts must run a **closed test with at least 12 testers who stay
opted-in for 14 days in a row** before you can apply for production.

1. **Test and release → Testing → Closed testing** → Create track → upload the `.aab`.
2. Add testers' Gmail addresses, send them the opt-in link, and ask them to keep the app
   installed and open it now and then for the full 14 days.
3. After 14 days: **Apply for production**, answer the questions, then create a production
   release with the same `.aab` (or a newer one with a higher `versionCode`).

---

## Before you submit — final checklist

Website compliance items already built into the Next.js app (deploy to Vercel so they go live):

1. **Account deletion (built):** In-app `Profile → Delete my account` and public `https://shop-assist.vercel.app/delete-account`, backed by `POST /api/account/delete`. **Required:** set `SUPABASE_SERVICE_ROLE_KEY` in Vercel environment variables so Supabase Auth deletion runs on the server.
2. **Privacy policy & Terms (built):** `/privacy` and `/terms` (bilingual EN/ES).
3. **Developer/admin routes locked (built):** `src/middleware.ts` blocks `/setup-db`, `/fix-database`, `/test-invitation`, `/admin/*`, `/auth/fix-auth`, `/api/admin/*`, `/api/setup-db`, and `/api/update-schema` in production.

## Updating the app later

- **Website change** → deploy to Vercel as usual. Done.
- **App change** (icon, permissions, plugins, this folder) → `npx cap sync android`,
  bump `versionCode`, build a new `.aab`, upload it to Play.

## Coming later: iOS

On a Mac with Xcode: `npm install @capacitor/ios && npx cap add ios && npx cap open ios`.
Apple reviews "website in an app" submissions more strictly than Google (guideline 4.2), so
plan one or two native touches for iOS, e.g. a native barcode scanner or push notifications
for shared-list updates.

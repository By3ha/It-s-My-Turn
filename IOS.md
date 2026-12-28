# It’s My Turn — iPhone & iPad app

The web game is wrapped as a native iOS app with [Capacitor](https://capacitorjs.com). The game itself is the same files as the website; the app adds native **Sign in with Google** and **Sign in with Apple**, an app icon, a launch screen and everything the App Store asks for.

| | |
|---|---|
| Bundle ID | `com.by3ha.itsmyturn` |
| Minimum iOS | 16.0, iPhone and iPad |
| Version | 1.2 (build 6) |
| Already done in this repo | Xcode project (`ios/`), app icon, launch screen, Sign in with Apple entitlement, “no encryption” export answer, Google URL type, account deletion in the app, solo play and open online games for up to 20 players (no host, no code), game chat (16+ check, rules filter, report/hide/delete, deleted when the game ends), privacy policy (`privacy.html`), practice-only disclaimer |

## What you need

- A **Mac** with **Xcode 16.3 or newer** (from the Mac App Store).
- **Node.js 24 or newer** — <https://nodejs.org> (the Capacitor tools need it).
- An **Apple Developer Program** membership — <https://developer.apple.com/programs/>.
- The **Firebase project** from [SETUP.md](SETUP.md), steps 1–3 done, so `firebase-config.js` has your web keys. The app signs in with the same Firebase project as the website.

## 1. Get the code on your Mac

```bash
git clone https://github.com/By3ha/It-s-My-Turn.git
```

```bash
cd It-s-My-Turn
```

```bash
npm install
```

## 2. Turn on Google and Apple in Firebase

Firebase console → **Authentication → Sign-in method**:

- **Google** — should already be on from SETUP.md.
- **Apple** — click *Add new provider → Apple*, switch it on and **Save**. For an iPhone/iPad app nothing else is needed on that screen (the *Services ID* and key fields are only for Apple sign-in on websites and Android).

## 3. Add the iOS app to Firebase

1. Firebase console → gear icon → **Project settings → Your apps → Add app → iOS** (the Apple icon).
2. **Apple bundle ID:** `com.by3ha.itsmyturn` — it must match exactly. Nickname: `It’s My Turn iOS`. Click **Register app**.
3. Click **Download GoogleService-Info.plist** and save it into the project at **`ios/App/App/GoogleService-Info.plist`**.
4. Skip the rest of Firebase’s wizard (the SDK and the startup code are already in the project).

Download the file *after* Google sign-in is switched on, so it contains the Google client ID.

## 4. Build the web part into the app

```bash
npm run ios:sync
```

This copies the game into the app, updates the native plugins, and reads `GoogleService-Info.plist` to set the Google sign-in URL scheme in `Info.plist`. It should end with `Google sign-in URL scheme set to com.googleusercontent.apps…`.

Run it again whenever you change the game’s files.

## 5. Open it in Xcode

```bash
npm run ios:open
```

The first time, Xcode downloads the Firebase and Google Sign-In packages (bottom-left progress bar); wait for it to finish. Then:

1. **Add the Firebase file to the app.** In the left sidebar, right-click the yellow **App** folder (inside the blue *App* project) → **Add Files to “App”…** → choose `ios/App/App/GoogleService-Info.plist`. Make sure **Add to targets: App** is ticked, then **Add**.
2. **Signing.** Click the blue **App** project → target **App** → **Signing & Capabilities**. Tick **Automatically manage signing** and pick your **Team**.
3. Check that **Sign in with Apple** is listed under the capabilities. If it isn’t, click **+ Capability** and add it.

## 6. Try it

Pick an iPhone simulator (or your own iPhone, plugged in) at the top of Xcode and press **▶ Run**. Check that:

- **Play as a guest** works and the game runs.
- **Continue with Apple** and **Continue with Google** open the native sheets and sign you in.
- **Email** sign-in and sign-up work.
- The name menu at the top right has **Delete account**, and it removes the account (Firebase console → Authentication → Users).

Sign in with Apple works best on a real device; on a simulator, sign in to an Apple Account in the simulator’s Settings first.

## 7. Create the app in App Store Connect

<https://appstoreconnect.apple.com> → **Apps → + → New App**:

- **Platform:** iOS · **Name:** It’s My Turn (if the name is taken, try something like *It’s My Turn: Trivia*) · **Primary language:** English
- **Bundle ID:** `com.by3ha.itsmyturn` (it appears after the first time Xcode signs the app; if not, add it at developer.apple.com → Identifiers)
- **SKU:** `its-my-turn`

Then fill in the app’s page:

- **Category:** Games → Trivia (secondary: Education).
- **Description, subtitle and keywords:** the README’s *What it is* and *Topics* sections are a good starting point.
- **Privacy Policy URL:** the website’s `privacy.html`. With GitHub Pages switched on for this repository (Settings → Pages → Deploy from branch → `main`), that is `https://by3ha.github.io/It-s-My-Turn/privacy.html`.
- **App Privacy** (the data questionnaire):
  - Data collected: **Contact Info → Email Address** and **Name**, **Identifiers → User ID**, and **User Content → Other User Content** (game chat messages).
  - For each: used for **App Functionality**, **linked to the user**, **not used for tracking**.
  - No other data types (no ads, analytics, location or purchases).
- **Age rating:** answer *None* to the content questions, and **Yes** to *User-Generated Content* and *Messaging and Chat*. The chat rules say players must be 16 or older, so if App Store Connect calculates a lower rating, raise it to **16+** (App Store Connect lets you choose a higher age rating than the calculated one).
- **Screenshots:** iPhone **6.9″** (1320 × 2868) and iPad **13″** (2064 × 2752). Run the largest *Pro Max* iPhone simulator and the *iPad Pro 13-inch* simulator and press **⌘S** to save screenshots. (To skip iPad, change *Supported Destinations* in Xcode to iPhone only before uploading.)
- **App Review notes:** “No account is needed: tap *Play as a guest*. Sign-in (email, Google or Apple) is optional. Accounts can be deleted from the name menu at the top right → Delete account. To play: pick a topic, then tap *Play solo*, or *Play together* to join an open online game (no host and no code). To try online play, tap *Play together* on two devices: the second joins the first one’s game, which starts 30 seconds later or when a player taps *Start now* (up to 20 players a game). Each online game has its own chat (bubble at the top), deleted when the game ends: before chatting, players confirm they are 16 or older and agree to the rules (no sexual talk, no abuse, nothing offensive); messages with sexual, abusive or offensive words are not sent, and the server rejects the worst words too; every message has ⋯ → Report (saved for the developer to review) and Hide (blocks that player on the device); players can delete their own messages, and deleting an account deletes its messages. UAE law, RTA and DHA questions are practice material, with a disclaimer on the setup screen.”

## 8. Upload and submit

1. In Xcode, choose **Any iOS Device (arm64)** as the destination.
2. **Product → Archive**. When the Organizer opens, click **Distribute App → App Store Connect → Upload**.
3. After a few minutes the build appears in App Store Connect (and in **TestFlight**, where you can install it on your phone first).
4. On the app’s version page, choose the build under **Build**, then **Add for Review → Submit**.

## Looking after the chat

App Review expects reports to be acted on (guideline 1.2). Every few days open the Firebase console → **Firestore Database → Data**:

- **reports** lists reported messages (message text, the sender’s `uid`, who reported it).
- Chats belong to online games: **rooms → (game id) → chat**. They are deleted when the game ends, and the last player to leave deletes the game. A game everyone walked away from is hidden after 12 hours and deleted the next time one of its players opens the app. (On the paid Blaze plan you can also add a Firestore TTL policy on the `expiresAt` field of the `rooms` and `chat` collection groups, so Firebase deletes leftovers by itself.) To remove a message sooner, find it there and delete the document.
- To ban a player, go to **Authentication → Users**, search for their `uid` and **Disable** the account — they can no longer sign in or post.

## Updating the app later

1. Change the game files (`index.html`, `script.js`, `questions.js`, …).
2. `npm run ios:sync`
3. In Xcode raise **Version** (e.g. 1.2) or **Build** (5, 6, …) under target App → General.
4. Archive and upload again (step 8).

## If something goes wrong

| Problem | Fix |
|---|---|
| `npx cap …` says it needs Node 24 | Install Node 24+ from nodejs.org and run `npm install` again. |
| Google sign-in closes straight away or crashes | `GoogleService-Info.plist` is missing from the App target, or `npm run ios:sync` didn’t set the URL scheme (check `Info.plist` → URL Types → it must start with `com.googleusercontent.apps.`). |
| “This sign-in method is switched off” | Turn the provider on in Firebase → Authentication → Sign-in method. |
| Apple sign-in error 1000 | The **Sign in with Apple** capability or your Team isn’t set (step 5). |
| Sign-in says the API key isn’t valid | If you restricted the web API key in Google Cloud, allow the app too, or remove the website restriction for that key. |
| Packages won’t resolve in Xcode | File → Packages → **Reset Package Caches**, then build again. |

## How it fits together

- `www/` is a copy of the website, made by `npm run build` (`scripts/build-www.mjs`). It isn’t committed; Xcode bundles it into the app.
- `capacitor.config.json` sets the app name, ID, launch screen and the sign-in plugin. `skipNativeAuth: true` means the native sheets only fetch Google/Apple tokens; the bundled Firebase JS SDK (`vendor/firebase/`) does the actual sign-in, exactly like the website.
- `auth.js` checks whether it’s running inside the app (`Capacitor.isNativePlatform()`) and then uses the native sheets for Google and Apple. On the web it uses the Google pop-up and doesn’t show the Apple button.
- Deleting an Apple account asks the person to confirm with Apple once more, so the app can revoke its Apple token as Apple requires.

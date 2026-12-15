# It’s My Turn — setup

The game works straight away for **guests**. To switch on **email & password** and **Google (Gmail)** sign-in, connect it to a free Firebase project (about 10 minutes). Then put it online so anyone can open it and install it like an app.

## 1. Create a Firebase project

1. Go to <https://console.firebase.google.com> and sign in with your Google account.
2. Click **Create a project**, give it a name (for example `its-my-turn`), and finish the steps. Google Analytics is optional; you can switch it off.

The free **Spark** plan is enough.

## 2. Turn on the sign-in methods

In your project: **Build → Authentication → Get started → Sign-in method**, then enable:

| Provider | What to do |
|---|---|
| **Email/Password** | Switch on *Email/Password* (leave *Email link* off) → Save |
| **Google** | Switch on, choose a *support email* → Save |
| **Anonymous** | Switch on → Save (this is what “Play as a guest” uses) |
| **Apple** | Only for the iPhone/iPad app: switch on → Save (see [IOS.md](IOS.md)) |

## 3. Copy your keys into the game

1. Click the gear icon → **Project settings** → scroll to **Your apps** → click the **Web** icon `</>`.
2. Give the app a nickname, leave *Firebase Hosting* unticked for now, and click **Register app**.
3. Firebase shows a `firebaseConfig = { ... }` block. Copy just the `{ ... }` part.
4. Open `firebase-config.js` in this folder and replace `null` with it, so it looks like:

```js
window.HERE_I_AM_FIREBASE = {
  apiKey: "AIza...",
  authDomain: "here-i-am-xxxx.firebaseapp.com",
  projectId: "here-i-am-xxxx",
  storageBucket: "here-i-am-xxxx.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abc123"
};
```

These keys are meant to be public; they only identify your project. Passwords are stored by Google, never in the game files.

## 4. Put it online

Google sign-in and “install as an app” need a real web address (`https://…`). Opening `index.html` straight from your computer is fine for guests only. Two easy options:

**Netlify (no tools needed)**
1. Go to <https://app.netlify.com/drop>.
2. Drag the whole `here-i-am` folder onto the page.
3. You get an address like `https://something.netlify.app`.

**Firebase Hosting (same place as your sign-in)**
In Terminal, inside this folder:

```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy
```

For `firebase init hosting`: choose your project, set the public directory to `.` (a dot), answer **No** to “single-page app” and **No** to overwriting `index.html`. Your address will be `https://<project-id>.web.app`.

## 5. Allow your web address

Firebase → **Authentication → Settings → Authorized domains → Add domain**, and add your site’s domain (for example `something.netlify.app`). Firebase Hosting addresses and `localhost` are allowed already.

If you skip this, Google sign-in shows: *“This web address isn’t on the Firebase project’s list of authorized domains yet.”*

## 6. Install it like an app

- **iPhone / iPad (Safari):** Share button → **Add to Home Screen**.
- **Android (Chrome):** ⋮ menu → **Install app** (or **Add to Home screen**).
- **Computer (Chrome / Edge):** click the install icon at the right of the address bar.

It opens full screen with its own icon. Guests can even play offline once it has been opened once.

## Try it on your computer first

In Terminal, inside this folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Email, Google and guest sign-in all work on `localhost` once step 3 is done.

## Good to know

- **What’s saved where:** accounts live in Firebase. Each account’s teams, colours, topics and question history are saved in the browser it plays on (they don’t follow the account to another device).
- **Guests:** with Firebase connected, guests get a temporary Firebase account on that device. Without it (or offline), they get a device-only guest profile.
- **Forgot password:** the “Forgot password?” link sends a reset email from Firebase. You can change that email’s wording under *Authentication → Templates*.
- **Publishing an update:** change `VERSION` in `sw.js` (for example `its-my-turn-v3`) so installed copies pick up the new files.

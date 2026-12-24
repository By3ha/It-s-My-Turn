<p align="center">
  <img src="icons/logo.png" alt="It’s My Turn logo" width="160">
</p>

<h1 align="center">It’s My Turn</h1>

<p align="center"><b>Pass the turn, beat the clock, win the crowd.</b><br>
A team trivia game show: 85,020 questions, 20 topics, 2 to 6 teams.</p>

---

## What it is

**It’s My Turn** is a fast, fun team trivia game for friends, families, classrooms and workplaces. It runs in any web browser and can be installed on a phone or computer like an app.

- **1 to 6 teams.** Each team picks its own name, colour and topics. No topics are picked when a game is set up, so every team chooses its own.
- **40 seconds a question.** A friendly host reacts to every answer.
- **First team to play 15 questions ends the game.** The highest score wins.
- **Fresh questions.** Questions already seen on a device are held back until a team’s topics have all been played.
- **Sign in or jump in.** Play as a guest straight away, or sign in with email or Google (and Apple in the iPhone/iPad app). Accounts can be deleted from the name menu.
- **Play on different devices.** One phone or tablet taps **Host online game** and gets a 6-character code; it can play with 1 team or more. On the other devices, players tap **Join a game**, enter the code and make their own team — name, colour and their own topics — or join a team already in the game. Up to 6 teams play together. The host’s device runs the game: every device sees the same question, timer and scores, and only the team whose turn it is can answer (on its own device). Teams without a device of their own play on the host’s screen.
- **Game chat (16+).** Each online game has its own chat for the devices in it. When the host ends or quits the game, its chat is deleted. If the host’s app closes before the game is ended, nobody can open that game or its chat after 12 hours, and the host’s device deletes it the next time the app opens. Players confirm they are 16 or older and agree to the rules: no sexual talk, no abuse, nothing offensive. Messages with sexual, abusive or offensive words (English and Arabic) are not sent, and any message can be reported or its sender hidden. Reports appear in the `reports` collection in the Firebase console.
- **Works offline.** Once opened online, guests can keep playing without a connection.

## Topics

| General knowledge | Professional and UAE life |
|---|---|
| Science | Engineering |
| Tech | UAE Culture |
| AI | UAE Immigration Law |
| Math | UAE HR Policies |
| Space | UAE Labour Law |
| Psychology | UAE Road Laws |
| Medicine | RTA Driving License |
| Neuroscience | DHA License |
| Sports | English (vocabulary, idioms, grammar) |
| History | |
| Arts | |

The 11 general-knowledge topics, Engineering and English have 5,000 questions each; the 7 UAE and licensing topics have 2,860 each. Some facts are asked more than once with different answer choices; the game asks facts a device hasn’t seen yet before repeating one.

> **Note:** questions on UAE laws, fines, visas and DHA licensing are for practice and fun only. Rules and fine amounts change, so always check official sources (RTA, MOHRE, ICP, DHA) before relying on them.

## Play it on your computer

No build step and no installs: it’s plain HTML, CSS and JavaScript.

- **Quickest:** open `index.html` in a browser. Guests can play right away.
- **Full version** (Google sign-in, install as an app, offline play) needs a web address. To try that locally, run this inside the project folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Sign-in and hosting

Email and Google sign-in use a free Firebase project, and the game can be hosted on Netlify or Firebase Hosting. Step-by-step instructions are in **[SETUP.md](SETUP.md)**.

## iPhone and iPad app

The same game is wrapped as a native iOS app with [Capacitor](https://capacitorjs.com), ready for the App Store, with native Google and Apple sign-in. Building it needs a Mac with Xcode and an Apple Developer account. Step-by-step instructions are in **[IOS.md](IOS.md)**.

## Project files

| File | What it does |
|---|---|
| `index.html` | The page: game screen, setup, sign-in and results |
| `style.css` | Look and layout (dark theme, phones to desktops) |
| `script.js` | Game logic: teams, turns, timer, scoring, sounds |
| `questions.js` | The question bank, generated the same way on every device |
| `chat.js` | The chat of each online game (Cloud Firestore: `rooms/{code}/chat`) |
| `firestore.rules` | Firestore security rules for online games and their chat (`firebase deploy --only firestore:rules`) |
| `auth.js` | Email, Google, Apple and guest sign-in through Firebase, and account deletion |
| `firebase-config.js` | Your Firebase keys (empty until you add them) |
| `sw.js` | Offline support |
| `manifest.webmanifest` | App name and icons for “install as an app” |
| `icons/` | Logo and app icons |
| `privacy.html` | Privacy policy (also linked from the sign-in screen) |
| `vendor/firebase/` | Firebase JS SDK 10.12.2, bundled so nothing loads from a CDN |
| `package.json`, `capacitor.config.json` | iOS app setup (Capacitor) |
| `ios/` | The Xcode project for the iPhone/iPad app |
| `scripts/` | `build-www.mjs` copies the game into `www/` for the app; `ios-google-url.mjs` sets the Google sign-in URL scheme |

### How the questions are made

`questions.js` builds the whole bank when the page loads, from hand-written questions, fact tables asked in both directions, “which pair is correctly matched?” questions, and generators for maths and calculations. A seeded random generator makes the bank identical on every device, so each question keeps the same ID.

To add questions to a topic, edit that topic’s function in `questions.js`. When you publish changes, bump `VERSION` in `sw.js` so installed copies pick them up.

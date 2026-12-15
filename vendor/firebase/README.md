# Firebase JS SDK

`firebase-app.js` and `firebase-auth.js` are the browser (ES module) builds of the [Firebase JavaScript SDK](https://github.com/firebase/firebase-js-sdk) **10.12.2**, taken from the `firebase` npm package. The only change: `firebase-auth.js` imports `./firebase-app.js` instead of the gstatic.com URL, so the game (and the iOS app) loads nothing from a CDN.

Licensed under the Apache License 2.0 by Google LLC.

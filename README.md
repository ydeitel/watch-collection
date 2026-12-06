# Watch Collection

Josh and Doug's watch collection, wishlists and brand list, at
**https://ydeitel.github.io/watch-collection/**

- Sign in with the "I'm Josh" / "I'm Doug" buttons (Google sign-in, "Watch Collection" Google Cloud project). Only yehoshua.deitel@gmail.com and dogloose@gmail.com are let in,
  and all data lives in the "Watch Collection" Google Sheet (shared only with them).
- `index.html` is the built page. Its sources are in `src/`
  (`head.html` = styles and layout, `app.js` = the app, `shim.js` = Google sign-in and sheet access,
  `data.json` = brand catalogue). Rebuild with `python3 src/build.py` after editing.
- The "AI key" button (bottom right) stores a Gemini or Claude API key in the sheet, used by
  "Describe it and I'll fill in the rest" when adding a watch.

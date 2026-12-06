# Watch Collection

Josh and Doug's watch collection, wishlists and brand list, at
**https://ydeitel.github.io/watch-collection/**

- Sign in with Google (name and email only). Only yehoshua.deitel@gmail.com and dogloose@gmail.com are let in.
- The page never touches Google Sheets itself: `apps-script/` is a small Apps Script web app, running as Josh,
  that reads and writes the "Watch Collection" sheet and only answers requests signed in as Josh or Doug.
- `index.html` is the built page. Its sources are in `src/`
  (`head.html` = styles and layout, `app.js` = the app, `shim.js` = sign-in and calls to the Apps Script,
  `data.json` = brand catalogue). Rebuild with `python3 src/build.py` after editing.
- The "AI key" button (bottom right) stores a Gemini or Claude API key in the sheet, used by
  "Describe it and I'll fill in the rest" when adding a watch.

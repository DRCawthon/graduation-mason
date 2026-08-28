# Messages for Mason

Voice messages from Mason's graduation party. Static site, no backend, no build step.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell |
| `style.css` | Styles |
| `app.js` | All logic |
| `recordings.json` | Who each recording is from — **this is the file you edit** |
| `audio/` | 46 mp3 files |

## Tagging the recordings

1. Open the site.
2. Click **✎ Tag mode** at the bottom.
3. For each card: type who it's from, pick a relationship, add an optional note.
   Edits save to your browser automatically as you go — you can stop and come back.
4. When done, click **⬇ Download recordings.json**.
5. Replace `recordings.json` in this folder with the downloaded file, then commit and push.

Until step 5, the tags only exist on your machine. Everyone else sees "Untitled".

## Sharing one message via text

Each card has a **↗** button.

- On iPhone/Android it opens the native share sheet — pick Messages, done.
- On desktop it copies the link.

The link looks like `.../?r=mic00023`. Opening it shows just that one message and
starts playing it, with a "Show all" button.

## Deploying to GitHub Pages

```sh
cd ~/github/mason-grad
git init && git add -A && git commit -m "Messages for Mason"
gh repo create mason-grad --public --source=. --push
gh api -X POST repos/:owner/mason-grad/pages -f build_type=legacy -F 'source[branch]=main' -F 'source[path]=/'
```

Live a minute later at `https://<your-username>.github.io/mason-grad/`.

To update after tagging, just `git add -A && git commit -m "tags" && git push`.

## Notes

- `MIC00002.MP3` (20 hours, 481 MB — the recorder left running) is **not** included.
  It exceeds GitHub's hard 100 MB per-file limit. It's still in the iCloud folder.
- Four files are under 2.5 seconds and are marked "very short" — probably accidental
  taps. Left in so you can decide.
- Total site size: ~4.6 MB.

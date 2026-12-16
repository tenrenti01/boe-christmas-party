# BOE Christmas Party 2026

The check-in page for the Bureau of Equipment Christmas Party on Dec 17, 2026. Guests scan the QR at the registration table, pick their name and check in. Every check-in is saved to a Google Sheet.

**Page:** https://2026xmas.boerecords.online/

## Files

| File | What it is |
|---|---|
| `index.html` | Check-in page for phones, and the welcome screen for the projector |
| `Code.gs` | Google Apps Script that saves check-ins to the sheet |
| `stage.html` | Host screen for the stage. It opens only with the private link in the Settings tab of the sheet |
| `berkshire-swash.woff2`, `nunito-sans.woff2` | Fonts |
| `qrcode.min.js` | Draws the QR on the welcome screen |
| `dpwh-logo.png` | DPWH logo shown at the centre of the lantern |
| `favicon.ico`, `icon-32.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `site.webmanifest` | The lantern icon for the browser tab, bookmarks, desktop shortcut and phone home screen |
| `intro.js` | The 3D gift that opens the check-in page: embers, five styles, about 8 seconds, starts the music on tap. One style is picked at random each visit. `?intro=0` skips it, `?intro=3` shows style 3 |
| `intro.html` | Preview of the five gift openings (pick one, tap the gift) |
| `tis-the-season.mp3` | Background music, "Tis the Season" by PureComposition Royalty Free Music |

Names, photos and the private links are not stored here. They stay in the Google Sheet.

## Rules

- **One phone, one person.** The first name checked in on a phone is locked to that phone.
- **One person, one check-in.** The same name can't be checked in twice, even if it is typed differently.
- **Blocked tries are recorded** in the Flags tab: who owns the phone, whose name they tried, and how many times.
- **Division is filled in automatically** for BOE employees, and anyone can change it.
- **LQ Janitorial, Security Services and guests** choose "My name isn't here", type their name and pick their group.

## Running the event

Everything is controlled from the Google Sheet, in the **Settings** tab or the **Christmas Party** menu.

1. Open the **Welcome screen link** from Settings on the projector or laptop.
2. Check-in opens by itself on the event date. Use **Open check-in now** or **Close check-in** to override.
3. For someone without a phone, use **Check in someone without a phone**.
4. To undo a check-in, delete that person's row in **Attendance**.

## Custom domain

`2026xmas.boerecords.online` is set in two places. Keep both.

1. **GoDaddy DNS:** a `CNAME` record named `2026xmas`, pointing to `tenrenti01.github.io`
2. **This repo:** the `CNAME` file, which tells GitHub Pages which domain to answer to

Phones are remembered per address, so don't change the domain once guests have started checking in.

## Changing Code.gs

Paste the new code in Apps Script, then use **Deploy > Manage deployments > Edit > New version** so the address stays the same.

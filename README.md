<p align="center">
  <img src="build/icon.png" width="128" alt="Secretaryat icon">
</p>

<h1 align="center">Secretaryat</h1>

<p align="center">A transparent desktop pasture where your tasks become grazing horses.</p>

<p align="center">
  <a href="https://github.com/shiyokohashi/secretaryat/releases/latest/download/Secretaryat.dmg"><b>⬇ Download for Mac</b></a>
  <br>
  <sub>macOS · Apple Silicon and Intel · free</sub>
</p>

---

## Install

1. **Download** [Secretaryat.dmg](https://github.com/shiyokohashi/secretaryat/releases/latest/download/Secretaryat.dmg) and open it.
2. **Drag** Secretaryat into your **Applications** folder.
3. **Open** Secretaryat from Applications. macOS will say it can't verify the developer. Click **Done**.
4. Open **System Settings → Privacy & Security**, scroll down to the message about Secretaryat, and click **Open Anyway**. Confirm with your password or Touch ID.

You only need to do steps 3 and 4 once. After that, Secretaryat opens like any other app.

<details>
<summary>Why the extra step?</summary>

Apple charges developers $99 a year to remove that warning. Secretaryat is a free hobby app, so it isn't registered with Apple. The app is built automatically from the code in this repository, so you can see exactly what it does.

If **Open Anyway** doesn't appear, you can run this in Terminal instead:

```bash
xattr -dr com.apple.quarantine /Applications/Secretaryat.app
```
</details>

## Updating

Download the latest version from the link above and drag it into Applications again, replacing the old one. Your tasks are kept.

## For developers

```bash
npm install
npm start        # run the app
npm run dist     # build dist/Secretaryat.dmg
```

To publish a new version: bump `version` in `package.json`, commit, then tag and push:

```bash
git tag v1.0.1 && git push origin main v1.0.1
```

GitHub Actions builds the app and attaches `Secretaryat.dmg` to a new release automatically.

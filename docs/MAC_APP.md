# Pellagos Server for the Mac

Pellagos Server is a small app that sits in the Mac's menu bar and runs the world server. The
world server keeps worlds for players to come and go in, on the Wi-Fi and, once it's set up, from
the internet. It's the same server as `npm run world-server` runs from Terminal, with Node and the
game inside the app, so nothing else needs installing (generated/world_server_plan.md §11,
Phase 2).

It needs a Mac with Apple silicon, on macOS 13 or later. It's made for macOS 27, which runs on
nothing else.

## Installing it

The installer, `scripts/install-mac.sh`, does it from Terminal (Applications › Utilities ›
Terminal). Paste this line, press Return, and wait for it to say it's installed:

```sh
curl -fsSL https://raw.githubusercontent.com/hoffspot/conquest/main/scripts/install-mac.sh | bash
```

That's all there is to it. It finds the project's newest release, downloads the app, checks it,
puts it in Applications and opens it. Nothing else is needed: Node and the game come inside the
app. It asks for no password, and it never uses `sudo`: if Applications can't be changed from your
account, the app goes in the Applications folder in your home folder instead. When it's done, the
app's dot is in the menu bar; what macOS asks next is [below](#what-macos-asks-next).

**The releases.** Each change to `main` that changes what the app holds (the game, the server,
the app) is built on GitHub's Macs, tested, and published as a release by the **Mac app**
workflow, ten minutes or so after it's merged: `server-v<version>` on the repository's Releases
page, its version `package.json`'s major and minor and the count of `main`'s commits (2.0.4123).
The newest ten are kept.

**With no release** (if there's none yet), the installer builds the app on this Mac instead, as
`--build` does. That needs Apple's Command Line Tools, which are free (about 1 GB). If they're
missing, the installer opens their installer and asks you to run the same line again once they're
in. It downloads the project's source (about 40 MB) and builds the app, which takes a few minutes.
The first build also downloads Node from nodejs.org, checked against the SHA-256 kept in
`scripts/build-mac-app.js`. It uses the Node already on the Mac instead, if that's version 22 or
later. From a copy of this repository, `scripts/install-mac.sh --build` builds that copy.

**From a zip you have**: a release's `Pellagos-Server-<version>-arm64.zip`, downloaded from the
Releases page:

```sh
curl -fsSL https://raw.githubusercontent.com/hoffspot/conquest/main/scripts/install-mac.sh | bash -s -- --zip ~/Downloads/Pellagos-Server-2.0.4123-arm64.zip
```

Each way, the installer:

- checks the Mac: Apple silicon, macOS 13 or later;
- checks a release's zip is the one GitHub has (the SHA-256 GitHub keeps for each file of a
  release), and that the app in it is Pellagos Server (its bundle id), unchanged since it was
  signed (`codesign --verify`); anything else, it refuses, and leaves the app there as it was;
- stops Pellagos Server if it's running, as Quit does: its server first, which saves every world,
  then the app;
- puts the new app in place of the old one and opens it. Your worlds and settings aren't touched:
  a newer server brings them forward as it starts.

Run it again to update to the newest release, the same way: a new app in place of the old one.

| Add after `bash -s --` | Does |
| --- | --- |
| *(nothing)* | The newest release (built on this Mac if there's none) |
| `--version 2.0.4123` | That release |
| `--build` | Built on this Mac from the project's source (`--ref <branch or tag>` for another than `main`) |
| `--zip <file>` | A zip you have |
| `--to <folder>` | Into that folder, not Applications |
| `--no-open` | Not opened once it's installed |
| `--uninstall` | Everything taken off this Mac, every world saved to an archive first if you say so ([below](#updating-and-taking-it-off)) |
| `--uninstall --keep-data` | The app alone taken away; its worlds and settings kept |
| `--help` | All of these |

**Why no Open Anyway.** A file downloaded by a browser is marked as downloaded, and macOS
checks an app with that mark with Apple before it opens it. Pellagos Server is signed, but not with
an Apple Developer ID (that costs $99 a year, and the project chose not to pay it), so macOS won't
open it until you say so in System Settings (Open Anyway, below). The installer downloads the app
itself, with `curl`, so it isn't marked. A zip given with `--zip` has the mark taken off once the
app in it has been checked. Either way, what you're trusting is the project's releases on GitHub,
or its source if you build it.

**By hand**, without the installer: open the zip, move **Pellagos Server** into Applications, and
open it with Open Anyway.

## Opening it by hand the first time: Open Anyway

The app is signed "ad hoc": signed, but by no one Apple knows. Opened from a zip downloaded in a
browser, macOS won't open it the first time until you say so. Since macOS 15, Control-click ›
Open no longer does this; it's done in System Settings:

1. Double-click **Pellagos Server** in Applications. macOS says it was "Not Opened", because Apple
   can't check it. Click **Done**, not Move to Trash.
2. Open **System Settings › Privacy & Security**, and scroll down to **Security**. It says
   "Pellagos Server" was blocked to protect your Mac. Click **Open Anyway**. The button is there
   for about an hour after step 1; if it's gone, do step 1 again.
3. Give your password or Touch ID, then click **Open Anyway** once more.

It opens from then on with a double-click, until it's replaced with a newer one (below).

## What macOS asks next

- **Incoming connections.** If the Mac's firewall is on (System Settings › Network › Firewall),
  macOS asks whether "node" may accept incoming network connections. That's the server inside the
  app: click **Allow**, or players can't reach it. It may ask again after an update.
- **The local network.** macOS asks whether Pellagos Server may find and connect to devices on
  your local network. Click **Allow**. The server uses it to show itself to players on the Wi-Fi
  (Bonjour), to find other Pellagos servers nearby, and to ask the router to let players in from
  the internet. Playing needs none of it: players who type the server's address get in either
  way. If you said no, turn it on in **System Settings › Privacy & Security › Local Network**;
  the management page says when macOS has refused it.

## The menu

The dot in the menu bar says how the server stands:

| Dot | Means |
| --- | --- |
| ○ an empty circle | Stopped |
| a moon in a circle | Running, nobody in: the Mac can sleep as it usually does |
| ● a filled circle | Players are in: the Mac is kept awake for them |
| … in a circle | Starting, or saving every world and stopping |

Its menu says the same in words (and **Updating** while it starts again as a new version), then:

- **Open the management page.** The server's own page, in your browser (`http://localhost:8481`
  on this Mac, no key needed): worlds, keys, players, backups, settings, the internet.
- **Stop** (or **Start**). Stopping saves every world first. Players in are sent out.
- **Run at login.** The app starts when you log in, and macOS starts it again if it ever fails
  (not after you Quit it). macOS says "Background Items Added"; if it asks, allow it in **System
  Settings › General › Login Items & Extensions**.
- **Quit.** Saves every world, stops the server, then quits. Logging out and shutting down do the
  same.

**Sleep.** While anyone is in a world, the server keeps the Mac awake (`caffeinate`), and lets it
sleep again when the last player leaves; set so (`keepAwakeWhen`, in Settings), it keeps it awake
all the time a public world is open, or always
([SERVER.md](SERVER.md#the-mac-as-a-server), which also has what a Mac kept as a server wants
set: back after a power cut, no macOS updates by themselves). It never changes your Energy settings. A MacBook on
battery, or with its lid closed, may sleep anyway: keep it plugged in and open while people play.

**Where things are.** Worlds and settings are in
`~/Library/Application Support/io.github.hoffspot.pellagos-server`, the same folder the server
uses when run from Terminal. Back it up with the rest of your Mac. What the server says (and
why it stopped, if it ever does) is in `~/Library/Logs/io.github.hoffspot.pellagos-server/server.log`.
The app and the Terminal server use the same ports (8480 for players, 8481 for the page), so run
one or the other.

## Updating, and taking it off

The server updates itself overnight: from 3 in the morning, once nobody's in, it installs the
newest release (Settings: **Install new versions by itself**, and the hour it starts from). The
Mac has to be awake then: on a Mac kept as a server, turn on **Prevent automatic sleeping when the
display is off** (System Settings › Energy). The management page also says when a new version is
out (Settings, Updates: it asks the releases once a day), and **Update** installs it at once.
Either way it's checked to be the release GitHub has, every world is backed up first, the new
version is unpacked beside the app in its data folder (the app itself isn't changed, so its
signature stays as it was), and the server starts again as it, bringing every world forward. If it
can't, it goes back to the version before, with everything as it was. The menu says **Updating**
meanwhile. [SERVER.md](SERVER.md#updating) has the whole of it.

The installer puts in a new app too ([above](#installing-it)): the newest release, a zip, or one
built on the Mac. So can you, by hand: Quit the app, put the new one in Applications in place of the
old, and open it. Either way its worlds carry on: a newer server brings them forward as it
starts. As it's a new app to macOS, the firewall and the local network may ask again.

To take it off, choose **Uninstall…** in its menu. It asks first whether to save every world to
an archive in your Documents folder (**Save Worlds and Uninstall**), or not (**Uninstall Without
Saving**, asked again, as every world is then gone for good). Then it stops the server, every world
saved, makes the archive, and takes away everything Pellagos Server keeps on the Mac: the app, its
login item, its worlds and settings (the folder above), its logs, caches and preferences, and its
Keychain entries (a DNS host's token). A dialog says when it's done, and the Finder shows the
archive. If the archive can't be made, nothing is taken away.

From Terminal, the installer does the same:

```sh
curl -fsSL https://raw.githubusercontent.com/hoffspot/conquest/main/scripts/install-mac.sh | bash -s -- --uninstall
```

It asks the same question in Terminal (Return for yes; with nobody to ask, it saves the archive).
`--archive` or `--no-archive` answers it beforehand, `--archive-to <folder>` puts the archive
somewhere else, and `--keep-data` takes the app alone away, its worlds and settings kept for the
next time it's installed. So does moving the app to the Trash by hand, once it's quit.

The archive brings it all back on any Pellagos server, this Mac's once it's installed again or
another computer's: on the management page, Settings › Archive. Restored on a server with no worlds
of its own, it's the same server to players' games, their keys and tickets working; or its worlds
can be brought in one by one as new ones ([SERVER.md](SERVER.md#archives)). If **Run at login** was
on, System Settings › General › Login Items may list the app until you next log in.

## Without the app: Terminal

The server runs from a copy of this repository too: `npm run world-server` (contribution.md).

**Homebrew** isn't offered: the project has no tap. The Mac app workflow still makes a formula
(`pellagos-server.rb`, the server on Homebrew's Node, as a command and a brew service) and tests it
from a tap of its own, so one could be published from a release's archive; until then, use the
installer.

## Building it

On a Mac with Xcode, or its Command Line Tools:

```sh
swift build -c release --arch arm64 --package-path mac
npm run build:mac -- --executable "$(swift build -c release --arch arm64 --package-path mac --show-bin-path)/PellagosServer"
```

That makes `dist/Pellagos Server.app`, signed ad hoc, its zip, the server's archive and the
formula (`scripts/build-mac-app.js` says what's inside). The **Mac app** workflow does the same on
GitHub's Macs, then opens the app, sees its server answer, quits it, runs the installer each way it
installs and takes it away again (the app alone, then everything, its world archived), and
installs and tests the formula; on `main`, it then publishes the zip and the
server's archive as a release ([above](#installing-it)).

Or build it and install it in one go: `scripts/install-mac.sh --build` ([Installing it](#installing-it)).

The app (`mac/`) is small: `ServerProcess.swift` runs the bundle's Node on
`server/world.js --app` and reads how it stands from the lines it prints (`@pellagos {...}`),
`LoginItem.swift` registers the bundle's launch agent with `SMAppService`, which launchd runs with
`ProcessType` Interactive (not throttled) and `KeepAlive` (started again if it fails).
`Uninstall.swift` asks the uninstall's question and runs the installer the bundle carries
(`Contents/Resources/install-mac.sh --uninstall --from-app`), which outlives the app it stops and
says how it went in a dialog of its own.

## Checking it on a Mac

The **Mac app** workflow runs the installer on GitHub's Macs each way it installs (a zip marked as
downloaded, a release, built there) and takes it away again, the app alone and then everything,
its world archived. GitHub's Macs can't answer macOS's questions, sleep or have a menu clicked, so
the owner checks these by hand on macOS 27.0.1, with each new version of
the app:

- [ ] **The installer.** In Terminal, the installer's line (above): it installs the newest
      release, says so, and the app opens with no Open Anyway. Run again, it stops the running
      app (its worlds saved) and puts the new one in.
- [ ] **Uninstall….** With a world made, **Uninstall…** › **Save Worlds and Uninstall**: the
      app goes from the menu bar, a dialog says it's uninstalled and the Finder shows the archive in
      Documents; `~/Library/Application Support/io.github.hoffspot.pellagos-server` is gone. Install
      it again and restore the archive (Settings › Archive): the world is back.
- [ ] **An update.** With a newer release out, Settings › Updates shows it; **Update** installs
      it, and the server starts again as it, its worlds as they were.

- [ ] **First launch.** The zip downloaded in Safari, the app moved to Applications and opened
      with Open Anyway (above). The menu-bar dot shows; **Open the management page** opens it.
- [ ] **The firewall.** With the firewall on, the prompt for "node" appears; once allowed, a
      phone on the Wi-Fi reaches `http://<the Mac's name>.local:8480`.
- [ ] **The local network.** The prompt appears; once allowed, the server shows on another
      Mac's server page under Nearby. Refused, the management page says so, and play carries on.
- [ ] **Run at login.** Turned on, then the Mac restarted: the app is in the menu bar again, and
      in Login Items & Extensions. Quit, it stays quit; ended with `kill -9`, it's back within
      seconds.
- [ ] **Sleep.** With nobody in, the Mac sleeps as it's set to. With a player in,
      `pmset -g assertions` lists `caffeinate` (PreventUserIdleSystemSleep), and the Mac stays
      awake; the player leaves, and it's gone.
- [ ] **Quit saves.** Play in a world, Quit the app, open it again: the world is as it was.

# The world server

The world server keeps worlds that players come and go in. A world goes on being there when
everyone's left: saved as it was, its war's clock stopped, and carried on when someone comes back.
It runs on a computer at home (a Mac first), reached from the Wi-Fi and, once it's set up, from the
internet. Up to 8 players are in a world at once. The game itself is served from it too, so a
player only needs its address.

This is the guide for whoever runs one. How it's built, and why, is in
[generated/world_server_plan.md](../generated/world_server_plan.md). The Mac app has its own guide,
[MAC_APP.md](MAC_APP.md).

## Running it

On a Mac there are two ways, and each keeps its worlds in the same place on a computer, so run
only one at a time. On Linux there's an installer of its own (*On Linux*, below).

| How | Start it | Stop it |
| --- | --- | --- |
| **The Mac app** (menu bar) | Installed with `curl -fsSL https://raw.githubusercontent.com/hoffspot/conquest/main/scripts/install-mac.sh \| bash` in Terminal, which opens it ([MAC_APP.md](MAC_APP.md#installing-it)); after that, open **Pellagos Server** | Its menu's **Stop** or **Quit** |
| **A copy of this repository** | `npm run world-server` (Node 22 or newer) | Ctrl-C |
| **Linux, as a service** | Installed with `curl -fsSL https://raw.githubusercontent.com/hoffspot/conquest/main/scripts/install-linux.sh \| sudo bash`, which starts it (*On Linux*, below) | `sudo systemctl stop pellagos-server` |

Stopping it always saves every world first. From Terminal, `-- --port 9000 --data /tmp/worlds`
gives another port and data folder, and `-- --admin 9001` another port for the management page.
(There's no Homebrew tap: [MAC_APP.md](MAC_APP.md#without-the-app-terminal).)

The first time it starts, it prints its **admin key**, once. Keep it somewhere safe: it manages the
server from another device on the Wi-Fi, and makes worlds from the game. On the server's own
computer the management page needs no key. If the key's lost, **Make a new admin key** on the
page's Overview (on the computer itself) makes another, and the old one stops working.

### The Mac as a server

A Mac that keeps a world for people who come when its owner isn't there, a public world above
all, has to be awake, back after a power cut, and not restarting itself at a time of its own
choosing. The server never changes these for you: they're the Mac's own settings, and yours.

**Kept awake.** The server holds the Mac awake itself (`caffeinate`, which ends if the server
does), by two settings:

| Setting | As it ships | What it does |
|---|---|---|
| `keepAwake` | on | Keep the computer awake at all |
| `keepAwakeWhen` | `players` | `players`: only while players are in, as it's always been. `public`: all the time, while a public world here is open. `always`: all the time the server runs |

A Mac asleep answers nobody, so a public world wants `public` (or `always`, for a world friends
come back to by its key at any hour). The management page's Overview, **Power**, says what's
holding it awake now, and warns when a public world is open on a computer that may sleep. This
only holds off idle sleep. Two things it can't stop:

- **A laptop's lid closed, or its battery low:** it sleeps regardless. Keep it open and plugged
  in, or use a Mac mini.
- **The Mac's own sleep timer, if you'd rather not rely on the server:** System Settings ›
  Energy, **Prevent automatic sleeping when the display is off**; or in Terminal
  `sudo pmset -a sleep 0 disksleep 0` (the display may still sleep: `sudo pmset -a displaysleep
  10`). `pmset -g` shows how it stands, and `pmset -g assertions` lists `caffeinate` while the
  server's holding it.

**Back after a power cut.** System Settings › Energy, **Start up automatically after a power
failure**; or `sudo pmset -a autorestart 1`. The Mac starts, but the app starts when you log in
(**Run at login**, [MAC_APP.md](MAC_APP.md)), so the Mac must log in by itself too: System
Settings › Users & Groups, **Automatically log in as**. FileVault turns that off: a Mac with its
disk encrypted waits at its login window after a power cut, the server down, until someone
types the password. That's the choice between the two, and it's yours. An alert's heartbeat
(*Alerts*) tells you when the server's gone quiet either way.

**No restarts of its own.** macOS installing an update restarts the Mac whenever it's ready,
players in or not. System Settings › General › Software Update › Automatic Updates: turn off
**Install macOS updates** (leave **Install Security Responses and system files** on). Then
update by hand at a quiet hour: give notice from **Settings › Restart** if anyone's in (*Restarting,
with notice*), **Quit** the app once they're out, and update. The server's own updates are
separate, and drain first (*Updating*).

**Enough open files.** A process started from the Finder or at login may open 256 files at
once unless it raises that, and every player's link is one. Node raises it as it starts, and
the soak proves it: **Server tests › Server soak with 300 links open** holds 300 links open
beside two players for three minutes, and fails if any is refused (`npm run soak:server --
--minutes 3 --players 2 --sockets 300`).

### On Linux

A Linux computer with systemd (Debian, Ubuntu, Fedora and most others; x86-64 or arm64) runs the
server as a service of its own. As root:

```sh
curl -fsSL https://raw.githubusercontent.com/hoffspot/conquest/main/scripts/install-linux.sh | sudo bash
```

The installer (`scripts/install-linux.sh`) downloads Node and the project's newest release, and
checks both before anything is put in place: Node against the SHA-256 kept in the script, the
release's archive against the SHA-256 GitHub keeps for it (and against the project's signature,
once it has a release key). Then it sets up:

| Where | What |
| --- | --- |
| `/opt/pellagos-server` | Node and the server. Root's, read-only |
| `/var/lib/pellagos-server` | Worlds, settings, keys, backups, and the versions it updates itself to. Only the `pellagos` user reads it |
| The `pellagos` user | Runs the server. It has no login and no home but that data folder |
| `pellagos-server.service` | The service: started with the computer, restarted if it fails, and given three minutes to save every world when it's stopped |

The service is shut in: it can write only its data folder, sees nobody's home folder, and can
gain no privilege it wasn't started with (`systemd-analyze security pellagos-server` rates it).

| To | Do this |
| --- | --- |
| Open the management page | It's answered on the server's own computer alone. From your computer: `ssh -L 8481:localhost:8481 you@server`, then open `http://localhost:8481`. The installer prints this line with your names in it |
| Let players in | Open port 8480 in the computer's firewall, if it has one. For the internet, see *Reaching it from the internet* |
| Read its admin key | Printed once, the first time it starts: `sudo journalctl -u pellagos-server \| grep -A 3 'admin key'` |
| See what it's saying | `sudo journalctl -u pellagos-server -f` |
| Stop, start, restart | `sudo systemctl stop pellagos-server` (saves every world first), `start`, `restart` |
| Update it | It updates itself overnight when nobody's in, as any installed server (*Updating*). To update by hand, run the installer again: worlds are kept |
| Install a version by name, or an archive you have | `--version 2.1.0`, or `--archive pellagos-server-2.1.0.tar.gz` |
| Take it off the computer | `sudo scripts/install-linux.sh --uninstall` (or the `curl` line with `sudo bash -s -- --uninstall`). It asks whether to save every world to an archive first. `--keep-data` takes the server away and keeps its worlds |

**In a container.** The repository's `Dockerfile` is the second way, for a computer without
systemd:

```sh
docker build -t pellagos-server .
docker run -d --name pellagos -p 8480:8480 -v pellagos-data:/data --stop-timeout 180 pellagos-server
```

Its worlds are in the volume at `/data`: keep the volume and the container can be replaced. It
runs as the image's `node` user, never root. `docker stop pellagos` saves every world first;
`--stop-timeout 180` gives it the time. Its management page is at
`http://<the computer>:8480/admin`, with the admin key it prints once as it first starts
(`docker logs pellagos`). A container doesn't update itself: build the image again from a newer
copy of the repository and run it over the same volume.

## The management page

On the server's computer: <http://localhost:8481>. From another device on the Wi-Fi: the server's
address with `/admin`, for example `http://my-mac.local:8480/admin`, and the admin key. It's never
answered from the internet. Its tabs:

- **Overview.** Its name (the computer's own, unless it's been given one in Settings), its id
  (players' games check it's the same server each time), its addresses on the Wi-Fi with QR
  codes, how long it's been up, how many worlds it runs at once, the admin key, and the internet
  (below).
- **Worlds.** Each world, how it is ("Running: 3 players, day 4, 14:00", "Set aside: saved",
  "Offline"), and what can be done with it: start it, set it aside (everyone in it is sent out and
  it's saved), **take it offline** and **bring it online** (below), save it now, its settings,
  keys, players, backups, **crash reports** and **measured runs** (below), export it, delete it
  (its name typed).
- **New world.** Its name, seed and home people, what it does with its players' characters
  (below), its rules, and **Or bring a world in** (below).
- **Settings.** The server's settings, **Updates** and **Restart** (both below), and creator keys: whoever holds one
  makes worlds of their own here, and owns them. Among the settings, **Let any player make worlds**
  (below, *Players making worlds*). First among the settings is **the server's
  name** as players see it: "Pellagos Home Server", say, rather than "Tom's Mac mini". Left
  empty, it's the computer's own. Changed, it's the name at once wherever it's shown: the game's
  lists of servers and its **Invite others** ("Your world's open to others through Pellagos
  Home Server"), the title's "Worlds on Pellagos Home Server", Bonjour on the Wi-Fi (other
  servers list it under its new name within a few seconds), this page, and the name of the
  server's archives. A game already open picks it up the next time it asks the server.
- **Activity** (what's happened, the server's and each world's) and **Health** (each world's
  steps and memory, and the server's, now and charted over the last day or week).
- **Device tests** (what players' devices made of the tests run from the game: *Device tests*,
  below), **Server tests** (the server's own suites, run on its computer: *Server tests*,
  below) and **Performance** (the soak run as you ask for it, and its statistics after; and what
  players' devices have sent of their own test runs, by device: *Performance testing*, below).

## Worlds and who comes in

A world is reached with a **key**. Making one gives two: the **owner's** and the **players'**.
Keys have a role:

| Role | May |
| --- | --- |
| Owner | Everything: its settings, keys, players, backups; pausing it for everyone, from the game's menu; the debug commands, if its rules allow them |
| Moderator | What a trusted player may; and, in that world, send a player out, mute or ban one for a day at most, and read its reports (*A world's moderators*, below). No key is made with it unless its owner asks for one |
| Trusted | Play, and give others keys, if its rules allow it |
| Player | Play |

A world has at most 10 keys that work at once. A key can be revoked, and everyone who came in with
it is sent out. Instead of a long key, a **short code** (8 letters and digits, for saying aloud or
typing on a phone) works once. Whoever comes in is given a **ticket**, kept by their game, so they come back
without the key. A lost ticket is given again from the world's Players tab; the old one stops
working. A player can be banned (by their ticket and their identity, and their address for 24
hours) and let back.

**Players and their codes** (client/js/core/player.js, client/js/app/you.js). Each player has an
identity of their own, the same on every server, kept on their device: a secret key the game makes
for them (Ed25519), and their **player id**, worked out from its public half: a UUID (version 8:
the first 16 bytes of the key's SHA-256), lowercase, the same every time, for a database to keep as
its own `uuid` type and index. They go by a name they choose (2 to 24 letters, digits and spaces).
Coming into a world (`POST /enter`, a short code redeemed), the game shows `player`: their public
key, their name, the moment, and a signature over the server's own id, the moment and the name
(`pellagos.player.1`). The server takes it only if the signature holds, for its own id, within 10
minutes of its clock, and never shown before (each is remembered while it's fresh); else they come
in by their key and ticket alone, as before identities. Taken, the world's player is known by it
from then on (`access.json`: `identity`, `playerName`), and the server keeps its own record of
them across all its worlds (`players.json`, below):

- **Coming back with it** (on another device, with their code), they're the same player, with
  their heroes, ticket or none, as long as a key they came by works (as a ticket alone is).
- **A ticket from before identities** is linked to theirs the first time they show both.
- **A ticket and another identity** (they lost their code, and the owner gave them a new ticket):
  known by the new one from then on.
- **In another world** they're a player of that world's, known by the same identity.
- The Players tab names them by the name they go by, and shows their player id.

**Coming in again while they're in** (on another device, or after a crash): their hero in the world
is theirs to take over where it stands (docs/WAR.md *Coming in again on another device*); the
other device is sent out (`closed elsewhere`). A link that drops without saying it's leaving (or
goes silent for a minute: server/play.js `PLAY_LIMITS.timeout`) keeps its place for five minutes
(`grace`), to come back to on a new link; not back by then, its place is let go of and its player
is out of the world, their hero kept as on any exit. The game itself, started again within half an
hour after a crash or a reload, goes straight back in as the same hero (docs/GAME.md, *Back into a
world*).

**Bytes on the play socket** (server/play.js `PLAY_BINARY`, server/relay.js `Socket.sendBinary`;
the scaling plan's `3-12`). The play socket speaks two protocols:

- `pellagos.play.1`: lines of text, as ever. A message of bytes closes it (1003).
- `pellagos.play.2`: the same lines, and messages of bytes beside them.

A game offers both, the newer first (app/servers.js `PLAY_OFFERED`), and the server answers with
the one it speaks; a game or a server that knows only the first goes on as before. Bytes are never
compressed (a text message over 1 KB is): what they'll carry is packed already.

- **The server's end:** `socket.onBinary`, `socket.sendBinary(bytes)`. A world's thread hands the
  supervisor bytes for one player's game as a transferred buffer (`{ type: "binary", peer,
  buffer }`: world-thread.js), sent on by `play.sendBinary(world, peer, bytes)` and counted with
  the world's traffic as its lines are.
- **The game's end:** the link's `onBinary` (an `ArrayBuffer`), `sendBinary(bytes)` and `spoken`
  (app/together.js `RelayLink`).
- **What uses them today:** only the tests' echo. A player in a world who sends bytes whose first
  is `BINARY.echo` (0) gets them back, within the same rate limit as their commands; any other
  first byte is refused (1008). Nothing in play sends bytes yet: the replicated views will
  (`3-13` onward), each kind with a first byte of its own.

Their **code** is their secret key written out (nine groups of six letters and digits, the last
two catching a mistyped one), to carry them to another device: the game's **You** panel shows it,
copies it, saves it as a file, or shows it as a code to scan, and takes one from another device.
Anyone with it can play as them, so it's theirs alone to keep.

**What a world does with its players' characters** (`storage/worlds.js` `CHARACTER_RULES`: its
`characters`, kept as the heroes mode and first-hero rule each stands for, `RULE_MODES`). The game
says which on each world's card and tells players plainly before they choose who goes in:

| Rule | Who goes in | Kept | Leaving |
| --- | --- | --- | --- |
| **Made here** (`own`) | One of theirs made there (up to 6 a player), or a new one, made there with the look of who they came as | By the world: its own | **Take one home**, asked first: it leaves the world for good (the server forgets it) and is kept on their device |
| **Copied in** (`copies`) | One of their copies there ("Ada · Fernhollow's copy"), a character on their device copied in (asked first), one from a character file (asked first), or a new one | By the world. A copy is the world's own: what it does there never goes back to the character on their device | Never: a copy stays in the world it was copied into |
| **Visiting** (`visiting`) | One of the characters on their device, or a new one made first | Who they are and what they carry: on their device, the one kept as they play, brought each time. What the world knows of them: by the world (Visitors, below) | They leave with the player |

- **Copied once.** A character is copied into a world once: by its own id (below), by anyone, on
  any device. Asked again, the world says so ("That character's been copied into this world
  already"), and the game shows them as copied in already.
- **Changed only while nobody's in it**: offline (below) or set aside. Characters a world keeps
  stay on the server if it's switched to visiting, and are there again if it's switched back;
  copies already in it stay copies.
- **Made** with a rule (the game's Host on a Server, the management page's New world: `characters`),
  or without one, as kept by the world, made there.
- **What a world takes of a character brought to it** (visiting, or copied in): who they are and
  what they carry (their look, their own id, what they've grown into, their gear and gold). What
  another world knew of them (what its folk know of them, where they stand and the requests they
  carry, their followers, where they were) stays in that world: each world has its own.
- **What's the player's own of a hero** (client/js/core/host.js `OWN`): their action wheels and
  Action Bar, where they've pinned the world map and their markers on it, the last messages
  they were told, what they've been told once, and their settings for how they play (auto-snag
  and what it takes, the target lock, saying no to summons and invites, the battle cam, finding
  the way through, tilt inverted and the greater spells' shaking: client/js/app/save.js
  `PLAY_SETTINGS`). A world that keeps its heroes (made there, or copied
  in) keeps all of it with each, as their game says it's changed, in its saves and in the hero's
  file, and gives it back each time they come in, on any device or browser (the settings taken
  up by it, as they last set them); only their own game is told it. A hero kept before it did
  comes in with the wheels and Action Bar of the character their device last played, and the
  device's settings, kept from then on. A visitor's wheels, Action Bar, messages and
  what they've been told once are their device's, going with them from world to world; the world
  remembers their pin and markers on its map, with what else it knows of them (Visitors, below).

**Visitors** (`storage/visitors.js`). A world whose players bring their own remembers what it knows
of each who's visited it, for the player who brought them and by their character's own id: what
its folk remember of them and what they learnt there, what they found of it, where they stand
with its peoples and the requests they carry, their followers there, where they were and how
when they left, and where they'd pinned its map and their markers on it
(`visitors/<player>/<character id>.json`). The next time that player brings that
character, they come back to all of it, with what they carry as their device has it now; another
player bringing a character with the same id gets none of it (others see a character's id as they
play beside them). What they carry is never kept by the world: their game keeps it as it changes,
and it goes with them when they leave. A world's backups, its export and the server's archive
carry what it remembers of its visitors. A world a player opens to others from their own device
does the same for its visitors, kept on that device with the world (docs/GAME.md, "Characters and
worlds on this device"), up to twelve, the one gone longest forgotten.

**Offline for upkeep.** Its owner (on the management page, or the world's own endpoints) or the
server's admin **takes a world offline**: everyone in it is sent out ("The world's owner took it
offline"), it's saved and set aside, and nobody may come in, its owners neither, till it's
**brought back online**. Its card says so to anyone who lists it ("Offline for upkeep"), and its
journal when it went and came back. What it does with its players' characters is changed then.

**Heroes as files.** The heroes a world keeps can leave it as character files, the same files the
game's Characters on this device exports and brings in (`.pellagos-character`):

- A player **takes one home** from a world whose characters are its own, when they choose who
  goes in (**Take one home**), asked first: it's kept in their game, with a copy of the world (its
  land, its war as it was last saved, and its name) as one of the worlds on their device, to play
  by themselves or to bring into another world, and the
  world forgets it for good. Not a copy (a world that takes copies, a world's hero brought to the
  server, or one switched to its own since: a copy never leaves), and not while they're in the
  world on any device. Should their device not keep it (no room, or storage refused), the file's
  saved instead, so it's never lost.
- Where characters are copied in, a player can **copy one from a file** (**Copy one from a
  file**), as well as one their game keeps.
- The world's owner **exports a player's heroes** from the Players tab (**Export heroes**): every
  hero of theirs kept there, in one file, to give them or keep. It's a copy, for safekeeping: the
  heroes stay in the world.

**Each hero's own id** (client/js/core/guid.js): every hero a world keeps has one (`hero.guid`),
given when it's first kept, or the first time one kept before ids is given back. A hero brought
in from a player's game (their first, where the rules allow it; or the hero of a world brought to
the server, below) is a copy, the world's own from then on: an id of its own, and the one it was
copied from as its `origin`. A new hero made with the look of one a player has is new: an id of
its own and no origin. A visitor's hero, in a world whose players bring theirs, keeps its own id.

A hero kept by an older version of the game, or brought in from an older file, comes in as this
version plays them: whatever it no longer has (things, spells, skills, callings, a people or a
weapon) is left out or put right, and the world's journal says what. Brought in from a file, the
game says it first.

A world with nobody in it waits 2 minutes, then it's saved and **set aside**: it uses nothing
until someone comes in. Two worlds run at once by default (the page says how many the computer can
take); a third waits its turn. While anyone's in a world, the computer is kept awake.

**How many players.** Two of the server's settings say how many it takes: **The most players in
all its worlds together at once** (`playersAtOnce`, 64) and **The most players any one world here
may take at once** (`mostPlayersCeiling`, 8). Each can be lowered and neither can be raised: 64
and 8 are the most they go to, by the page, by the API or by `server.json` written by hand (a
server whose file asks for more won't start, and says why). Eight is the game's own number, each
player's game playing a copy of the whole world. A world's own **Most players** goes no higher
than the server's ceiling when the world's made or changed; a world whose setting is above it
already (the ceiling lowered since, or the world brought from elsewhere) keeps its setting and
takes the ceiling. The game is told the ceiling (the status card's `server.mostPlayers`) and
offers that many to whoever makes a world from it (**Host on a Server**), as the management
page's **Make a world** does. The ceiling takes hold at once for whoever asks to come in; a
world's own thread hears of it when it's next started.

Players add the server in the game's **Multiplayer**, **Known Servers** (by its address, from an
invite link or QR code, or from the servers found nearby on the Wi-Fi), then come into a world in
**Join a World Hosted on a Server** with its key or short code, or make one in **Host on a Server**
with a creator key or the admin key (or none, where the server lets any player make worlds:
below), or bring one of their own there (below). Opening the game from the server's own address
adds it by itself (Getting people in, below). Every game knows one server from the first, the
default server (`https://pellagos.duckdns.org:8480`): Known Servers can forget it, and add it back.

## Getting people in

The quickest way for each, the commonest first. An invite link opens the game from the server
itself, so a player's game is always the server's own version. Once the server's open to the
internet ([Reaching it from the internet](#reaching-it-from-the-internet)), the link carries its
internet address (`https://pellagos.duckdns.org:8480/…`, say) and works from anywhere. Until
then it carries the server's Wi-Fi address and works at home alone, and wherever it's shown, it
says so.

### Running the server

| To | Do this |
| --- | --- |
| Invite people into a world | The management page's **Worlds**, the world's **Invite players**: copy the link and send it, or let them scan its code. One link does for everyone you send it to. |
| Have a world anyone can drop into | The world's **Settings**, **Open to anyone** (below). Whoever opens the server's address sees it, and joins it with a tap. |
| Let a friend run a world of their own | **Settings**, **Creator keys**: make one and send it. In the game's **Multiplayer**, **Host on a Server**, they make a world, or bring one they've played alone (**A world from this device**), and own it. |
| Let anyone make worlds of their own | **Settings**, **Let any player make worlds here**, and how many each and in all (*Players making worlds*, below). |
| Stop a link that's gone too far | The world's **Invite players**, **Replace the link**. The old one lets nobody else in. Everyone who came by it keeps their place, and comes back as before. |
| Keep someone out | The world's **Players**: **Send out**, or **Ban**. |

### Owning a world

In the game, in the world: the menu's **World**, or **World** at the top of the party menu.

- **Invite link**: the world's link, copied at once, with its code to scan, **Share…** on a phone,
  and **Replace the link**. It's the same link the management page gives.
- **Open to anyone**: the switch (below).
- **Delete this world** (its owner alone, never a trusted player): what goes with it said first,
  then its name typed to be sure. Everyone in it is sent out ("That world was deleted"), its
  owner's game too, back to the title; every key, ticket and invite to it stops, and each player's
  game forgets what it held for it. The server keeps a backup of it (`backups/<id>/`, as any
  deletion does), for the server's owner. A world a player made with no creator key is room for
  another once it's deleted (*Players making worlds*).
- **Make a short code**: for someone who has the game open already, typed in Multiplayer, Join a
  World Hosted on a Server (the server's **Enter a short code**). It works once, for half an hour.
  Host on a Server makes one too, as the world's made.

Nothing in the game stops a world anyone else is in: there's no pausing it for everyone, for its
owners or anyone (the scaling plan's 2-7). To stop one that people are in, use **Stop with
notice** on its card in the management page: everyone in it is told at once that it'll be stopped
in 60 seconds, and then it's saved and set aside, as **Set aside** does without the notice
(`server/manage.js` `stopSoon`, `STOP_NOTICE`; `POST /worlds/:id/stop`). Resting passes no time
either while anyone else is in it (docs/GAME.md *Passing the time*). Alone in it, your menu stops it, and so does your
page hidden (its rule **Stopped while its one player's page is hidden**, on unless you turn it off).

A player who does nothing for a while is marked away, and later sent out of the world: after 10
and 30 minutes unless the world's settings say otherwise (**awayAfter**, 1 to 120 minutes, and
**outAfter**, 1 to 720; never sent out sooner than marked; a change is taken when the world's
next opened). One marked away isn't counted in a fight's size, and has no share of what falls by
them, till they do something again (docs/WAR.md, *Away from the game*).

**Coming in, in turn.** Everyone who comes into a world is sent the whole of it, which is the
dearest thing its thread does for one player. So a world lets two come in at once (its setting
`welcomes`, 0 to 8; 0 lets any number, as it was before there was a setting): the rest wait in the
order they asked, are told their place ("Others are coming into that world: 2 before you."), and
are let in as places free, together where there's room for more than one, all from one taking of
the world. A place frees when a player's game says it has finished loading, when they leave or
their link is gone, or after a minute. The setting is changed with a world's other settings
(the management page's world, **Settings**, among its rules; or `PATCH /api/v1/worlds/<id>` as its
owner, `settings: { welcomes }`), and a world kept before there was one has 2. A world a player hosts in their own browser doesn't queue: each is welcomed at
once.

**Their ground made first.** A world keeps the ground and the navigation round the players who are
in it and lets the rest go, so one who came back to where no one was came to ground the step they
arrived in had to make: a step of a quarter of a second, 25 coming back to 25 towns. So while
anyone waits in the line the world is told where each will stand (a kept hero's place when they
left; a newcomer's, their people's starting town), and between its steps it makes what they'll
want there, after the ground next to the players already in: the chunks within two of them, the
ground their town will stand its soldiers and townsfolk on as they arrive, and the navigation
within 96 m. One whose ground isn't made yet when their turn comes waits a look longer (a look is
25 ms), and those behind them whose ground is made are let in meanwhile, so the order may differ
from the order they asked in; they keep their place in the line. No one waits for ground more
than a minute after asking: then they're let in as they always were, and the step makes what's
missing. Nor while the world's clock is stopped (no one in it yet has finished loading): no step
can be held up then, and the ground is made while the first to come load. One coming to where
others already are waits for nothing. What's left for the step after they arrive is the people
themselves: a town's soldiers and its townsfolk are still brought out then, a few milliseconds a
town (generated/multiplayer_scaling_plan.md, `1-26`, has what was measured).

**Its first frame, before anyone's ready.** A world's clock waits for its first player's game to
say it has finished loading. In a world played by views, that game is made on its first frame, and
a frame is made only of a step. So with no one ready the world plays the few steps it takes to
send a game still loading its first three frames (`server/world-worker.js` `FIRST_FRAMES`), and
then stops again till it's ready: it doesn't go on round a hero no one's playing yet. Three,
since the first says who its hero is and needn't say where they stand, and the game's made round
where they stand. (Each waited on the other till the minute was up, in every
replicated world with no one else in it: "Building the world you've joined", for 61 seconds.)

As a world is opened, the same is done for the heroes who were last in it, for its first minute:
whoever its save still had in it (a server that stopped without their leaving), or else the
heroes it kept last, those kept within ten seconds of the latest (a world set aside keeps
everyone in it together), where each was. So when a server is restarted and its players all come
back at once, the ground they come back to is being made from the moment the world opens, not
from the moment each is let in. A world whose players bring their own characters keeps no heroes,
so only the first of those is done for it.

### Playing

| You have | Do this |
| --- | --- |
| An invite link | Open it, or scan its code. The game opens from the server. The first time, you make a character for the world, then you're in. |
| Only the server's address (`pellagos.duckdns.org:8480`) | Open it in a browser: `https://` from the internet, `http://` on its Wi-Fi. The title shows the worlds on it. One open to anyone, tap and you're in; any other, ask its owner for the link. |
| Been in before | Open the server's address again (or the link): your world's on the title. Tap it. Your game keeps a ticket, on that device. |
| A new phone or browser | Ask the world's owner for the link again. Or, on the old one, Multiplayer, Known Servers, **My servers and tickets**, and bring the code to the new one. |
| A short code | Multiplayer, Join a World Hosted on a Server, the server's **Enter a short code**. |

The game's **About Multiplayer** (Multiplayer, on the title) tells players all of this, with
pictures of who links to whom, examples of each kind of link, address and code, and what to do
when a world won't join.

### Open worlds

A world **open to anyone** lets in whoever comes without a key. It's shown to everyone who opens
the server's address (as a listed world is), and joined with a tap. Each newcomer comes in by its
**open door**, a key of its own among its keys ("Anyone (an open world)"), and is given a ticket
like anyone else, to come back by. No more than 20 newcomers an hour come in by it, nor 3 from one
address, and bans hold as ever. Turned off, nobody new comes in without the link, and those
already in can still come back; to keep them out too, revoke the open door under its **Keys**.
Its owner turns it on or off from its Settings on the management page, or from the game's World
panel, whenever they like. The game's lists say which each world is: "Open to anyone: tap to
join", "Needs a key: ask its owner for an invite link", or "Offline for upkeep".

## Reaching it from the internet

From the Wi-Fi, players use the addresses on the Overview. From the internet, the server answers
over TLS alone, once it has a certificate and it's **Open to the internet** (the Overview's
internet panel):

1. **A way in.** A free certificate from Let's Encrypt, which the server gets and renews itself:
   with a free DuckDNS name (the simplest), a domain of the owner's own on Cloudflare or deSEC, or
   the home's IP address. Or a certificate of the owner's own. Or, for a home whose provider shares
   its address (CGNAT), **Tailscale Funnel**, which needs Tailscale installed and signed in.
2. **The router.** The server asks it to let players in (PCP, NAT-PMP or UPnP). If the router
   won't, the page says which port to forward by hand.
3. **Tested from outside.** The game's **Test from outside** (Multiplayer, Known Servers), from a phone on its mobile data,
   tries every way in and tells the page how it went.

**What's in front of the tunnel's port** (`server/guards.js` `FRONTS`; the scaling plan's 6C-1).
With **Let the internet in through a tunnel** on (`funnel`), the server listens on its tunnel
port, on the computer alone, and takes everything that comes there for the internet's. Settings'
**What's in front** (`front`) says who brings it:

| Front | Who runs it | The one header believed for a visitor's address |
|---|---|---|
| `funnel`, Tailscale Funnel (as shipped) | The server asks Tailscale itself | `X-Forwarded-For`, its last address |
| `cloudflared`, Cloudflare Tunnel | The owner, pointed at `http://127.0.0.1:<tunnel port>` | `CF-Connecting-IP`, one address |
| `proxy`, a reverse proxy of the owner's | The owner, pointed at the same | `X-Forwarded-For`, its last address |

- **One header a front, and no other.** A visitor can write any header they like; the front
  overwrites or appends only its own. Behind Cloudflare an `X-Forwarded-For` is passed on with
  whatever the visitor put in it, so it isn't read there. Where the front's header says nothing
  usable, the visitor's address is "tunnel": still the internet's, never home's.
- **No header at all on a direct connection.** There, where a request is from is its socket's own
  address, whatever its headers claim.
- **Its name.** Funnel's is found by asking Tailscale. For the other two, give **The name the
  internet reaches this server by** (`frontHost`: `pellagos.example.com`); the server answers to
  that name through the tunnel, lists `https://` that name among its addresses, and lets pages
  from it use it. Until it's a host's name, the server isn't reached through its front, and the
  internet panel says so. The front's own TLS is the visitor's: the tunnel's port is plain.
- **Changing the front, its name or the tunnel's port** sends out whoever came in through it and
  opens the tunnel again as it's set.
- **Tailscale asked again** after a failure in 1, 5 then 30 minutes, each a fifth sooner or later
  by chance (`FUNNEL_TIMES.jitter`), so servers that lost a tunnel together don't all ask at once.
- A proxy of the owner's must append the visitor's address to `X-Forwarded-For` itself (nginx's
  `$proxy_add_x_forwarded_for`, Caddy by default), and nothing but it may reach the tunnel's
  port: it listens on the computer alone for that reason.
- **A visitor's country** (the plan's 6B-20). A front that says one is believed for it, in its
  one header for that: Cloudflare Tunnel's `CF-IPCountry`. The guard's answer has a `country`
  only behind such a front (two capitals, or null where Cloudflare couldn't tell: its `XX`, and
  `T1` for Tor); nowhere else is any header's say of a country read. Nanny Mode goes by it
  before the country file, and in place of it: where the front couldn't tell, the country is
  unknown, and the file isn't asked (a Tor exit's address is in some country's range).

**Close to the internet** stops answering it at once.

## Bringing your own world

Each world a player plays in alone is kept on their device (docs/GAME.md, "Characters and worlds
on this device"): its land (its seed), and the war going on in it. **Host on a Server**, **A world
from this device**, in the game's Multiplayer, makes one of those a world of the server's. The
game says how, as it goes:

1. **Which world, as whom.** Each world on that device is listed with each of their characters
   who's been in it ("Thornvale, as Ada"): the one chosen goes with it. One on another device or
   in another browser is exported there while they're in it (Characters on this device, Export)
   and imported here first (Characters on this device, Import from a file): their world comes
   with them.
2. **A key that makes worlds here:** the admin key (on the server's Wi-Fi alone), or a creator key
   its owner made for them (Settings, Creator keys); or none, where the server lets any player
   make worlds (*Players making worlds*, below).
3. **Its name** (the world's, to start with), and whether others make new characters
   there (made here) or may copy one of theirs in (copied in).

The server makes a world with the same seed (its home people the character's), its war carried on as it stood (and its
legends, the rare encounters met there: docs/WILDS.md *Rare encounters*), and
the rest made from the seed, as the game makes it each time it's loaded. Its heroes are kept by
the world, and a copy of the character is the first of them (it never leaves the world), put right as this version of the game plays
them, as a character file is (what changed is said to the player, and in the world's journal).
Whoever brought it is its first player, its owner, by the owner's key: their game keeps that key
and their ticket, says what came of it, and goes straight in to their character. The character on
their device is left as they were, and so is the world: from then on there are two of each.

It's refused, and nothing's made, for a key that makes no worlds; a game of another version than
the server's (the game says what to do: export the character while they're in it, open the game
from the server itself, import them there, and bring the world that comes with them from there); a character kept by a newer game
than the server plays (it updates itself overnight, or **Update** does now); or more than 16 MB
sent. (`POST /api/v1/worlds/bring`, the game's `ServerClient.bringWorld`: server/manage.js
`bringSolo`, server/reopen.js `importSolo`.)

## Players making worlds

**Settings › Let any player make worlds here** (`anyoneMakes`, off unless it's turned on): any
player may make a world here from the game (Multiplayer, Host on a Server: a new one, or one of
theirs brought), with no creator key, and own it, as whoever makes one with a key does.

- **Known by their own identity.** The game shows the player's identity's proof with it (signed
  for this server, fresh, good once: *Worlds and who comes in*), and the world's kept with their
  player id (`maker` in its `world.json`); its journal and the management page say who made it
  ("Wren (a player, 1f0c…)").
- **How many.** Each player makes **How many worlds each player may make that way** (`madeEach`,
  1 unless it's set) and all players together **How many in all** (`madeMost`, 20), counted from
  the worlds kept: one deleted (by its owner, in the game's World panel, or on the management
  page) is room for another. One address makes 3 an
  hour at most (server/api.js `MADE_PER_HOUR`). Worlds made with a creator key or the admin key
  are never counted.
- **Said to the game**: the server's card says so (`server.makers`: how many each, and how many
  more in all), and the game's Known Servers and Host on a Server say which servers let anyone
  make worlds. Turned off, the game asks for a creator key, as ever: "Making worlds here needs a
  creator key from the server's owner" (`maker`); else, when one can't be made, why (`unproved`,
  `made-each`, `made-most`, `wait`: server/access/policy.js `REFUSED`).

## Players' own worlds

A player who opens their own game's world to others (the game's **Host on this Device**, or its
menu's **Invite others**) through the server (its **broker**: the game says which server, and the
player may choose another) can list it there, and others join it point to point (WebRTC), looking
for its code on the same server (**Join a World on another Device**). The server takes the game's
calls from its own pages and the game's website (GitHub Pages) alone: a game opened from another
server's page plays on it from its own page (Known Servers, **Open the game from this server**). When their games can't
connect directly, the server relays them, 1 to 5 KB/s for each player who's joined (standing
about, to fighting: docs/WAR.md, *What's sent, measured*). The
**broker** and **relaying** settings turn either off.

What the server sends a game is compressed when it's long (the world, as a player comes in or is
sent it again: 80 to 300 KB of text, a sixth of that on the wire, for a millisecond or two of
the server's time), for every browser that offers it, which all do. The **compress**
setting turns it off, for those who connect after it's changed.

A world stays listed while its host's link is open. It's taken down at once when its host closes
it to others (the game withdraws it). Otherwise it's kept for a while, and those in it told it's
away (`server/broker.js` `BROKER_LIMITS`):
- **45 seconds** (`expire`) when the host's link drops without a word, to come back on a new one;
- **two minutes** (`reloading`) when it closes without withdrawing it (the host's page closing or
  reloading), long enough for the game started again to load the world and take the listing back
  under its code (docs/GAME.md, *Back into a world*). Taken back that way, afresh, those in it are
  told to come in again (`closed again`), and the game goes straight back in.

**How they're played, counted.** A host says how its world's played as it announces it
(`netcode`: `lockstep`, which the game calls Classic, or `replicated`; one that doesn't say is
lockstep). The broker counts the worlds open through it by that, listed or by code alone
(`counts()`), and the server reports it at `/metrics` as
`pellagos_hosted_worlds{kind="lockstep"|"replicated"}`: the count the scaling plan's gate (d) reads.

## Archives

**Settings › Archive › Archive everything** downloads the whole server as one file
(`<name>-<when>.pellagos-archive`): every world (its saves, the heroes it keeps, its keys' and
tickets' hashes, its players and bans, its journal), the server's settings, its admin key and
creator keys (their hashes), its certificates, its journal, and the key it proves its id with.
Every world going is saved first. Not its backups, the versions updates installed, nor a DNS
host's token (give that again on the Overview). Keep it as you'd keep a password: whoever has it
can stand in for this server.

**From an archive** (Settings › Archive): choose it and **Open it**. The page lists its worlds,
each with what will happen to it: carried on as it was, or (saved by a version of the game older
than this one can bring forward) its land started afresh from its seed, its war and its kept
heroes kept. Then either:

- **Restore everything**, on a server with no worlds of its own (a fresh install): the server
  starts again with everything as it was in the archive, the same server to players' games
  (its id), whose keys and tickets all work, and whose admin key is the archive's. What was here
  is kept in `backups/server/<when>-before-restore/`. An archive made by an older server is brought
  forward as it's opened, as any data folder is.
- **Bring them in as new worlds** (those ticked): each a new world here, with keys of its own,
  shown once. The keys it had don't work here.

From Terminal, with the server stopped: `node server/world.js --archive <file or folder>` makes
one from the data folder (`--data` for another), and `--restore <archive>` stages one to be put in
place when the server next starts (refused where there are worlds, but with `--replace`). On a
Mac, the app's **Uninstall…** and the installer's `--uninstall` offer to make one, in Documents,
before everything is taken away ([MAC_APP.md](MAC_APP.md#updating-and-taking-it-off)).

## Keeping worlds safe

Every world keeps:

- **Its latest save** and the **5 before it** (autosaves), saved each war turn while it runs (four
  steps after the turn, a fifth of a second: the turn's own step is the world's longest already,
  and the save is written straight from the world with nothing copied first), when it's set
  aside, and when the server stops. A save that won't read is passed over for the newest
  that does, and the journal says so. The server's **saveEvery** setting saves it twice a
  turn, the second half a turn after the first, so a world that stops dead has lost half a
  minute at the most, where a minute (the scaling plan's 6D-7; `server/keeper.js`). Each save
  writes the whole world out in one step of its thread, so twice as often is twice that: a
  few milliseconds with 25 players, about 20 with 50, and 40 to 55 with 100 spread over the
  world, which is a step's whole 50 (measured on a 4-core container; the histogram
  `pellagos_world_save_step_seconds` says what it is on yours). The five autosaves then go
  back two and a half minutes. A world takes the setting when it's next started.
- **Backups:** one an hour (the last 12 kept) and one a day (the last 7), and one before anything
  that can't be undone: a restore, a fresh start, an update, a deletion. **Back up now** makes one
  by hand. Those made by hand or before something are kept until they're deleted.

A world is restored from any backup on its Backups tab: it's set aside, backed up as it is first
(so a restore can be undone), then put back. Its keys, players and journal stay as they are now.

**Export** (on the world) downloads it as one file, `<name>-<when>.pellagos.json.gz`: what it is,
its latest save, and the heroes it keeps. **Or bring a world in** (New world) takes such a file, from
this server or another, and makes it a new world here with keys of its own (the keys it had don't
work here). A file from a newer server is refused, saying so; one bigger than 64 MB isn't read.

A world kept by an older version of the game is brought forward when it's opened. One that can't
be (none of its saves read, or it was saved by a version older than this one brings forward) can
be **started afresh** from its seed (its Backups tab, **Start it afresh**), keeping its war and its
heroes, with a backup first. One brought in from a file or an archive that's too old is started
afresh so as it's brought in, and the page says so. Every step that brings a save forward is kept
from one version to the next, so nothing saved since this was written is ever too old.

## Off-site backups

Everything above is kept on the server's own disk, and goes with it. **Off-site backups**
(Settings; `server/offsite.js`, the scaling plan's 6C-6) has the server put, every hour, all it
would take to bring it back on another computer in a bucket of yours: Cloudflare R2, Backblaze B2,
Amazon S3 or anything else that speaks S3. It's off, and nothing's sent anywhere, until you set a
bucket.

**Setting it up.** Make a bucket at the service you choose, and a key for it that can write and
read objects in that bucket (it need not list or delete). The service gives an address, a key id
and a secret key. On the management page's Settings, under **Off-site backups**, open **The
bucket** and give:

- **the bucket's address**, its endpoint and then its name: `https://<endpoint>/<bucket>` (R2:
  `https://<account id>.r2.cloudflarestorage.com/<bucket>`; B2:
  `https://s3.<region>.backblazeb2.com/<bucket>`). A folder after the name puts the sets in it;
- **the key's id** and **its secret key**;
- **its region**, only if the address doesn't say it (R2's is `auto`, which is what's used when
  nothing says).

The first time, the page shows a **recovery key**, once. Every set is sealed with it on this
computer before it leaves (AES-256-GCM), so whoever runs the bucket can't read a set; and neither
can you without it. Write it down and keep it somewhere that isn't this computer. **Make a new
recovery key** makes another (sets sealed before then still need the old one). The secret key and
the recovery key are kept in the system's keychain on a Mac, and elsewhere in a file only the
server's account reads (`certificates/tokens.json`): never with its settings, in its journal or
its log, and never in a set or an archive.

**What a set holds.** The server as an archive (*Archives*): its settings, what it proves itself
with, and every world's folder with its heroes and its latest save. Each running world is saved
first. A world's five older saves are left out (the sets of the hours before stand in for them),
as are the backups and what an archive leaves out. Where the server keeps a database (**storage**:
*A world's store*), a whole copy of it, taken in one read, goes beside the archive.

**What the bucket ends up holding.** A set is put under the hour it was made, by UTC
(`hourly-00.pgos` to `hourly-23.pgos`: each is written over a day later), the first of each day
under its weekday too (`daily-0.pgos`, Sunday, to `daily-6.pgos`), and a small note of which is
newest (`latest.json`, not sealed: a name, a time and a size). So it holds at most 31 sets, never
grows past that, and the server never needs to delete anything there. The bucket's own charges,
if it has any, are yours: both R2 and B2 have a free allowance of 10 GB at the time of writing.

**How it stands** is on the same panel (when the last was sent, how big, and why the last try
failed if it did) and in `GET /api/v1/server/offsite`. **Send a set now** sends one without
waiting for the hour. A set that can't be sent is tried again ten minutes later; after six hours
with none, an alert tells you (*Alerts*).

**Bringing a server back from its bucket.** On the new computer, with the server installed and
not running:

```
PELLAGOS_OFFSITE_KEY_ID=<the key's id> \
PELLAGOS_OFFSITE_SECRET=<its secret key> \
PELLAGOS_OFFSITE_RECOVERY=<the recovery key> \
node server/world.js --restore-from https://<endpoint>/<bucket>
```

The keys are read from the environment, never the command line (which others on a computer can
read); `PELLAGOS_OFFSITE_REGION` gives a region where the address doesn't say. It fetches the
newest set (or the one named: `--set hourly-13`, `--set daily-2`), opens it with the recovery
key, and stages it as `--restore` stages an archive: put in place when the server next starts,
what was there kept in its backups, and refused where there are worlds already unless
`--replace` is given. The worlds come back from the set's files, as from any archive, and the
server makes its database anew from them; the set's own copy of the database is kept in
`backups/server/<when>-offsite/` and not put in place. The bucket's key isn't in a set: set the
bucket again on the page to carry on sending sets from the new computer.

What a set can't bring back is what happened after it was made: at most an hour, where sets are
being sent.

## Updating

**Settings › Updates** says which version this is. Once a day (the **Check once a day** setting),
the server asks the project's releases whether there's a newer one, and if so shows it with its
notes. **Check now** asks at once.

**By itself, overnight** (the **Install new versions by itself** setting, on unless it's turned
off): from 3 in the morning for two hours (this computer's time; the hour's its own setting), the
server asks the releases again and installs a newer one once nobody's in, as **Update** does
below, every world backed up first. It looks every 10 minutes then, so a player still in at 3
only puts it off. That's as it ships. With the `updateNotice` setting above 0 it doesn't wait for
them: it gives whoever's in that many minutes' notice and updates when it runs out
(*Restarting, with notice*, below). It never tries again a version that failed (rolled back, or stopped in the last
12 hours): the next one, or **Update**, does. The computer has to be awake then: on a Mac kept as
a server, turn on **Prevent automatic sleeping when the display is off** (System Settings ›
Energy). The journal (Activity) says when it did.

**Update** (on the Mac app's server, or one unpacked from a release):

1. With nobody in, begins at once. With players in, the page offers **Update with 5 minutes'
   notice** and **With 15 minutes' notice**: the new version is downloaded and checked first
   (step 2), then everyone in is told the server restarts for a new version, and when the notice
   runs out they're sent out to come back by themselves (*Restarting, with notice*, below). The
   notice taken back, nothing's installed. With no notice asked for it's refused while players
   are in, as it always was.
2. Downloads the new version and checks it's the project's: that its archive is the one GitHub
   has for the release (the SHA-256 GitHub keeps for it, as the Mac installer checks its zip); or,
   on a server with the project's release key (below), that the project signed it. One that isn't
   is never installed.
3. Sets every world aside and backs it up, and backs up the server's settings, keys and
   certificates.
4. Unpacks the new version beside this one (in the data folder's `versions/`: the app itself is
   never changed), then saves every world, stops, and starts again as the new version.
5. The new version brings every world forward to itself before anyone's let in, then says it's
   running.

If the new version fails to start or to bring a world forward (or says nothing for 3 minutes), the
server goes back to the version before, puts the settings and every world back from the backups
made in step 3, and the page says why. The version before stays until the next update.

The management page follows it as it goes: what it's doing (downloading, checking, backing up,
unpacking, saving every world and starting again), then "Starting again as the new version…" while
the server's down. The server back doesn't answer the page loaded before it started again (its
cookie, or from the Wi-Fi its session, went with the server before), so the page loads again by
itself, on Updates as it was, and says how it went: "Update complete: this server is now version
2.0.2379 (it was 2.0.2371)."; or, gone back, that the update didn't go, and Updates says why. From
the Wi-Fi it asks for the admin key again first. Not back in 15 minutes, the page says so (open it
again; if it doesn't open, start the server again). Restoring the whole server (Archive) the same. The menu-bar
app says **Updating** meanwhile. As it's the same Node, macOS's firewall shouldn't ask again; if
it does, allow it.

A server run from **a copy of the repository** shows the commands instead (`git pull`, then start
it again).

### Releasing

Nobody has to: the **Mac app** workflow (`.github/workflows/mac.yml`) releases each change to
`main` that changes what the app holds (the game, the server, the app). It builds the app on
GitHub's Macs, tests it (opened, its server answering, quit with every world saved; the installer
run each way it installs), then publishes it as a GitHub release tagged `server-v<version>`: the
app's zip (`Pellagos-Server-<version>-arm64.zip`, which the Mac installer installs) and the server's
archive (`pellagos-server-<version>.tar.gz`, which servers update to), with notes from the pull
requests merged since the release before. The version is `package.json`'s major and minor and the
count of `main`'s commits (2.0.4123), so each is newer than the last; bump the major or minor in
`package.json` to say a release is a big one. The newest ten releases are kept. **Run workflow**
on the Actions tab (Mac app, on `main`) releases `main` as it is.

GitHub keeps each release file's SHA-256, and the installer and servers check what they download
against it: that's what they trust, the project's releases on GitHub.

**The release key** (optional) adds the project's own signature, which servers then require. Once:
`npm run release-key -- --new ~/pellagos-release-key.pem` makes an Ed25519 key pair: the private
half where it's told (never in the repository; keep a copy elsewhere too), and the public half in
`server/update/release-key.pem`, to commit. Put the private half's text in the repository's Actions
secret `PELLAGOS_RELEASE_KEY`, and the workflow signs each release's archive
(`pellagos-server-<version>.tar.gz.sig`). A server with the public half updates only to a release
the key signed; one made before the key was goes on checking GitHub's SHA-256.

## Restarting, with notice

A server restarts for one of three reasons: a new version (above), its keeper asking, or, if
it's set to, having run a given number of days. Whichever it is, players are never dropped
without a word (`server/manage.js` `drain`; generated/multiplayer_scaling_plan.md 6C-3, 6C-4):

1. **Notice.** Everyone in every world is told now ("The server restarts in 15 minutes..."),
   and again at 5 minutes, 1 minute and 10 seconds. The usual notice is 15 minutes, an urgent
   one 5; with nobody in there's none to give.
2. **Its last minute:** nobody new is let in (`server-restarting`: "The server's restarting: try
   again in a minute."), so no one comes in only to be sent out.
3. **Run out:** every world stops as it stands (its pause "restarting"), every player's link is
   closed saying `server-restarting`, every world is saved, and the server stops with the exit
   code its launcher starts it again on (75).
4. **Back:** each player's game goes back in by itself, as who they were, trying again for
   three minutes with waits that differ from player to player (docs/GAME.md *Back into a
   world*, *A server's restart*). The drill (*Server tests*, below) measures it: 25 players are
   back within 30 seconds at the 95th percentile, no character lost.

**Settings › Restart** on the management page: **Restart now** with nobody in; with players in,
**Restart with 5 minutes' notice** or **with 15**. While it's counting down the panel says when
it restarts and who's in, and **Take the notice back** calls it off (everyone's told it won't
restart after all) until it runs out. A server that wasn't started by its launcher (run by hand
with `node server/serve.js`) can't start itself again, and the panel says so.

**By itself.** Three settings, all in Settings:

| Setting | As it ships | What it does |
|---|---|---|
| `updateNotice` | 0 | With players in at the update hour, install a new version anyway after this many minutes' notice (1 to 60). 0: wait for a night when nobody's in |
| `restartEvery` | 0 | Restart once it's been running this many days (1 to 90), at the update hour; an update's restart starts the count again. 0: never |
| `restartNotice` | 15 | The minutes' notice that restart gives whoever's in (1 to 60); with nobody in it restarts at once |

It ships never restarting by itself. A server that's well doesn't need to: nothing in it wears
out with time. The reason to turn `restartEvery` on is a leak, and Health shows one: the
server's or a world's memory climbing week on week in the last week's chart. Turn it on then
(7 is a week), and report the chart.

The routes are the admin's alone: `GET /api/v1/server/drain` (whether it can restart, who's in,
a notice counting down), `POST {minutes}` (0 to 60) and `DELETE` (taken back).
`POST /api/v1/server/update` takes `notice` beside `version`.

## Where things are

The data folder is `~/Library/Application Support/io.github.hoffspot.pellagos-server` on a Mac,
`~/.local/share/pellagos-server` on Linux (or under `$XDG_DATA_HOME`), and
`%APPDATA%\Pellagos Server` on Windows.

```
VERSION                  how the folder's laid out, and the server that laid it out
server.json              the settings
secrets.json             the admin key's and creator keys' hashes (never a key as it is)
identity.key             the server's identity (the key it proves its id with)
certificates/            its certificates, and the DNS host's token where there's no Keychain
journal.log              what's happened to the server
players.json             the players it knows, across its worlds
reports.json             reports of players from its public worlds (kept 12 months)
audit.jsonl              what's been done about players on the Moderation tab, or by the server to one flooding (kept 12 months)
anomalies.jsonl          how much each player did in each hour of a public world (kept 30 days)
networks.json            networks a ban has closed to newcomers (kept 7 days), and newcomers by address (kept a day)
blocked-words.txt        your own words for the public worlds' filter, one a line (optional)
chat/<world>/            what's said in its public worlds, a file a day (kept 30 days)
history.json.gz          how it's been running, for Health's charts (the last day and week)
device-tests.json        the device tests' results players' games have sent, plain JSON (the newest 500, till they're cleared: Device tests, below)
server-tests.json        the results of the server's own tests, run from the management page (the newest 40: Server tests, below)
performance-runs.json    the performance tests' runs, each with its statistics (the newest 12: Performance testing, below)
gates.json               what you've said is done of the plan's gates (a) and (b), with who and when (The first replicated world, below)
canary.json              people's time in its replicated worlds, and how often one was sent their view again (gate (b), below)
gate-baseline.json       this computer's first run of Stage 1's gate that missed no line: what every gate run here after is held to (Server tests, below)
critical-tests.json      the last capture of the critical tests: when, by whom, and how each run ended (Capture Critical Testing Data, below)
restore-drill.json       how the last restore drill went, and when the backups were last proved to restore (The restore drill, below)
offsite.json             the off-site set's bucket (its address and its key's id, never its secret) and how the last went (Off-site backups, above)
pellagos.db              the server's database, only with storage set to keep one beside the
                         files (A world's store, below): each world's heroes, saves and ledger, the
                         server's own players, reports and audit log, and how the two compare
worlds/<id>/             each world: world.json, state/ (its save and autosaves), heroes/,
                         access.json (its keys' hashes, players, bans), journal.log,
                         crashes.json (its last crash reports), measures.json (its last
                         measured runs)
backups/<id>/            each world's backups; backups/server/ the server's own (its players,
                         reports and audit log daily, <when>-records, the newest seven; and
                         what's made before an update, a restore or a step of the folder's layout)
versions/                versions installed by updates (current.json, last.json)
```

Back it up with the rest of the computer, or have the server put a sealed copy of what matters
in a bucket of yours each hour (*Off-site backups*). The Mac app's log is in
`~/Library/Logs/io.github.hoffspot.pellagos-server/server.log`.

On Linux installed as a service (*On Linux*), the data folder is `/var/lib/pellagos-server`.

**A world's store** (`server/storage/store.js`; the scaling plan's 6D-1 to 6D-3). The server
reads and writes three things of a world through one interface, its `store`: its players' heroes
(`store.characters`), its own state (`store.world`: `state/`'s save and autosaves) and a ledger
of what changes hands (`store.ledger`). Nothing outside `server/storage/` reaches a world's
heroes or state any other way (`test/store.test.js` holds that).

How they're kept is the server's **storage** setting (Settings; `storage`), which takes effect
when the server next starts:

| Storage | What it does |
| --- | --- |
| **Files alone** (`files`, as shipped) | The files above, kept as they've always been. No database is made, and no ledger is kept |
| **Files, with the database beside them** (`both`) | Everything's written to the files and then to `pellagos.db` in the data folder, the same bytes. Every read is made of both and compared. The files' answer is the one used |
| **The database's answers** (`sqlite`) | The same, but the database's answer is the one used. The files are still written, so backups, exports and archives are whole. To try it, not yet for a server players rely on |

`both` is how the database earns trust before anything moves to it: a week with no mismatch is
what the plan asks for. Health's **The server and its computer** has a **Storage** line with how
many reads were compared and how many disagreed, and lists the latest that did; `/metrics` has
`store_compared_total` and `store_mismatches_total`; and the alert **The database and the files
disagree** fires on any in the last 24 hours. A database that can't be written to never stops a
world: the files have the save, and the failure is counted as a mismatch.

A world's files are copied into the database when the server opens it (each start, in `both`),
and again after a backup is restored, so what's compared is what was written since. A world
deleted is taken out of the database too, and a hero a player deletes is deleted from both. The
database is SQLite through Node's own `node:sqlite` (Node 22.13 or newer; on an older Node the
server says so and keeps to files), opened once by the server and once by each world's thread,
in write-ahead mode with a busy timeout of 5 seconds. Every statement is in
`server/storage/sqlite.js`. An update leaves `pellagos.db` out of the server's own backup, and a
rolled-back update lets go of it: the next start copies every world's files into a new one.

**The server's own records** (`server/storage/records.js`; the scaling plan's 6D-5). The same
**storage** setting keeps three of the server's own files in the database too: its players
(`players.json`, each player's record with their Nanny Mode hold and age-check pass), its
reports (`reports.json`) and its audit log (`audit.jsonl`). Each is written to its file and then
to the database, only what changed. As the server starts, what the two have is compared record
by record, and again every six hours as the retention job runs, when what the server holds in
memory is set against the database. In `both` the file's answer is the one used and the database
is copied afresh from it at each start; in `sqlite` the database's is, and the file is still
written. A disagreement is counted and listed with the worlds' (Health's Storage line; it names
`server` where a world would be, and the record's id, never what's in it), and the same alert
fires. What can't be written to the database never stops the server: the file has it. Whatever
leaves a file leaves the database with it: a player forgotten as they ask, reports and audit
lines past their time. Files alone, as shipped: nothing's made. (The chat log, the anomaly log
and the networks' counts stay files alone.) Its tests are `test/records.test.js`.

**A trade kept whole, and nothing had twice** (the scaling plan's 6D-3 and 6D-4;
`server/ledgering.js`, `store.ledger`). A world is saved once a minute, and a hero is kept the
moment their player leaves. So a hero's record can be newer than the world's last save, and a
world that stopped dead and opened again from that save could have a hero ahead of it: with what
they picked up before leaving, which the save still has on the ground, or with their half of a
trade whose other half the save puts back. With the database on (`both` or `sqlite`), that can't
happen:

- **A trade is kept as it's made.** Both heroes as they then are and a row of the world's ledger
  (who gave whom what, under a key of its own) are written to the database in one transaction,
  in the step the trade's made in and before either game's told it's done. All of it is kept or
  none of it, and the same key twice changes nothing. The heroes' files are written just after.
- **Its files follow.** The heroes' files are written after, one after another. A world that
  stops dead between the two has them in the database and not yet in their files: its files are
  made sure of from the ledger when it's next opened, and before that whenever one of its
  players asks which heroes they have there (`POST /enter` of a world not going: `store.settle`),
  so a hero is never missing from their list meanwhile.
- **A trade that can't be kept stops the world.** If the database refuses the commit (a full
  disk, a spoilt file), the world's thread ends there: its journal says *A trade couldn't be
  kept*, the players in it are sent out (their games say the world broke), and it opens again
  from its last save, with neither half of the trade.
- **Every hero kept ahead of the save can be put back.** A player leaving is kept with a row of
  the ledger too, and every row holds what each hero was before it. Each save is marked in the
  ledger as it's taken, by its text's own hash.
- **A world opened from a save has its heroes as that save had them.** As a world's opened, the
  ledger finds the mark of the save it's opened from and undoes every row after it, newest
  first. Then the players the save has in the world are kept as it has them, as ever. The
  journal says *Opened from a save made before...* and how many heroes were put back. What's
  lost is what a world that stops dead always lost, the time since its last save (a minute at
  most), for everyone alike, those who left in that minute among them. A hero made new in that
  minute is put back to how they first came in.
- **An older save put back takes its heroes with it.** Restoring one of a world's autosaves
  (Backups) undoes the ledger back to that save's mark, so heroes kept since go back with the
  world. A save older than the ledger's marks (it keeps the last eight), or a backup, which has
  its own heroes, leaves the ledger with nothing more to undo.
- **A hero's taken home as the world's save has them.** Taking a hero home from a world that's
  going saves the world first.
- **Files a stop left behind are put right.** As the server opens a world, before it copies the
  world's files into the database, each hero the ledger's newer rows name is copied from the
  database to its file where the two differ. Once for each row; the journal says so.
- A player who leaves and comes straight back waits for their hero to be written before it's
  read again.

On files alone, as shipped, none of this changes: no ledger is kept, a hero kept as their player
leaves stands, and a world that stops dead inside that minute can leave something had twice.
That's the reason to turn the database on for a world strangers share.

The duplication suite (`test/duplication.test.js`, part of `npm run check`) holds it: the world
stopped dead before a trade's kept, after it and after its words have left; each of the five ways
a thing could be had twice; and a thousand seeded runs of joining, leaving, looting, dropping,
spending, trading and saving, stopped dead at random, after every step of which the gold there
is must be what was minted less what was sunk. The same through a running server is *a trade kept
whole* in `test/world-server.test.js`; the database's part is `test/ledger.test.js`.

And the trading soak does it to a real server from outside (`scripts/trade-soak.js`; `npm run
soak:trade`, or **Server tests › Trading while the server's killed**): a world server in a folder
of its own with players who only trade, its process killed dead again and again with no warning
and started again. Each time it's dead, what it kept is read: the heroes must have all their
gold between them, to the piece. It takes `--players`, `--kills`, `--every` (seconds between
kills), `--json` and `--out FILE`, and exits 1 if anything was wrong.

**A world's supply** (`server/supply.js`; the scaling plan's 6D-4). Each time a running world is
saved (and no more than once a minute), the server counts all the gold and all the things it
has: what its players carry, wear and keep in their stashes, what their hired adventurers are
owed and wear, what lies on its ground, and the same of every hero it keeps for a player who's
out of it. The two totals are on `/metrics` as `pellagos_world_gold` and `pellagos_world_items`,
by world. Gold is found and spent all the time, so the totals drift; what they're for is the
alert **A world's gold or goods have leapt**, which fires when either at least doubles within an
hour (and rises by at least 5,000 gold or 500 things, so a new world filling up isn't one), and a
graph for a human to look at. It works whatever the server's storage. The proof that nothing's
had twice is the duplication suite above, not this count.

**Trading turned off in a world.** Each world has a rule, **Players may trade with each other**
(`trading`, on as it ships; a world's Rules on the management page, or `settings: { trading }`
to the API), whatever the server's storage. Turned off, it takes effect at once, with players
in: nobody can ask a new trade, and whoever tries is told *Trading between players is off in
this world.* A trade already under way goes on to its end, and shops aren't changed. It's the
way to stop trades in one world while something about them is looked into, without taking the
world offline. (The command goes to every copy as `{ type: "trade", with, held: "off" }`,
refused alike as `tradingOff`: core/netplay.js Session `tradesOff`; `NET_VERSION` 265 then.)

## How it keeps up

Each running world steps 20 times a second in a thread of its own, about 110 MB when it's started
and more as its players go further. **Health** shows each world's steps (the mean, the 99th
percentile over the last minute, the worst) and memory, and the server's. A step over 50 ms is
a step late. Beside the steps it shows the **whole tick**: all the world's thread does each time
it looks at the world, its steps, what's sent of them, a save begun after a turn of the war and
what's made ahead, which is what a player waits on (a save or a building's inside baked can make
a tick two or three times its step). And its **pace**: how much of its clock's time the world
has played lately, 100% unless it fell more than a quarter of a second behind and let the rest
go, running slow rather than further behind; its journal says when it has.

Under the table, **Late steps** lists each world's last 32 steps that took longer than a step of
its time, newest first: when, how long, the three passes of the step that took most of it by name
(the battle's parts each by their own: `battle.paths`, `battle.move.routine`...; `muster`,
`wilds`, `messengers`; what's sent after it, `flush.ops`...), and what ground the step had to
make for itself (chunks of ground, navigation tiles, tiles of floors), which is what makes most
of the long ones. A step here is its passes' times together, the step and what's sent of it, as
the world's thread times them already: nothing more is timed for it, a step that isn't late keeps
nothing, and a look long only for what it made ahead between steps isn't one (the whole tick has
that). The list is there while the server runs, a world's kept while it's set aside; the whole of
each (every pass, and what each counter went up by in it) is in what `GET /api/v1/server/health`
gives the page. `/metrics` counts them by the pass that took most of each, below. The panel isn't
shown while no world has had one.

**The load test** that was Health's panel is now one of the **Server tests** (below): the
management page's own tab, with the step budget, the soaks and the restart drill beside it.

Taking the whole world for a player (one coming in, or one whose copy went astray or fell too far
behind and asks for it again) is the dearest thing a world's thread does for one player: 4 ms
with eight in it, and more with more. So a world on a server takes it once for however many want
it as it stands, never in the step that turns the war, and for no more than an eightieth of its
thread's time: after one that took 25 ms none is taken for 2 seconds, after one of 4 ms none for
a third of a second, and whoever asks meanwhile waits and is answered from the next
(`WORLDS` in `client/js/core/netplay.js`). A world a player hosts in their browser isn't held
back so.

Each world's thread also counts what it does, and tells the server a second's worth at a time:
every step's time and every tick's (and a tick's two parts, its steps with what's sent of them and
what's made ahead) into fixed buckets from half a millisecond to a second, its saves, how late
its event loop ran, its garbage collections by kind, its heap, how many are in its battle and in
the world, and what its players' games have said to it. It times the step's own parts too: each
pass of the rules' step by name (the light, the battle, the war, the passes that look round the
players...) and of what's sent after it, with the work those passes count
(`client/js/core/probe.js`), so `/metrics` says where a world's step time goes. The server adds
them up for as long as it runs, a world's carrying on when it's set aside and started again. All
of it costs a step about two thousandths of a millisecond, the passes' timing most of that: it's
always on, with no setting (`npm run step-budget` times every pass of every step, 3.6
thousandths on a 4-core container, and fails if it comes to 0.05 ms). Timing the passes changes
nothing a world does (`test/probe.test.js`).

What it can't say is how much of a step went on the maps inside (dungeons, buildings). The
passes are the step's parts by what they do, not by where: the battle's step, the largest of
them, goes through everyone in the world in one order whatever map they're on, three times over,
so a map's share of it could only be timed by reading the clock for each of them each time
(hundreds of readings a step, as much as all the counting may cost with a field battle on and
more with more players) or by playing them map by map, which would change what a world does.

### The last day and week

Under them, Health draws how it's been: for the server, how many players' games were linked,
what it sent them a second, how late its own event loop ran, how busy its own thread was and its
memory; for each world, its slowest 1% of steps and of whole ticks (with a dashed line at a
step's 50 ms), its pace, its players, how many were in its battle and its memory. **Day** is the
last 24 hours, a point every two minutes; **Week** the last seven days, a point every fifteen.
A point is the worst of its time for what's judged by its worst (slow steps, memory) and the mean
for the rest. Point at a chart, or touch it, for what it was at that time. A gap is when nothing
was measured: the server stopped, a world set aside, or no step played.

The server keeps these itself, with nothing else to install: a point of each every ten seconds
for a day and every five minutes for a week, about a megabyte of memory for a server with three
worlds, written to `history.json.gz` in its data folder every five minutes and as it stops. So
the charts are there after a restart or an update, with a gap as long as it was down (after a
crash or a power cut, the last five minutes may be missing too). It's this computer's history,
not its worlds': it isn't put in an archive, and restoring one leaves it as it is. A file that
can't be read is started afresh. The slowest 1% are worked out from the buckets below, so they're
as near as the buckets are: between 20 and 35 ms, say, not to the tenth.

### Metrics

All the server counts is read at `http://localhost:8481/metrics`, on the management page's own
listener: plain text in Prometheus's format, which Prometheus, Grafana Alloy, VictoriaMetrics,
Netdata and `curl` all read. It needs no key, as the page there needs none, and it's read-only.

```sh
curl http://localhost:8481/metrics
```

**It's never answered from the Wi-Fi or the internet.** That listener is on the computer alone
(127.0.0.1), answers only by its own names (`localhost:8481` and `127.0.0.1:8481`), and refuses
another site's page in the computer's own browser. The play port, which the Wi-Fi, the internet
and a tunnel reach, has no such address. To read a rented server's metrics from elsewhere, bring
the port to you over SSH (`ssh -L 8481:localhost:8481 you@server`), as for its management page,
or run the scraper on the server itself. For Prometheus:

```yaml
scrape_configs:
  - job_name: pellagos
    static_configs:
      - targets: ["localhost:8481"]
```

The server needs none of them: it's built on Node alone, and keeps counting whether anything
reads it or not.

What's there, every name beginning `pellagos_`. Times are seconds, sizes bytes. A series is
labelled by its world's id (`world`), by which thread it's of (`thread`: `world`, or `supervisor`
for the server's own, with no world), and by a `kind` or a `reason`; what players' games say is
labelled by the kind of device, a percentile, a memory bucket and the build. Never by a player,
an address or a key.

| Series | What it is |
| --- | --- |
| `world_step_seconds`, `world_tick_seconds` | Histograms of each step's time, and each whole tick's. A step over 0.05 is late |
| `world_tick_part_seconds` | A tick's parts (`kind`): `advance`, its steps with what's sent of them, and `ahead`, what's made ahead |
| `world_save_seconds`, `world_save_failures_total` | Each save's time from asked to on the disk, and those that failed |
| `world_save_step_seconds` | How long each save held the world's own thread: the world written out, in the step it's taken in (*Keeping worlds safe*) |
| `world_dropped_seconds_total` | The time a world let go, fallen behind its clock (its pace, as a total) |
| `world_cpu_seconds_total` | Its thread's processor time (`kind`: `user`, `system`) |
| `world_messages_total`, `world_commands_total` | What its players' games have said to it, and the commands among that |
| `world_made_ahead_total` | What it's made ahead (`kind`: `chunks`, `rooms`) |
| `world_pass_seconds_total`, `world_pass_calls_total` | The time its steps have spent in each of their passes, and how often each was begun (`kind`: `light`, `battle`, `war`, `wilds`, `end`..., and of what's sent after a step `flush.ops`, `flush.motion`...: `HOST_PASSES` and `FLUSH_PASSES` in `client/js/core/probe.js`). A pass's share of the step is its rate over all of theirs |
| `world_late_steps_total` | The worlds' steps whose passes, what's sent after them among them, took over 0.05 together, by the pass that took most of each (`kind`, its only label: a pass's name as above, or one of the battle's parts, `BATTLE_PASSES` there). Which world's, and each with its parts, is on Health (**Late steps**) |
| `world_work_total` | The work its steps have counted (`kind`: `steps`, `wilds.pairs`, `motion.pairs`, `checksums`, `sends`...: `COUNTERS` there) |
| `world_actors`, `world_players`, `world_present`, `world_running` | How many are in its battle, in the world, present; whether its clock runs. Only while it's going |
| `heap_bytes`, `external_bytes` | Each thread's JavaScript memory |
| `event_loop_delay_mean_seconds`, `_p99_seconds`, `_max_seconds` | How late each thread's event loop ran, lately |
| `gc_total`, `gc_seconds_total` | Each thread's garbage collections and their time (`kind`: `minor`, `major`, `incremental`, `weak`) |
| `play_sockets`, `play_places` | Players' games linked now, and places held in worlds (a dropped link's is kept five minutes) |
| `play_backlog_bytes`, `play_backlog_max_bytes` | What waits to go to games slow to take it: all of it, and the most for one |
| `play_sent_bytes_total`, `play_sent_wire_bytes_total`, `play_sent_messages_total`, `play_received_bytes_total` | A world's traffic: sent as said, sent as it went on the wire (compressed), and heard |
| `joins_total` | Players let into a world |
| `refusals_total` | What was refused, by `reason` (`key`, `code`, `bad-request`...) |
| `play_closed_total` | Games sent out or refused at the play socket, by `reason` (`afk`, `flood`, `full`, `server-stopping`...) |
| `worlds` | The server's worlds by how they are (`kind`: `stored`, `running`, `empty`...) |
| `event_loop_utilization` | How busy the server's own thread was, lately (0 to 1) |
| `rss_bytes`, `start_time_seconds` | The whole server's memory, and when it started |
| `store_compared_total`, `store_mismatches_total` | With storage set to keep the database beside the files (*A world's store*): reads made of both and compared, and reads that disagreed, by what was read (`kind`: a world's `characters` and `world`; the server's own `players`, `reports` and `audit`). None with files alone |
| `client_beacons_total`, `client_frame_seconds`, `client_rtt_seconds`, `client_memory_total`, `client_errors_total` | What players' games say of how the game runs for them (*Beacons from players' games*, below): beacons taken (`device`, `build`), histograms of each game's frame-time percentiles (`q`: `p50`, `p95`, `p99`; `device`) and round trip (`device`), beacons by the page's memory (`bucket`, `device`), and errors caught (`build`). Never labelled by a world or a player |

A world set aside keeps its counters and histograms and lets go of what was only so while it ran;
a world deleted lets go of all of them. All of them start again from nothing when the server
does.

### Logs

Beside the journals, which are written for people (Activity shows them), the server prints a
**structured log** on its output: one line of JSON for each thing that happens, for whatever
gathers logs to read (`journalctl`, Console, `jq`, a log shipper). Run from a terminal it's among
what the server says there; the Mac app keeps it in its `server.log`.

```
{"t":"2026-11-12T19:04:11.512Z","event":"player.entered","world":"mj7dyu057o","player":"K7Q2MXD4RT","role":"player","net":"203.0.113.x","keyId":"k3f9","first":true}
{"t":"2026-11-12T19:04:12.030Z","event":"world.life","world":"mj7dyu057o","life":"running"}
{"t":"2026-11-12T19:09:40.870Z","event":"refused","reason":"key","net":"198.51.100.x"}
```

Every line has `t` (when) and `event`:

| Event | When |
| --- | --- |
| `server.listening`, `server.stopped` | The server started answering, or stopped (`port`, `version`, `worlds`) |
| `player.entered`, `player.left` | A player came into a world, or left it (`world`, `player`, `role`, `first`) |
| `refused` | Something was refused (`reason`: `key`, `code`, `bad-request`..., and `world` where it was a world's) |
| `key.issued`, `key.revoked`, `key.replaced`, `code.made`, `code.redeemed`, `codes.burned` | A world's keys and short codes (`keyId`, `codeId`, `by`, `count`) |
| `player.banned`, `player.unbanned` | A ban, or one lifted (`world`, `player`, `by`) |
| `listing.announced`, `listing.withdrawn` | A player's own world listed on the broker, or taken off it |
| `world.life` | A world started loading, is running, went empty, is stopping or is stored (`life`) |
| `world.save-failed`, `world.fell-behind` | A world's save didn't reach the disk (`count`), or it let time go (`ms`) |
| `journal` | A line of the server's own journal (`text`): settings, creator keys, certificates, updates, archives |
| `world.journal` | A line a running world's own thread put in its journal (`world`, `text`): a save (not each turn's, one a minute), a backup, a save that failed or couldn't be read, time let go, a hero brought to this version of the game |

**No line ever carries a key, a short code, a ticket, a session, a token or a key's label, nor a
whole address.** A key or code is named by its id (what the management page lists it by). An
address is given as the network it's on (`net`: `203.0.113.x`, `2001:db8:85a3::x`), enough to see
the same visitor trying again, not to find them. A line has only the fields in the table, and
every sentence is scrubbed of anything shaped like a key, a token or an address before it's
written. A player is named by their player id, as in the journals. Of a world's journal, the log
has what the world's own thread wrote while it ran (`world.journal`), scrubbed the same way, and
who came in, left or was refused as events of their own. What the server wrote there for someone
(a setting changed, a player sent out or given a part, a restore, a key by its label) is in the
journal alone: read it in Activity.

**What the inside maps cost a step** (`npm run load -- --inside-share`; the scaling plan's 4-13,
for its instance threads). The probes time a step by what it does, not by map, and the battle
steps every character of every map in one order. So the battle says, as it steps each one, whose
work it is (`core/probe.js` `placed`, for probes made with `maps`: the load's), and the load
reads the steps once the `dungeons` run's parties are all in: every player in a dungeon or a
tavern, four to a door, which is as much as the inside maps ever take.

| Players | A step, ms | Characters on inside maps (players of them) | Theirs, ms | Share of the step | Out of doors, ms | No one's, ms |
|---|---|---|---|---|---|---|
| 8 | 0.43 | 44 (4.6) | 0.14 | 33% | 0.10 | 0.02 |
| 25 | 1.50 | 121 (14) | 0.49 | 32% | 0.47 | 0.05 |
| 100 | 4.18 | 258 (49) | 0.90 | 22% | 1.62 | 0.11 |

(Seed 2, 120 s, a 4-core Linux container with other work on it, 5 December 2026: means of the
steps from ten seconds after the last party came to its door. "Theirs" is their turns to think,
their walking, their blows and the ways found for them. The rest of a step isn't the battle's:
the host's passes and what's sent.) It also plays the run with the parties held at their doors,
twice, and sets the runs side by side with how far two of the same differ: at 8 and 25 the
difference is too small to see, and at 100 a step is 4.5 ms *shorter* with the parties in (4.2
against 8.7), because a party held at its door stands out of doors, where the wilds round it are
awake for it. So the share isn't read from two runs' difference, which is what the plan first
asked for, but from the battle's own count.

**A hundred players, measured again** (the scaling plan's 4-1: what its instance threads would
take, and what they wouldn't). Every load's report now says the battle's step three ways (`maps`):
the characters' out of doors, those in buildings, and those on the levels of dungeons, hells and
keeps, which is all a thread for each would take (buildings stay with the world). And both soaks
say how late the supervisor's own event loop ran (`loop`, each minute's in `samples`).

`npm run load`, 100 players, 120 s, each in a place of their own across the world (`spread`):

| What they do | A step, ms (99th percentile) | The battle's | Out of doors | In buildings | On levels | No one's |
|---|---|---|---|---|---|---|
| Walking | 9.4 (29.6) | 6.33 | 6.05 | 0.01 | 0 | 0.27 |
| Fights, an invasion and night, seed 2 | 12.7 (40.0) | 8.45 | 7.91 | 0.01 | 0 | 0.52 |
| The same, seed 7 | 12.6 (37.5) | 8.39 | 7.92 | 0.01 | 0 | 0.46 |
| Every one of them in a dungeon or a tavern | 4.7 | 3.05 | 1.86 | 0.51 | 0.54 | 0.13 |

`npm run soak:view -- --fights`, a replicated world on a real server, its players sent views,
each people's players by their own town (six towns between them, so many near one another):

| Players | The view feed, ms a step | All the thread's passes | Of them the feed | Worst minute's p99 step | Pace | Each knows of | Made for each, KB/s | Supervisor's loop late: mean, p99, worst (ms) |
|---|---|---|---|---|---|---|---|---|
| 25 | 2.7 | 3.5 | 76% | 8.7 ms | 1.000 | 30 | 15.7 | 0.12, 1.0, 6.6 |
| 50 | 6.2 | 7.5 | 82% | 12.2 ms | 1.000 | 42 | 22.2 | 0.12, 1.0, 20.4 |
| 100 | 19.9 | 22.6 | 88% | 50.2 ms | 0.886 | 77 | 40.7 | 0.09, 1.3, 81.4 |

(A 4-core Linux container with other work on it, 5 December 2026; the soak's players' own
process shares its cores. The 25 and 50 ran 4 minutes, the 100 ran 6; a ten-minute run of 100
gave 22.9 ms for the feed and a pace of 0.863. The owner's Mac will say other numbers; the
shape is what's read here.)

What they say:

- **Threads for dungeons take little.** Spread over the world, none of a step is on a
  dungeon's level; with every player in a dungeon or a tavern, 0.54 ms of 4.7 is (11%), and as
  much again is in buildings, which stay. The battle out of doors is what a step is: 6 to 8 ms
  of 9 to 13.
- **The supervisor isn't the limit.** Its loop ran 1.0 to 1.3 ms late at the 99th percentile
  with 100 sockets each sent 20 frames a second; the plan's net threads (`4-11`) are for more
  than 10.
- **Sent views, the view feed is the thread's work.** It's three quarters and more of every
  pass's time together, and it grows faster than the players do: 0.11 ms for each player's
  frame at 25, 0.12 at 50, 0.20 at 100, as each comes to know of more. At 100 in six towns it's
  20 ms of a step's 50, and the world fell behind its clock on this machine.
- **And at 100 the frames themselves went wrong, which is put right.** Every 4.5 s each player
  was sent a frame of about 125 KB, which none could read: a section of a frame says its
  length in 16 bits (`core/view.js` `SECTION_MOST`), and the world's summary held every battle
  under way as one entry, 94 to 122 KB of it with a hundred fighting, told again whole
  whenever any changed. A frame that can't be read loses whoever it introduced, so each mirror
  was then told of characters it had never met, thousands of times. Nothing of it at 25 or 50.
  Each battle is an entry of its own now and nothing longer than a section holds goes into a
  frame (docs/WAR.md, *The view feed*). Soaked again at 100: no frame unread and no mirror
  told what couldn't be so, 31 KB a second made for each where it was 41. The feed's own time
  is as it was (22 ms a step): the battles weren't what it costs.

**The view feed made cheaper** (6 December 2026; the plan's advice on `4-1`, change 150). The
same soak profiled (`NODE_OPTIONS=--cpu-prof`) said where the feed's 20 ms went, and none of it
was in what a frame says. A fifth of the whole thread was each player's own record made into
text on every step anything had happened in; then the look at who each knows of, the frame's
loop over them, and a word to the supervisor for every frame. Each is put right
(docs/WAR.md, *The view feed*), with every frame's bytes as they were. The same three runs:

| Players | The view feed, ms a step: before | After | Worst minute's p99 step: before | After | Pace: before | After | Made for each, KB/s |
|---|---|---|---|---|---|---|---|
| 25 | 2.7 | 1.5 | 8.7 ms | 9.8 ms | 1.000 | 1.000 | 12.8 |
| 50 | 6.2 | 3.4 | 12.2 ms | 17.1 ms | 1.000 | 1.000 | 17.0 |
| 100 | 19.9 | 10.5 | 50.2 ms | 59.5 ms | 0.886 | 0.960 | 30.1 |

(The same container, with other work on it and the soak's hundred players in a process on the
same four cores: its worst minutes are as much the machine's as the world's. The mean is what's
read.) The feed is about half what it was at every size. It still grows faster than the players
(0.06 ms for each player's frame at 25, 0.07 at 50, 0.10 at 100), and at 100 in six towns the
world still fell 4% behind its clock here, where it had fallen 11%. What's left of the feed at
100, by the profile: making each frame (15% of the thread's work), each player's own record
(7%), the look (5%); beside it, the battle (28%) and the ground made ahead of players (10%).

**Instance threads, weighed again with the feed cheaper** (the plan's Stage 4, `4-2` to `4-10`).
The 100-player run, minute by minute, says what a step's time is now:

| Minutes | Characters in the battle | Mean step (99th percentile) | The thread busy | Let go |
|---|---|---|---|---|
| 3 and 4: fights here and there | about 200 | 9 to 10 ms (15 ms) | 25 to 27% | none |
| 1, 2, 5 and 6: field battles under way | about 1,370 | 11 to 13 ms (52 to 61 ms) | 62 to 84% | all 10.7 s of it |

With a hundred players and no field battle the world is a quarter busy. It falls behind only
while armies are on the field, out of doors, where a step is the battle's 1,370 characters and
each nearby player's frame of them. Over the whole run a step was 11.0 ms of the world's own,
10.8 of the feed, 1.0 telling each player of their own hero, and 2.4 making ground ahead.

What threads for dungeons, hells and keeps would take of that, with 40 of the 100 inside (the
stage's gate):
- of the battle, what's on their levels: 0.5 ms at the most (`4-13`);
- of the feed, those 40 players' frames, which are the cheap ones (a party knows of its own
  and a level's foes, 10 to 20 characters where a town's player knows of 80): about 2 ms.

About 2.5 ms of 25, a tenth, and none of it in the minutes the world falls behind in, which are
out of doors. Against that: ten slices, the largest of them a `Host` that can run one site
without a world (`4-4`), a two-phase door, and services across threads. They would still buy
what they always would: a dungeon's stall or crash kept from the world, and room past one core
if a world ever holds several hundred. They don't buy the hundred.

What would, in the order the numbers give:
1. **The field battle's step and its frames**, profiled in those minutes alone: the battle is
   28% of the thread over the run and more of it there; each frame near an army tells of the
   most a game may know (`KNOWN.most`).
2. **The feed on a thread of its own** (`4-12`), now that a step's frames already leave in one
   word: it takes all 10.8 ms wherever the players are, where instance threads take 2.
3. Instance threads last, for isolation, if ever.

**The 200 ms step, and where it came from** (7 December 2026; change 152). `npm run load --
--players 100 --layout towns --activity battle,fights` had a step of 226 ms and one of 104 ms,
and the soak's worst was 217 ms: all of it in `muster`, a town's soldiers stood out on ground
that step made for itself, five or six chunks at 40 ms each. It wasn't a player walking up
(the host asks for that ground 80 m before, `SOON.margin`) nor one carried there by magic. It
was a player who'd fallen: up again five seconds later where they started, with no walking to
it, at a town no one else was in, and its soldiers and townsfolk out for them the look after.
The host now says where each fallen player will be up again as it says where the others are
(`Host.soon`'s `around`, `#rising`), so the ground's made in the five seconds they're down.
Nothing of the world's steps changes, and no version: it's what's asked for ahead, no more.
The same load: no step over 50 ms but the one the battle of 400 begins in (81 ms), where
there were five.

**An invasion's ground, asked for before it comes** (change 180). An invasion's two lines are
stood up in the step it comes due, and each soldier's way to where they meet is looked for as
they are, over navigation tiles out past the town's edge: a city's raiders form up 150 m from
its middle, further than the 160 m baked round a player at its far side, and with many players
spread through a world less than that is kept round each. Unasked, that step baked the lot: 130
ms of one step on the owner's Mac in Stage 1's mixed run (100 players), 300 ms on a
container. The host knows an invasion's coming seconds ahead, by its players' time in towns:
from 8 seconds before one's due (`SOON.invasion`) it says where the tiles are wanted
(`Host.soon`'s `ways`: points down the way it will come, `#invasionSoon`), and the server has
them baked between steps (`server/ahead.js`). The step it comes in then bakes none. Nothing in
the world changes by it. One called up by the debug overlay's Invasion has no warning, and
bakes them in its step as before: so does the mixed run of `npm run load`, which calls its
invasion up that way.

A player carried somewhere at once (a recall, a way opened, a scroll read, a ring's road) gives
no such warning, and would cost the same step if they came to a town no one's near. Not seen in
any run here; if it is, the cure is in how the world plays (what they've come to coming out a
moment after they do), which needs the owner's say.

**The field battle's own step, looked at** (8 December 2026; change 153). In the soak's worst
minutes (field battles under way, some 1,370 in the battle) the battle is 7 ms of a step at a
hundred players: looking for the nearest enemy 2.0, a patrol's thinking 1.3, its walking 1.0,
the mesh 0.7. Of 182,740 searches for the nearest enemy in a run, 177,696 found no one, at
about 11 µs each; whether a character's in a fight (`#fighting`) is asked 310,000 times, 6 µs
when it is and 11 when it isn't. One thing's changed: `#fighting` asks first of whoever the
character's set on (near, in sight, an enemy), who is one of those its look round would come
to and say the same of. The world's checksums are the same step for step; the search is a
fifth less of a step in a 200-a-side battle at 25 players and no different, within the
container's noise, at a hundred spread. More would need the index to hold each character's
side beside its place, so a search passes over its own without asking, kept right as grudges
and sides change: not built; the view feed on a thread of its own (`4-12`) is next.

**The view feed on a thread of its own** (the plan's `4-12`; change 154: its first part, with
no thread yet). Making frames is the feed reading the world and writing none of it, so it can
be done from a copy. Two things stand between the feed and the world now:

- **The tap** (`client/js/core/feedtap.js`) stands where the feed does in a hosting and makes
  no frames. Each step it says everything the feed would ask of the world: everyone in the
  battle, in its order, as eight numbers each (place, facing, health, pace, what they're
  doing, whom they're set on) and who each is when that's new or changed; the step's events;
  the players, whose link each is and what the session last told each of themself; and each
  player's summary as it's looked at, which reads the host and so stays with it
  (`SummaryTeller`).
- **The copy** (`client/js/core/feedcopy.js`) keeps what the tap says and runs the feed over
  it: the same `ViewFeed`, asking the copy what it would ask a hosting. It says back whom
  each player's been told of (the session lets a game ask only after those), how far each
  link's held back, and what it needs answered: what those coming into a known set are drawn
  as (`dressOf`, which reads the host), and who's hostile to a hero with more than 256 about
  them (the battle's own answer).

While bytes wait unwritten on a player's socket their frames are held back, and the feed's told
once they've gone: as the socket's last write is done (`server/relay.js` `Socket.onDrain`), not by
the connection's own "drain", which is said only once 64 KB has waited, and so never came after a
moment's hold-up. A link that takes another's place has nothing waiting on it, and the feed's told
that too.

What's answered across comes a step later: someone new to a player is told of one frame
(50 ms) after the feed beside the world would tell them, and a crowd is ranked by who was
hostile a look (a quarter of a second) before. A frame's records are of the world as the
step left it, either way.

Measured in one thread, a 25-player load with a 200-a-side battle: the feed beside the world
is 1.27 ms of a step; the tap is about 0.3, and a step's word 0.07 ms to copy. Beside the
world, as every world runs today, nothing changes: the feed's frames are the same to the
byte.

**The pace, and its setting** (change 174). What a frame carries beside how those near stand
is the world's summary (the war's map, who's in, the news) and who's newly come into view.
Until 25 December 2026 it shipped as **feedPace** `frame`, which the setting still offers:
each is told a frame's worth whenever a frame may carry some:
6 KB of the summary a frame as fast as the game says it's seen the last, 1 KB of who's come
every frame. A war's turn changes every force and many works at once, and an invasion's
coming brings its soldiers into view together: a soak's worst second for one player was 47 KB
on the container and 64 KB on the owner's Mac, where the mean is 5 to 9 and the scaling
plan's gate (b) allows 30. As it ships now (`second`: the owner's ruling on the Mac's paced
2-hour soak, whose worst second was 25.7 KB; the plan's change 179), a world holds the two together to
8 KB a second for each player (`core/viewfeed.js` `PACE`: what a step brings, two steps'
worth saved at the most, and one thing told while any's left, so nothing is ever too long to
tell). The news of a turn and a crowd's faces then come over two or three seconds. How
anyone stands, what they do, what's the player's own (their record, their trades and
invitations) and the events are told as before. A link that's behind has half the pace, and
half again, as it has of everything (`LAG`). A world takes a change to the setting when it's
next started. The view soak plays the server's own pace unless it's given `--feed-pace
frame` or `second`, and says of its worst second when it fell, whose it was, and what its bytes were
(by section, and the summary by its parts).

**The thread, and its setting** (changes 155 and 188). The server's **feedThread** setting is
`own` as it ships since 30 December 2026 (the owner's ruling; `world`, the feed on the world's
own thread, until then, and still there to be set). With `own`, a world has a thread for its
feed (`server/feed-worker.js`), begun by the world's thread, which gives
its hosting the tap. Each step the world's thread says the step to it; it makes every
player's frames and says back, in one word, the frames, what the tap needs, what it counted
and how long it took. The world's thread sends the frames on to the supervisor as it does
its own (`binaries`), but for one made before its player was begun again from nothing (a
welcome, their view asked for again) and come after, or for a player gone: those it drops.
What the feed's thread counted is counted on the world's thread as the feed's own would be
(`views.*`), with how long it took (`views.apart`, microseconds).

Measured on the container, `npm run soak:view -- --players 100 --minutes 5 --fights`, the
thread off and on (4 cores, the hundred players' process beside the server):

| | the world's own thread | a thread of its own |
| --- | --- | --- |
| The views, of a step on the world's thread | 7.5 ms | 2.2 ms (and 4.9 ms on the feed's) |
| The world's thread, its busiest minute once everyone's in | 53% busy | 34% |
| The quiet minutes | 23 to 25% | 19% |
| Time let go for falling behind | 4.2 s | none |
| Pace | 99.6% | 100.0% |
| Frames, at the worst player's: 95 in a hundred within | 61 ms of the last | 60 ms |
| Faults in a mirror; views told again | 0; 0 | 0; 0 |

What's left on the world's thread is the tap (everyone copied out, the events), each
player's summary looked at, and sending the frames on. The feed's thread takes less than the
feed did beside the world: it has a core to itself, and none of the world's memory to share
it with.

Measured again before it was made what ships (30 December 2026; the same machine, `npm run
soak:view -- --fights`, two and a half minutes at 100 players and two at 8 and 25):

| | 8 | 25 | 100 |
| --- | --- | --- | --- |
| The views, of a step on the world's thread: beside the world | 0.86 ms | 1.90 ms | 10.4 ms |
| The same, on a thread of its own (and what the feed's takes) | 0.46 ms (0.56) | 0.90 ms (1.30) | 3.2 ms (7.9) |
| Frames, at the worst player's: 95 in a hundred within, beside the world | 52 ms | 54 ms | 73 ms |
| The same, on a thread of its own | 52 ms | 54 ms | 76 ms |

Twenty in a join storm all had their view back with no step over 50 ms, whether they'd been in
the world before or not; and four lockstep copies held 8,210 frames made on the thread to
themselves with no difference. A step's 99th percentile is as it was at every size: what's late
there is the battle's own step. It does no harm at 8 and gives the world's thread most back
where it's busiest.

**A player's first frame waits for everyone about** (the same change). A game's made on its
first frame, so that one tells of everyone near (`core/viewfeed.js` `ENTERS`). On its own
thread the feed knew what only the first dozen were drawn as by then, and the rest came some
nine a frame: a game joined in the thick of an invasion saw hardly a soldier, the fault change
187 had mended for a feed beside its world. The first frame now waits till what all of them are
drawn as has been asked and answered, a step or two (a second at the most).

**A server that was set up before.** Every setting's default is written into `server.json` as
the setting's added, so a default changed later never reached a server that already had it: one
kept `feedThread` `world`, and `feedPace` `frame` too if it had run a release of 23 to 25
December, whatever ships now. Settings of version 2 (`server/storage/settings.js`
`SETTINGS_STEPS`) let both go once, to be filled in as they ship, with a copy of the file made
first (`backups/server/`). One set since is kept.

It takes some of one more core a world, where there's one to spare. If the feed's thread falls more than 100 steps behind the world the journal says so,
and when it's caught up; past 1,200 (a minute), or if it stops for a fault, the world's
thread stops as for a fault of its own and the server opens the world again. `npm run
soak:view` and `npm run soak:server -- --shadow` play
it as it ships, and `--feed-thread world` the other (a replicated world, and lockstep's copies holding their frames to themselves).

**Thirty minutes at a hundred, and what's left on the world's thread** (9 December 2026;
change 156). `npm run soak:view -- --players 100 --minutes 30 --fights --feed-thread own`: the
world played all of its clock's time, with no fault in any mirror, 43 to 61% busy in the
eight minutes a field battle was under way (some 1,230 to 1,480 in the battle) and 17 to 36%
otherwise. It still fails the soak's gate there: a minute's 99th-percentile step was 58 to
77 ms in those eight. Its late steps, each with its parts (the server's own record of them,
Health's), are 58 ms on the mean and no one thing: the nearest enemy looked for 11 ms,
patrols' thinking 9, the views' side of the world's thread 6, patrols' walking 5, what came
of the step's events 4, the wilds' director 3 (12 in the tenth step it runs in), and ten
smaller. The same battle with nothing else on the machine (`npm run load -- --players 100
--layout towns --activity battle,fights`) has a 99th percentile of 25 ms and one step over 50:
the container's four cores are shared with the hundred players' own process, so the owner's
Mac is the judge of the gate.

Two changes to the battle that leave the world's checksums the same were tried and not
kept, neither being measurable beside the container's run-to-run difference of a fifth:
`hostile` not asking the host after a duel, a party or a truce for two no player owns; and
the search asking its test of a ring's enemies the nearest first (2% fewer sights). Each
character's side kept in the index is put at 3 ms of those 58, for bookkeeping that has to
stay exact: not built.

What the world's thread still does for the views was 19% of its work, and three things in
it are now cheaper, none changing a byte sent or kept:

- A player's own hero as their game's told it (`Session.selves`) was written every flush
  and held against the last only every other (`SELF.every`): it's written when it's asked
  for.
- A player's own record (`core/summary.js` `ownParts`) copied what they wear each time it
  was looked at, to write it and let it go (`Progress.toJSON`'s `structuredClone`): whoever
  writes at once and keeps nothing now copies nothing (`toJSON`'s `copy`, as
  `Host.keptPlayer`'s).
- `core/wire.js` `encode` wrote a word, a number, true, false or nothing the slow way, a
  function handed each: the quick way now, but for a number JSON can't carry. A summary's
  entries are mostly these.

By the profile of the world's thread over six minutes at a hundred: what's sent after a step
24.4 s before and 20.2 after, a sixth less (the self's writing 5.8 s to 3.1, a record's
making 7.8 to 6.7), 0.6 ms of a step.

**The host's looks, each in a step of its own** (10 December 2026; change 157; `NET_VERSION`
267). Twice a second the host looks about the players: the buildings near them, what's sighted
from high ground, a town's soldiers, its folk, the wild and the director's dealing, armies
sighted, requests, missions, messengers (`core/host.js` `LOOK_PASSES`). All nine were in one
step of the ten, the world's longest when nothing else was happening, and nine steps had
none. Each is now in a step of its own, a step after the one before, in their order
(`Host` `#looks`). Nothing new is kept: where a round's got to is worked out from `lookAt`,
so a world taken up from a save, or by a game that joins, goes on from the pass it had come
to. The world plays differently by it (what one look made, the next found a step later, not
at once), so a game of an older version can't join.

Measured like for like, `npm run soak:view -- --players 100 --minutes 6 --fights
--feed-thread own` twice each way, turn about: with fights here and there a minute's
99th-percentile step is 16 to 17.5 ms before and 11 to 15 after, the look's own step being
what stood out there; in the minutes a field battle's under way it's 68 and 70 ms before and
64 and 69 after, no different beyond the container's own, the steps there being long through
and through (the late ones 57 ms on the mean either way, the wild's look 2 to 4 of it). So
it flattens a quiet world's steps and does little for a battle's. What came of a step's
events (`fallen`) is 5 to 10 ms of a battle's late steps and is the next thing to look at.

Two things it turned up, both put right with it:

- A rare encounter kept by a device with its world made again has no foe in the battle; if
  one of the wild put out in that look was given the lost foe's id it was taken for it, and
  the encounter passed where it should have failed. Such a one's let go before any of the
  wild's put out (`Host` `#rareLost`).
- Where the feed makes its frames from a copy (`feedThread` `own`), a player whose frames
  begin again could be told part of the summary a step before being told who they are (what
  their hero's drawn as is asked across, a step late), and a lockstep copy's shadow, which
  begins at that word, let it go for good. A player told of no one yet is told nothing till
  their own hero can be (`core/viewfeed.js`). What happened in a step so held is kept for a
  player's next frame, but not for a shadow's (13 December 2026): told of it a step late, a
  shadow was told of what its copy had had already, and the shadow soak called that a
  difference when the answer came a step late on a busy machine.

**What came of a step's events, in a battle** (13 December 2026; change 158; no version
changed: the world's checksums are the same step for step). A profile of the world's thread
over `npm run soak:view -- --players 100 --minutes 6 --fights` put the pass (`fallen`) at
some 3.7 s of the six minutes, nearly all of it in two things, and both are cheaper:

- **The fallen taken away.** Each soldier whose time had come was taken out of the battle by
  itself, and everyone left gone through to forget it: 2,300 goings through of 1,300, 1.5 s.
  Those due in a step, a field battle's leaving and an invasion's now go together
  (`Host` `#gone` with `Battle` `remove(id, later)` and `forget`): 1,150 goings through. And
  where eight or fewer go together each is asked after by its id, as one alone is, where
  what each of the others keeps was gone through whole (`core/battle.js` `FORGET_FEW`). 1.05 s.
- **The engagements' step.** Twice a second each field battle sorted every soldier in the
  world into their bodies to find its own; with a score of battles at once that was most of
  its cost. Each now sorts out only its own formations' (`core/engagement.js`
  `stepEngagement`): 2.16 s for the fields to 1.53.

The pass is 2.6 s over the same soak where it was 3.7 (three in ten less), and in the steps
that came late it's 2.6 ms on the mean (9.6 at the most) where it was 5.5 to 10. The late
steps themselves are no fewer for it on this container: they're the battle's own search and
thinking, as before. What's left in the pass is the forgetting itself (a going through of
everyone for each step in which anyone goes) and the engagements' own work.

**What a player's sent in a big fight** (13 December 2026; change 159; `NET_VERSION` 268).
`npm run soak:view -- --players 100 --minutes 6 --fights` failed on its bytes: each player's
frames came to 29.9 KB a second on the mean (the dearest 32.0) against the plan's 20. By
section, a third to two thirds of it was one part of the world's summary: every battle under
way, told whole to every player whenever anything of it changed, and its bodies' morale and
numbers change twice a second. A game reads four things of a battle (its id; each side's
key, people and commander; its bodies' formations: the minimap's arrows and commanders,
whose horn is blown), and they change only as bodies come and commanders fall. So that's
what's told, under a new part, `fights` (`core/summary.js` `foughtOf`; `engagements` is not
used again). The same soak: 11.9 KB a second each (the dearest 12.9), within the budget; in
`npm run load -- --players 100 --layout towns --activity battle,fights` 8.4 where it was
12.3, the battles' part 0.01 KB a second where it was 4.0. A lockstep copy's shadow holds
the same part to its copy, read the same way. A game of an older version can't join.

Two more of the same kind, a thing told whole because a little of it had changed, went with
it (`VIEW_VERSION` 11):

- **A hero's own state** was 277 bytes with nearly every step they moved, 2.5 KB a second in
  that load, and what had changed was where they are and, half the time, how far along their
  stride. Once a game has the whole it's told only what's changed, in a new section of the
  frame, `delta` (`core/selfstate.js` `selfWith`: each field's value now, null for one no
  longer said): 51 bytes, 0.47 KB a second. A view asked for again is told the whole again.
- **A player's own record** told all their progress, 1,350 bytes with their pack, what they
  wear and their stash, whenever any of it changed, and their time in towns, counted for the
  invasions, changes every second. Each field of it is an entry of its own now
  (`progress.gold`; `core/summary.js` `ownFields`, `ownRecord`; `progress` is not used
  again): 0.11 KB a second where it was 1.3.

With all three the load is 5.2 KB a second each player where it was 12.3, and the soak 8.8
(the dearest 9.8) where it was 29.9. Finding what's changed of everyone's state costs the
feed 0.14 ms of a step at a hundred players.

**The summary clocked by what a game's seen.** The slow link's test (`test/viewing.test.js`,
held to 3 KB a second) then met the war's first turn at another of the feed's rates and
found a player four seconds behind: a turn is 13 KB of the world's summary, sent a frame's
worth with every frame, five frames of 3 KB before the link was known to be behind. No more
of the world's parts is sent a game now while a frame that carried some is yet to be seen by
it, for half a second at the most (`core/viewfeed.js` `SUMMARY_WAIT`); what's the player's
own is never kept back. On a quick link that's a frame of it every few steps.

**An invasion, the same** (13 December 2026; change 160; `NET_VERSION` 269). With one on,
`npm run load -- --players 100 --layout towns --activity invasion,fights` sent each player
11.7 KB a second, 6.3 of it the summary's `invasions`: each invasion as the world keeps it,
its battle whole and its soldiers' ids, each side's, told again to every player twice a
second while its lines fought and whenever a soldier fell. A game reads where an invasion
is, whose it is and how it stands, and its battle's lines for the minimap; so it's told all
the world keeps of one but its soldiers' ids, with its battle as a game reads one
(`core/summary.js` `invadedOf`, `foughtOf`), under `invaded`. `invasions` is not used again.
The same load: 5.5 KB a second each, the invasions' part 0.09.

**The feed's own cost, looked at again, and nothing built** (13 December 2026; change 161).
A profile of the feed at 100 players in a fight (`npm run soak:view`'s, four minutes) has no
one large part left: making frames a third of it, a player's own record a fifth, who each
knows of an eighth, the rest in a dozen small parts. Two changes that leave every frame's
bytes as they were (190,101 frames of a load, one hash) were built and measured, and neither
is kept. A player's record's fields written only when they've changed: one field in
twenty-five is ever another value, but telling that takes a copy of each and a comparison,
which is most of what writing them took. And a frame's maker passing over whoever's as they
were when the player was last told of them: in a fight nearly everyone a player knows of
has moved since. The soak, turn about, twice: 7.05 and 7.27 ms a step before, 6.52 and 7.95
after, which is the machine's own difference; the same load under a profile, 8.28 s of the
feed before and 8.23 after. What's left to take is the world's thread's share of it, which
the feed's own thread takes whole (`feedThread`, above), or marks of what's changed kept by
the host wherever it changes a player, which is the host's every command.


`npm run load` plays a world on Node as a world server's thread steps it, with as many players
as asked for joined over a link that only counts, and says what a step costs and where
(contribution.md, section 2, has every option). It takes several activities in one run
(`--activity fights,invasion,night`), and `npm run load -- --gate` plays Stage 1's gate
(generated/multiplayer_scaling_plan.md): 100 players spread walking, the same with five fights,
an invasion and night together, and 8 spread, each on seeds 2 and 7 for 120 s, each run a process
of its own. It sets each against the gate's numbers (a mean step of 20 ms walking and 25 mixed, a
99th percentile of 50, never more than three steps over 50 ms one after another, a pace of 0.99)
and prints the table to commit, with a verdict a row. The 8-spread runs are held to a tenth above
`--baseline`, a gate's report kept from before (`test-results/load/gate.json`), and only reported
without one. `--baseline-kept <file>` keeps a computer's own: the first gate run there that misses
no line is written to the file as its baseline, its 8-spread runs held to their own means so the
gate's called met, and every run after is held to it and says the day it was kept (`keepBaseline`;
the owner's ruling of 22 December 2026, there being no report from the Mac from before the scaling
work). The server's own test passes it `gate-baseline.json` in its data folder
(`server/servertests.js` `GATE_BASELINE_FILE`): to begin a computer's baseline again, delete that
file and run the gate. Its times are one machine's: run it by hand on the machine the gate names (the Mac
the server runs on), with nothing else running. Nothing in CI runs it, and the nightly `scale.yml`
holds its runs, the mixed one at 25 among them, only to a mean step under 50 ms. Each run's late
steps are in its report with their parts, as Health lists a server's.

**Stage 2's gate** is the same soak with `-- --scenario stage2` (scripts/stage2.js; the scaling
plan's 2-35). Its world has the `shared` preset, and its eight players come in as humans in the
humans' town and play their parts over what the soak's bots do anyway: the first of each four
asks the other three to a party; the first party's leader calls an invasion a minute and a half
in and the second's tears a hell rift open at four minutes (the debug commands, theirs as
owners); at seven minutes everyone sets off for the nearest dungeon and goes in, each party into
a run of its own. Every two seconds each asks, of its own copy of the world, whether the rules
hold (`ruleFaults`): the director's things in any three cells by three no more than an area
holds, and no two runs of a dungeon with a floor or a lane in common; and of everything its copy
hears, whether a foe's spoils went to a player who never struck it. It fails as the soak does,
and if a rule's broken, if the world's sent again to a copy more than once a player-hour, or if
what it was to do wasn't done in a run long enough for it. What a foe takes to kill and how
often spoils are found are reported and not judged: the plan asks for them inside a band, and
no band is set. On a 4-core Linux machine, six minutes of it: both parties made, the invasion
and the rift called, the rules asked after 1,392 times with no fault, no copy sent the world
again, the worst minute's 99th percentile 7.3 ms (too short for the dungeon, which is seven
and a half minutes' walk on seed 2, or for memory's hour). The gate itself is two hours of it on
the server's own Mac, and the owner's own session in a `shared` world: neither is run yet.

`npm run soak:server` runs a world server with 8 players in Node, each playing by itself, for two
hours, and says whether the world's memory stayed flat after the first hour (no more than 15% above
where it stood then), whether every minute's 99th-percentile step stayed under 50 ms once the
players were all in, and whether the world kept its pace (it fails a world that played under 99%
of its clock's time from then on, and says how much it let go). Run it with nothing else on the computer: the players' copies of the world
share its cores (they're run at a lower priority, as if each were on a device of its own). Each
minute it says how many are in the world's battle, how busy the world's thread was, and how many
tiles of buildings' insides it baked ahead (a few as players come near new buildings, none once
they've stayed). On a 4-core Linux machine, with 8 players each in their own people's town and
each starting a field battle every four minutes, the world took 136 MB an hour in and 130 MB at
the end, its steps 4.4 ms on the mean and 30.4 ms at the worst minute's 99th percentile, its
thread a fifth of a core.

`--thin 25` adds 25 thin players to the soak (generated/multiplayer_scaling_plan.md 0-3). A thin
player holds no copy of the world: it speaks what a game speaks on the play socket, reads only its
welcome and what it's told of its own hero, and sends itself about from where it came in (or, with
`--hold`, holds a stick: 16 commands a second). They all run in one process, so the world can be
loaded with more players than the machine could play whole copies for, while the `--players` beside
them still play theirs and say whether a copy keeps to the world. `--tunnel` brings every player in
through the tunnel listener, so as the internet's.

A world takes 8 players at the most by its own setting and the server's ceiling
(`mostPlayersCeiling`), a server 64 in all its worlds (`playersAtOnce`) and 32 play sockets from
one address (`server/access/limits.js`). The two settings only lower those: 8 and 64 are the most
they can be set to (`CAPS` in `server/storage/settings.js`; `test/caps.test.js`). More than 8 in a
world is for one that's replicated, public and shared, on a server ready for public worlds, a tier
at a time (16, 25, 50): the rule is `server/access/cap.js`, and till what a public world needs is
built it lets none through, so 8 it stays (`test/cap.test.js`). A soak with more
opens its server with them raised, by `limits` among the options of `WorldServer.open`
(`mostPlayers`, `players`, `socketsPerAddress`). They are options of that call alone: no setting,
file or request raises them, so a server that's run as one (`npm run world-server`, the Mac app)
never takes more.

### Beacons from players' games

A game in a world here can tell the server once a minute how it runs for its player (the plan's
6A-7; `server/beacons.js`, `client/js/app/beacon.js`). **Off as shipped:** the server setting
`clientBeacons` ("Take a beacon a minute from players' games"). With it on, `/api/v1/enter`'s
answer carries `beacons: true`, and a game that reads that sends, over the play socket, the line
`beacon` and then JSON:

```json
{ "frame": { "p50": 16.7, "p95": 22, "p99": 41.5 }, "memory": "under512", "rtt": 48, "errors": 0, "build": "b1f2c3", "device": "phone" }
```

`frame` is the last minute's frame times (ms); `memory` a bucket of the page's heap (`under256`,
`under512`, `under1024`, `over1024`, or `unknown` where the browser tells no page, as Safari);
`rtt` the round trip (ms, or null); `device` is `phone`, `tablet` or `desktop`. The server checks
it (`beaconOf`), takes nothing else from it, and folds it at once into the `client_*` series
above: there is no row for a player, a world or an address, and nothing to export or delete. The
first eight builds seen are named; any after are `other`. One sooner than 30 seconds after a
game's last, one over 512 bytes, or one that isn't a beacon is let go of unread, and never closes
the link. A game sends none with **Send crash reports** turned off, and none to a server that
hasn't said it takes them (an older server would close the link for a line it doesn't know).

Health shows them as **Players' games** (`GET /api/v1/server/clients`): for each kind of device
the frame time half of games did as well as at each percentile, the share under 20 frames a
second, and the round trip; beacons by memory bucket; errors by build. The same answer carries
every world's crash reports together, counted by build (**Crash reports, all worlds**); each
world still keeps its own. What to do about what they show is in [OPERATIONS.md](OPERATIONS.md).

### Alerts

The server can tell you when something needs you, and something outside it can tell you when the
server itself has gone quiet (`server/alerts.js`; the plan's 6A-6). Both are **off until you set
an address**, on the management page's first tab under **Alerts**, or with
`POST /api/v1/server/alerts { "webhook": "...", "heartbeat": "..." }` (an empty string takes one
away). Only `https` addresses are taken. They're kept in the server's token store (the Keychain
on a Mac, else `certificates/tokens.json`), never in the settings, and never shown or logged
again: anyone who has such an address can post to it.

**The webhook** gets a plain `POST` for each alert when it begins and another when it's over. The
body is one sentence; the `Title` header names the server and the alert, and `Tags` is `warning`
or `white_check_mark`. That is what [ntfy](https://ntfy.sh) takes as it is: install its app,
subscribe to a topic with a name nobody would guess, and set the webhook to
`https://ntfy.sh/<that topic>`. **Send a test alert** on the page (or
`POST /api/v1/server/alerts/test`) sends one by hand. An alert that can't be sent waits and is
tried again each minute (the latest 50 are kept).

**The heartbeat** is a `GET` each minute while the server runs. Point it at a dead-man's switch
such as [healthchecks.io](https://healthchecks.io) (a check with a period of 1 minute and a grace
of 5): it tells you when the fetches stop, which covers a power cut, the network going, and the
server hanging or stopping. The server can't tell you any of those itself.

| Alert | When |
|---|---|
| A world is running slow | its slowest steps (p99) over 50 ms for five minutes |
| A world couldn't be saved | a save failed, till the next one works |
| A backup failed | a backup made by hand failed, till one works |
| A world's backups have stopped | a running world with no backup for more than 26 hours |
| The disk is nearly full | under 10% of the data folder's disk free |
| The certificate is running out | under seven days left, and not renewed |
| A game sent a crash report | for 24 hours after one comes in |
| Nanny Mode's country file is out of date | Nanny Mode on with no fresh country source |
| Nanny Mode's country list is due a review | 90 days after its oldest entry's review |
| The database and the files disagree | a read of the two disagreed in the last 24 hours (only with **storage** set to keep both: *A world's store*) |
| The backups haven't been proved to restore | the last restore drill failed; or, with a backup there to prove, none has passed in 8 days (counted from when the server first looked; not with `restoreDrillDays` at 0: *The restore drill*) |
| A world's gold or goods have leapt | a world's gold, or its count of things, is at least double its lowest of the last hour, and up by at least 5,000 gold or 500 things (counted as the world's saved: *A world's supply*, below) |
| The off-site backups have stopped | a bucket set for the off-site set, and none sent in more than 6 hours (counted from when the bucket was set: *Off-site backups*) |

The rules are worked out once a minute. What's firing is shown on the page and in
`GET /api/v1/server/alerts`, whether or not an address is set. It's kept in memory: a server
started again tells you afresh of whatever is still wrong.

### How a world's played, and the replication switch

A world is played **replicated** (the scaling plan's `3-21`): each game is sent views of what's
near its hero and holds no copy of the world. That's how every world here is played since 29
December 2026, by the owner's ruling (the plan's `3-38`), those made before it too, whatever each
one's own setting says. The backup is **lockstep**: each player's game holds a copy of the whole
world and plays the server's steps.

**Settings › How worlds here are played** (`worldsPlayed`) is the switch over all of them:

- **Replicated**, as it is unless it's changed: every world, by views.
- **Lockstep**: every world, the backup. This is the way back if the views turn out to have
  something wrong with them.
- **Each by its own setting**: a world's own **How it's played** (its `netcode`) counts, and the
  two settings below it, **Replicated views** and **New worlds**, count too. With either of the
  others they don't.

No world's file is changed by it, so it can be switched there and back as often as needed: a save
is the same however it's played. Changed with people in, each world now played another way is saved
and set aside at once; their games say the server's restarting and go back in by themselves, as
the same hero in the same place (`server/manage.js` `changeSettings`; `test/netcode.test.js`).
Neither way raises how many a world takes: 8.

A game says which ways it can play when it asks to come in (`speaks`), and one that can't play a
world's way is told so in words, with what to do (reload for the newest version), where it would
otherwise have failed to understand what it was sent. A world's own `netcode` changes only while
nobody's in the world (offline, or set aside), as its characters do. A world can also be marked
**Experimental** (`experimental`): its card says so in the game's lists, and nothing else changes.

### A world's preset, and public worlds

A world's **preset** (`preset`: `company` or `shared`; the scaling plan's `2-1`) sets together
the rules a world shared by strangers plays differently from a company of friends': whether
players of peoples at war are enemies (`pvp`), whose a foe's spoils are
(`loot`), how foes answer a crowd (`scaling`), how much the wilds deal to one area (`director`),
a dungeon for each party (`instances`), a unique met by each character (`rares`), and a shop's
stock for each (`stock`). Each is a rule kept with the world (`RULES`, `RULE_CHOICES` in
`client/js/core/host.js`), and each is as it is today until the slice of the plan that builds its
other way turns it on. All eight are built. `stock`: on a `shared` world what a shop with a
daily stock has sold is gone for the character who bought it and no one else, its special
each one's to buy once, where a `company` world's shelves empty for everyone (core/host.js
`stockOf(keeper, playerId)`, `#soldKey`; the plan's `2-33`; `NET_VERSION` 262). `rares`: on a `shared` world a unique rare encounter is
each character's to overcome and stays in the world for the next to come, where a `company`
world has each once (docs/WILDS.md, *Rare encounters*). `instances`: on a `shared` world each party has a run of
its own of each dungeon, hell and Bellhaven's keep, and one in no party has their own
(docs/DUNGEONS.md, *A run for each party*); a world's **sharedDungeons** setting (off unless
set; taken as the world's next opened) turns that off, so each dungeon's one run is everyone's.
`director`: on a `shared` world the wilds deal no more
caches, finds, strangers, obstacles and ambushes into one stretch of land than it holds, however
many players cross it (docs/WILDS.md, *An area's director*). `followers`: on a `shared` world, while more than six
players are together none of them takes on more than one hired adventurer or calls more than one
creature, and no one's followers come into a town's buildings (docs/WILDS.md, *A crowd's
followers*); a world's **freeFollowers** setting (off unless set; taken as the world's next
opened) relaxes that, whatever its preset. `scaling`: on a `shared` world a side bigger than a
party is answered with fewer and less tough foes than its strength alone would bring
(docs/WILDS.md, *A crowd's answer*). `pvp`: on a `shared` world players and their companies
are never each other's enemies, whatever their peoples' war, unless they're in a duel
(docs/GAME.md, *Duels*). `loot`: on a `shared` world a foe's spoils, its count for requests, and
the chests its guards kept go to those who had a hand in the fight (who struck it, took its
blows or mended those it was on), not to whoever stood near (docs/WILDS.md, *Who's paid: by
nearness, or by tags*). The rest play as a `company` world's do. `company` is what every world is unless it says otherwise. The preset changes only while
nobody's in the world (offline, or set aside), and a kept world takes its preset's rules as it's
next opened. A world hosted in a browser never sets them.

A world can't be made **public** (`public`) yet. A public world must use the `shared` preset, and
the server must be ready for public worlds (identity, moderation, Nanny Mode: the plan's gate
(b)), which no server is; asking for it is refused with what's missing
(`server/access/cap.js` `publicReason`; `test/rules.test.js`).

**Settings › Replicated views** (`replication`: off, dark or on) counts only where **How worlds
here are played** is *Each by its own setting*, or lockstep with this dark (every world then in
lockstep, its views made beside it). It was the switch for the replicated netcode while it was
being built (generated/multiplayer_scaling_plan.md). It's off.

- **Dark** (the plan's `3-14`): every world makes each player's views beside lockstep (the view
  feed, docs/WAR.md *The view feed*), counts them and lets them go. Nothing is sent, and no
  step, checksum or save changes: it's there to learn what the views would cost before any
  player depends on them. Its cost shows in the world's metrics: the pass `flush.views`
  (`world_pass_seconds_total`) and the work `views.frames`, `views.bytes`, `views.records`,
  `views.known`, `views.events`, `views.dropped`, `views.enters`, `views.sent`, `views.summary`, `views.oversize` and
  `views.again` (a view told again from nothing, to a game that lost its place and asked)
  (`world_work_total`). `npm run soak:server -- --replication dark` measures it.
  A game that asks is also sent its own player's frames beside lockstep, as bytes on its play
  socket, to hold to its own copy (a shadow: docs/WAR.md, *The shadow*; `views.sent` counts
  their bytes). No game asks unless it's opened with `?shadow`, or is one of the soak's.
- **On**: a world set to replicated may be played. Every world makes views as dark does, and a
  replicated world sends each game its frames and nothing of lockstep's. What such a game can
  do yet is in docs/WAR.md (*A replicated world*): its start town, moving, fighting and trading.

**Settings › New worlds** (`newWorlds`: lockstep or replicated) is how a world made here is played
when it isn't said as it's made (the plan's `3-34`), again only where each world is played by its
own setting. It's lockstep. Set to replicated, new worlds
are replicated only while Replicated views is on; otherwise they're lockstep still, so that no new
world is one nobody can come into. A world that says how it's played is played so, worlds already
made don't change, and a replicated world takes 8 at the most like any other.

What off means there: a world set to be played any other way than lockstep lets nobody in, its save
kept exactly as it is, until the switch is turned on again or the world is set back to lockstep.
Turned off while such a world's being played, everyone in it is sent out at once and told why,
and the world's saved as it stands: that's the kill switch. It's changed on the management page and takes effect at once, with no
update and no restart: every running world is told as it's changed. Neither setting raises how many a world takes.

### Nanny Mode

A player in **Nanny Mode** sends and sees the quick chat's phrases only (docs/WAR.md *Parties*,
Kept to the quick phrases); everything else about the game is theirs as it is anyone's.
`server/access/nanny.js` says who's in it as they come into a world (`nannyFor`), from four
settings (the scaling plan's 6B-16):

- **Nanny Mode** (`nanny`): `off` (as it ships: nobody), `public` (in public worlds) or `all`
  (in every world of the server).
- **Its countries** (`nannyCountries`): each with a two-letter code, the age its rules protect up
  to (`threshold`), a reason, a source and when it was last reviewed. As shipped: the United
  Kingdom at 16, Brazil at 18 and Indonesia at 16 (`NANNY_COUNTRIES`). The management page shows
  the list; it's changed in the settings file, and is to be reviewed every 90 days. These are
  readings of the rules from summaries, not legal advice.
- **Unknown countries** (`nannyUnknown`, on as it ships): a connection whose country can't be
  told is in it too, at the oldest age listed. A missing answer must not be the way out.
- **Hold days** (`nannyHoldDays`, 30): how long one seen from a listed country stays in it after.

**The hold** (the plan's 6B-21). A player who comes in by their own identity from a listed
country has that kept on the server's record of them (`players.json`: `nanny: { seen, at }`, the
country and when), renewed each time they're seen from one. Coming in from anywhere else within
the hold's days, they're in Nanny Mode still, by that country's rules, and told so: switching a
VPN on doesn't lift it at once. A hold that's run out is let go of the next time they come in,
and not kept; setting the days to 0 lets go of everyone's as the setting changes; a passed age
check lets go of it at once (`PlayerStore.release`: 6B-22 calls it). The record is read for this
alone, and only while Nanny Mode is on: off, nothing is noted of where anyone comes from. One
who comes in by a key and ticket alone has no record, and so no hold.

**The country file** (`server/net/geoip.js`; the plan's 6B-19). A connection's country is read
from DB-IP's free "IP to Country Lite" file ([IP Geolocation by DB-IP](https://db-ip.com), CC BY
4.0, credited in the game's Credits and under Nanny Mode's countries on the management page).

- **Fetched by the server**, into `geoip/` in its data folder, never kept in the repository:
  this month's file (last month's, if this month's isn't out), about 31 MB compressed, as the
  server starts and once a day after, whenever it holds none or an older month's. Only while
  Nanny Mode is on: off, nothing is asked of anyone. Turning it on fetches at once.
- **Kept only once it's read whole.** A download that's cut short, isn't the file, or holds
  too few ranges is let go of, and the file there was goes on answering. Settings says the
  file's month, how many ranges it holds, when it was fetched, and why the last fetch failed.
- **Looked up in memory** (IPv4 and IPv6 ranges in typed arrays, a binary search; an IPv4
  address written as IPv6 is the IPv4 one). No other service is asked about any connection.
- **Unknown** is the answer with no file, with one more than 62 days old, for an address in no
  country's range, and for the server's own network, which has no country. With unknown
  countries in Nanny Mode (as shipped), that puts players on the server's own Wi-Fi in it.
- As a newer file is read, whoever is in a world is looked at again.

**The server's players** (`server/storage/players.js`, `players.json` in the data folder; the
plan's 6B-1). A world's own players say who may come into it; this is one record for each player
who has come into any world here by their own identity, for what's decided server-wide later (a
ban that holds to a person, a mute, Nanny Mode's hold, a passed age check).

- **What it holds**, by their player id: their public key, the name they last went by, when they
  were first and last seen, on how many days (UTC) and for how many minutes they've played, an
  age band (none till they're asked), their standing and flags (empty till something sets them),
  Nanny Mode's hold (`nanny`: the listed country they were last seen from, and when; or none),
  a passed age check (`agecheck`: four things, below; or none), how many they've tried lately
  (`attempts`), and whom they've blocked (`blocks`, 200 at most: each by their own identity, or
  by their player id in a world if they have none).
- **Blocks and mutes** (the plan's 6B-5). A game on this server says when its player blocks
  someone or unblocks them; the server keeps it here and tells each world the player is in whom
  they've blocked there (`{ type: "standing", peer, blocks }`), and that world never sends them
  the blocked player's lines (core/netplay.js Session `blocks`). `standing.muted`
  (`{ until, by, why }`) is a mute by whoever runs the server: while it holds, nothing the
  player says is sent on any channel (`mayChat`; their game is told `silenced`), in every world
  here. It ends when it's lifted or `until` passes. Setting one is the moderation page's
  (6B-7); till then nothing sets it.
- **What it doesn't**: no email, no birth date, no address. One who comes in by a key and
  ticket alone, with no identity, has no record.
- **Written** as someone comes into a world and as they leave it, and as they block someone.
  **Read** as they come in, for their blocks and any mute, and for Nanny Mode's hold (above)
  while Nanny Mode is on.
- **Versioned** as the folder's other files are (`playersVersion`): an older server's is brought
  forward a step at a time, a newer server's refused. It's in the server's archives; the
  country file (`geoip/`) isn't, since any server fetches its own.

**Leave it off for now.** The file is right about a country most of the time, not all of it;
behind Cloudflare Tunnel the server goes by Cloudflare's own word for the country instead (above,
*What's in front of the tunnel's port*). And no age-check provider ships, so on a real server
nothing lifts a country's Nanny Mode yet (below).

**Age checks** (`server/access/agecheck.js`; the plan's 6B-22). A country's Nanny Mode, or an
unknown country's, lifts only on a passed age check at or over that country's age, never on an
age someone says they are.

- **How it goes.** The player asks to begin (`POST /api/v1/agecheck/begin`, by the session they
  came into a world with). The server starts a session with the provider, for the age the rules
  that hold them name, and hands back the provider's own page (https) to go to. The game asks how
  it went (`POST /api/v1/agecheck/status`), and the server asks the provider. A home server has
  no way for a provider to call it, so it asks.
- **Nothing the game says is a result.** The server asks the provider itself, by the session it
  started, and takes a pass only if the answer carries the reference the server gave that
  session and is for the age asked or over. A session is good for 30 minutes and for one answer.
- **A pass** lifts Nanny Mode at once in whatever worlds the player is in, with no restart,
  lets go of their hold, and lasts.
- **Anything else** (a fail, an age under the one asked, a session run out) leaves Nanny Mode
  on and everything else as it was. Three tries in 30 days, so that an adult a face estimate
  misread can try another way; a fourth is refused without the provider being asked.
- **Check again.** The server's admin can take a pass back
  (`POST /api/v1/server/players/<player id>/agecheck/again`), since a player's key can be
  carried to another device and so to another person. They're back in Nanny Mode where they
  stand, their tries afresh.
- **A provider** is an adapter: a name, `begin({ threshold, reference })` and `status(id)`. Its
  key is kept in the server's token store (the system's keychain, or `tokens.json`: under
  `agecheck:<name>`), never in the settings. **None ships**: a real one is the plan's 6B-24,
  which the owner has deferred. With none, `GET /api/v1/agecheck` says none is offered, `begin`
  is refused (`no-provider`), and the chat panel says "Age checks aren't set up on this server
  yet, so Nanny Mode can't be turned off here for now." The provider the tests use passes
  whoever a test says, and no setting can choose it.

**In worlds players host themselves** (the plan's 6B-25). The broker tells each game on it
whether its player is in Nanny Mode by where they connect from (the broker's word, `nanny`: `{
why, code, threshold }`, said only for one who is), and again when a Nanny Mode setting changes.
A world found through the broker is found by strangers, so it counts as a public one: Nanny Mode
on for public worlds applies. The country is the front's say or the country file's, as for a
world here. The server runs no part of such a world, so it can only say: the player's own game
keeps them to the phrases and tells the world's host (docs/WAR.md *Parties*). No record is read
for it (no hold, no age check): the broker isn't shown a player's identity.

**Fit for public worlds** (`nannyReady`; the plan's 6B-23). Settings lists, under Nanny Mode's
countries, what Nanny Mode lacks while it's on: no fresh country source (no country file, or one
more than 62 days old, and nothing in front of the server that says countries), or a country
list due its review (90 days after its oldest entry's `reviewed` date). The same is named in what
the server's public worlds still need (`publicReady`), which nothing makes ready yet. It's a
read-only check: it refuses nothing. What to do about each is in
[MODERATION.md](MODERATION.md), the owner's runbook.

**Reports of players, and the chat log** (the plan's 6B-6; `server/access/reports.js`,
`server/storage/chatlog.js`). In a public world alone, the world's thread tells the server each
line said (`{ type: "said", peer, line, to }`, from core/netplay.js Session `onSaid`), and the
server keeps it in `chat/<world>/<day>.jsonl`: who said it (their player id there, and their own
identity if they have one), the channel, the words, and the player ids it went to. Anything shaped
like a key, a token or a whole address is scrubbed first, as the structured log's lines are. A
day's file is deleted at 30 days, and `chat/` is left out of archives. The world's games are told
it takes reports (`{ kind: "reports", on }`), and a game's `{ kind: "report", about, why }` is
checked by the world (someone else in it, a reason there is), made into a report by the server
(`reports.json`: the two players, the reason, the last 20 lines between them, where each stood)
and answered (`{ kind: "reported", ok, reason }`). One player makes five an hour. Three different
players reporting the same one within ten minutes mutes them (`{ type: "muted", peer, on }` to
each world they're in; Session `muted`): their shouts and area lines are refused (`muted`) until
the admin reviews a report of them and lifts it (`GET /api/v1/server/reports`,
`POST /api/v1/server/reports/<id>/review`). The overview carries `reports: { waiting, muted }`.
No world can be public yet, so none of this runs outside the tests. What to do with a report is
in [MODERATION.md](MODERATION.md).

**Who comes into a public world** (the plan's 6B-2). Three things hold a public world to known
players, each off or unused till a world is public:
- The server's `publicWorlds` setting (on as it ships) must be on before any world can be made
  public, beside the shared preset and the server being ready (`publicReason`,
  `server/access/cap.js`).
- A public world keeps its players' **own** heroes, made in it (its characters set to `own`): its
  settings can't say otherwise, and its thread refuses a hero brought or copied in.
- Nobody comes in but by their **own identity**: a proof shown now, or a ticket or session of a
  player the world already knows by one (`unproved`, 401, from `policy.allows`). Its owner and the
  admin too. A world that isn't public still takes a key and ticket alone.

**What a public world asks first** (the plan's 6B-4; `server/access/age.js`). Before a player
first goes into a public world they're asked the month and the year they were born, on a screen
that says nothing of which answers are let in, and shown its rules, which they agree to
(`POST /api/v1/players/age { player, month, year, rules: true }`, their proof fresh). The server
works out a band (`under13`, `13to15`, `16to17`, `adult`; in the month of a birthday it takes
the younger) and keeps the band alone on its record of them (`ageBand`), with the day they
agreed (`flags.rules`): never the month, the year or a date. The first answer stands; answering
again changes nothing.

- One who hasn't answered is refused at a public world's door as `ageAsked` (403): the game
  shows the screen, then goes in as they were going. Being asked isn't counted against their
  address as a refused entry is.
- An answer under 13 is refused as `tooYoung` (403), and so is every public world's door for
  that player from then on. The game remembers it on the device too (`pellagos.age`), apart
  from the identity, so a new code there isn't asked afresh.
- A world that isn't public asks nothing of anyone. The name they go by is read by the public
  worlds' filter here too (`name`, 400).

A player can make themselves a **new code** if theirs may have been seen:
`POST /api/v1/players/rekey { player, next }`, both proofs fresh (the old key's and the new).
Everything the server keeps of them moves to the new identity: their record in `players.json`,
who they are in each world (`access.json`), blocks others have on them, and any mute reports put
on them. Anyone in a world under the old one is sent out, to come back by the new. The old code
is then nobody the server knows: used again it's a newcomer's.

In the game (docs/GAME.md, the title's **You**): a world's card says whether it's public
(`public`, beside its name and rules), and the first time a player goes into a public world from
a device they're shown their code to save first (**Save your player code first**: copy it or
save it as a file, then **I've saved it**), once for that identity. **Make a new code**, under
You and pressed twice, makes a new identity on the device and asks each server the device has
played on to move them to it (`rekey`); a server that couldn't be reached still knows them by
the old code, and they'd be a newcomer there.

**The filter for public worlds** (the plan's 6B-8; `server/access/wordfilter.js`). In a public
world a typed shout or area line is read before it's said (core/netplay.js Session `filter`,
set by the world's thread): one with a blocked word is refused (`filtered`), and the rest has
its web addresses replaced with "[link]". A hero's name is read as they come in (refused
`name`), and a player's name at `/enter` (400 `name`). The shipped words are hashes of each
word as the filter reads it (`BLOCKED_HASHES`), never the words; the owner's own come from
`blocked-words.txt` in the data folder, read as the server opens and given to each world's
thread as it starts. Text is read as letters alone: lower case, accents off, look-alikes and
digits as the letters they stand for, a letter repeated three times read twice (and, a second
way, any repeat read once). A word is matched whole, with a common ending, or spelled out in
single letters; only words of seven letters or more are looked for inside longer ones. The area
channel is on in public worlds from this change. What it's for and isn't is in
[MODERATION.md](MODERATION.md).

**Moderation and the audit log** (the plan's 6B-7; `server/access/moderation.js`,
`server/storage/audit.js`). The management page's Moderation tab (`GET /api/v1/server/moderation`,
`POST /api/v1/server/moderation/<action>`, the admin's alone) can mute a player for an hour, a
day or seven (their record's `standing.muted`, read by every world's `mayChat`), send them out,
ban them from one world (that world's own ban, now with an optional end: `banned.until`, lifted
as they're next looked at once it's passed) or from the server by who they are
(`standing.banned`; refused at every world's door and on the play socket as `banished`), lift
any of those, rename a hero a world keeps (the player's sent out first; the world's own thread
renames the kept hero after whatever it's keeping, `{ type: "rename", player, slot, name }`, or
the file is renamed where it lies with the world set aside; never a hero in the world, whose
name every game's copy holds), and dismiss a report. Each writes one line to `audit.jsonl`
(`{ at, by, action, target, reason, report, until }`, scrubbed as the log is, kept 12 months, in
the archives) and one to the server's journal. An action that names a report marks it looked at
and `upheld`; a dismissal marks it `dismissed`. What to do when is in
[MODERATION.md](MODERATION.md).

**A world's moderators** (the plan's 6B-15; `server/access/policy.js` `MODERATOR`,
`server/access/moderation.js` `inWorld`). A world has a fourth part, `moderator`, between owner
and trusted (`server/access/world.js` `ROLES`). Nobody has it until a world's owner gives it
(the Players tab's **Part**, or `POST /api/v1/worlds/<id>/players/<player>/role`). In the game
a moderator is a trusted player (`gameRoleOf`): nothing a game sends or keeps knows the part.
Through the server, by their own session, a moderator may do four things in their world and no
other: send a player out (`player.kick`), ban one (`player.ban`) or mute one (`player.mute`)
for 24 hours at most, and read and answer the reports made there (`world.reports`). Never to an
owner or another moderator (refused `outranked`), never for longer (`long`), and never a ban
lifted (`player.unban`, an owner's), a part given, a key taken back or a setting changed.
`GET /api/v1/worlds/<id>/moderation` gives the world's reports (who made each and who it's of
by their ids in the world and their names, never their identities), who's muted or banned in it
and who's here; `POST /api/v1/worlds/<id>/moderation/<mute|unmute|kick|ban|dismiss>` takes
`{ player, for: "hour" | "day", reason, report }`. A world's mute is kept with its player in
the world's `access.json` (`muted: { until, by, why }`) and silences them in that world alone,
as the server's mute does everywhere. Each action is a line in `audit.jsonl`, `by` "a
moderator (<their id in the world>)". An owner may use the same routes, for as long as the
Moderation tab allows. In the game it's the World panel's **Moderate this world…**, for
owners and moderators (`client/js/main.js` `showModeration`, the `#worldmod` dialog;
`ServerClient.moderation`, `moderate`, `unban`): the lists above, a length and a reason, and a
button for each action. The panel reads the part the player came in with, so one made a
moderator while in the world sees it when they next come in.

**Floods, and the door's caps** (the plan's 6B-3; `server/access/limits.js`, `server/play.js`,
core/netplay.js `HEARD_KINDS` and `FLOOD`). What a player's game says to its world is held to
three allowances, each apart so none can use up another's: commands (30 a second, 60 at once,
as since #697), chat (lines said and which lines they take: 5 a second, 30 at once) and reports
and blocks (1 a second, 20 at once). More than that is let go of and counted, as it always was;
every allowance is far above what a game sends. Under those, the play socket lets through 1,200
messages a minute from each player, of any kind.

A game whose messages are let go of 300 times within ten seconds, by the world or by the
socket, is **flooding**. The server counts it (`play.floods`: `{ seen, kicked }`). With the
server's `floodKicks` setting on (off as it ships: a switch, with its expiry date in
`test/netcode.test.js`), it sends that player out (`closed flood`; they can come straight back
in) and writes a line to `audit.jsonl`: `by` "the server", `action` `flood`, the world and the
player, and what kind tipped it. The Moderation tab shows it as "Sent out by the server". A
game hosting in a browser is only told (`Session.onFlood`) and does nothing.

The door counts sockets three more ways, beside 32 from one address: 64 from one **network** (an
IPv4 address's /24, an IPv6 address's /64: `prefixOf`), 16 from one address that **haven't
entered a world yet** and 256 of those in all (each has ten seconds to enter, as before). One
more than any of those is refused as the address cap always was (429). A server opened with
limits of its own (a soak's) never has these lower than its limit for one address.

**What's kept, and for how long** (the plan's 6B-11; `server/retention.js`). The retention job
runs as the server starts and every 6 hours, and only ever lets go of what's past its time:

| What | Kept |
|---|---|
| The address a player last came from (`access.json`), and an address ban | 30 days after they were last seen in that world; a ban till it's run out |
| The chat log (public worlds) | 30 days |
| Crash reports | 30 days |
| The anomaly log (a player's counts for each hour of a public world) | 30 days |
| Reports of players, and the audit log | 12 months |
| A network a ban closed, and newcomers by address (`networks.json`) | 7 days, and a day |

A report can be **held** (`POST /api/v1/server/reports/<id>/hold { on }`, the admin's): one
held is kept past its 12 months, with the lines it carries, till it's let go of again. That's
for what's reported as against the law, kept for whoever must see it.
`GET /api/v1/server/retention` says when the job last ran and what went. Public worlds need it
to have run in the last day (`publicReady`'s `missing` says so when it hasn't).

**A player's own export and deletion** (the plan's 6B-11; `server/access/personal.js`). Both
are asked by the player's own identity's proof, as coming into a world is, so only the holder
of a player code can ask either of that player.

- `POST /api/v1/players/export { player }` gives `{ kept }`: the server's record of them; who
  they are in each world (their id there, part, first and last coming, last address, heroes by
  name); every line of theirs still in the chat log; the reports they made, and how many were
  made of them (never who by); what's been done about them (the audit log's lines); their hours
  in the anomaly log; and whether
  a ban of them has closed a network. `null` for someone it knows nothing of.
- `POST /api/v1/players/delete { player, confirm: "delete" }` lets go of it: the record; in
  each world their identity, name and address (their place and heroes stay, by the ticket
  alone, with no one's name to them); who said their chat lines and who made their reports.
  Anyone in a world by that identity is sent out first. It answers with what's still kept:
  reports of them and the audit log's lines, for as long as any are kept; and, for one the
  server's banned or muted, their id and that standing till it ends, or deleting would be the
  way round a ban.

**The anomaly log** (the plan's 6B-14; `server/access/anomalies.js`). In a public world, each
player's play is counted by the hour, five ways: commands their game asked, gold gained, gold
spent or given, items that changed hands in their trades, and kills. The world's thread counts
(`Tally`: commands as it's asked them, kills and trades from each step's events, gold from how
much they hold each time it tells) and tells the server every minute (`{ type: "tally",
tallies }`); the server adds them into the player's hour and writes it to `anomalies.jsonl`
once the hour's over (`{ hour, identity, world, name, commands, goldIn, goldOut, items, kills,
over }`).

The first time a count passes its threshold in an hour, the server opens a **report** of that
player, by "The server", as cheating, with a note of what it counted: it's on the Moderation
tab with the rest. Nothing's done to the player; a person reads it. The thresholds
(`ANOMALY`) are far above play: 90,000 commands (25 a second all hour), 100,000 gold in or
out, 300 items traded, 2,000 kills. Only players in by their own identity are counted, and
only in public worlds. A player's hours are theirs to export and delete.

**Public worlds, on and off** (the plan's 6B-13). The management page's Overview has a
**Public worlds** panel: whether they're on (the server's `publicWorlds` setting, on as it
ships, so that an update never shuts a world that was open), whether the
server's ready for them and what it still lacks (`publicReady`: `GET /api/v1/server`'s
`overview.public`, `{ ready, missing, on, worlds, players }`), how many public worlds there
are and how many players are in them. **Turn public worlds off** asks first, then:

- everyone in a public world is sent out at once (`closed public-off`), their heroes kept;
- nobody's let into one, by a proof or by a session held from before (`publicOff`, 403; not
  counted against their address);
- none is listed in `/status`;
- a line goes in the server's journal, saying how many were sent out.

Every other world plays on. **Turn public worlds on** undoes it; nothing else was changed.

**Public worlds, listed** (the plan's 6B-12). `/api/v1/status` lists every public world among
its `worlds`, each card's `public` true, whatever its `listed` and `open` settings say: a
public world is one anyone may find. (`GET /api/v1/worlds` likewise.) The game's Multiplayer
screen has **Public Worlds**, which asks the servers it knows, and those named in its own
static list, `client/public-servers.json` (`{ version, servers: [{ name, address }] }`: the
official server), and shows their public worlds together. The list is empty till a world is
public, and none can be yet.

**The privacy and rules pages** (the plan's 6B-11; `client/privacy.html`, `client/rules.html`,
`client/pages.css`, `client/js/app/policy-page.js`). Two plain pages every server serves, at
`/privacy.html` and `/rules.html`. They read the same on every server, since they say what the
code keeps and the rules a player agrees to; `test/policy-pages.test.js` holds each time on the
privacy page to the constant the server keeps to, and the rules page to the five rules of the
game's own screen. The one thing that's the server's own is how to reach whoever runs it: the
**`contact`** setting (text, empty as it ships), said in `/api/v1/status` (`server.contact`)
once it's set and shown on both pages. `publicReady` names an empty one as missing. The game
links both pages from You (never from what a public world asks first, which says nothing of
who's let in, as the pages do); the Moderation tab has
**Hold (against the law)** on each report, lists the reports held, and says when what's past
its time was last let go of.

**Trust tiers** (the plan's 6B-9; `server/access/trust.js`). In a public world every player
is `new` till they've played 2 hours across 2 days on the server (its own record of them:
`minutes`, `days`), with no report of them upheld in the last 30 days; then `established`. A
new player **can't trade with another player**, either way: the world is told who's new as
they come in and whenever the server next looks (`{ type: "standing", peer, fresh }`), and a
trade asked by or of one is held (core/netplay.js Session `mayTrade`; the command goes to every
copy as `{ type: "trade", with, held: "you" | "them" }`, refused alike as `tooNew` or
`tooNewThem`; `NET_VERSION` 264). Shops, the party and chat aren't held back by a tier. Time
played is added as a player leaves a world, so the tier changes at their next coming in. A
world that isn't public reads no tier.

**Networks and newcomers** (the plan's 6B-10; `server/access/networks.js`). Two rules for
public worlds, each about players the server hasn't known before, and each only of visitors
from the internet (never the server's own Wi-Fi or machine, where one address is a household):

- **A ban from the server closes the banned player's network to newcomers for 24 hours.** The
  network is the prefix of the address they last came from (an IPv4 /24, an IPv6 /64). Nobody
  the server didn't know before the ban comes into a public world from it meanwhile (`network`,
  403). For 7 days after the ban, a new identity from that network **starts muted for 24 hours**
  (by "the server", with a line in the audit log); a moderator can lift it. Players known
  before the ban come and go as ever: a network is many homes. Lifting the ban opens the
  network at once.
- **No more than 3 new identities are met from one address in a day** (`manyNew`, 429): the
  open door's three-an-hour rule, made the server's. One it knows already is never counted.

`networks.json` keeps a ban's prefix (never the address) for 7 days and a newcomer's address
for a day. A world's own ban (its ticket for good, its address for 24 hours) is unchanged, and
so is a world that isn't public.

**What's kept of an age check** (for the privacy page, when there is one: 6B-11). Of a pass,
four things on the server's record of the player: that they passed, the age it was for, the date,
and the checker's name. Of anything else, a count of how many times they've tried in the last 30
days, and when the first of those was. Pellagos is told only yes or no. It never sees or keeps a
photo, a document, a birth date or an exact age, and it doesn't keep the provider's session, its
reference or the page it sent the player to.

The server works it out as a player comes in and tells the world's thread with their entry
(`{ type: "enter", ..., nanny, why }`), and again for whoever's in a world when a Nanny Mode
setting changes or a world's made public or not (`{ type: "nanny", peer, on, why }`): no restart.
The world asks it of every chat line (core/netplay.js Session `restricted`). Each player's flag
is in a world's players lists (`nanny`), for the management page.

The world tells its games too (6B-17): every game who's in it, for the icon by their names, and
each of those why (`why`: the reason, the country's code and its age, and nothing else known of
them), for the notice at the top of their Chat tab (docs/WAR.md *Parties*, Nanny Mode in the
chat panel). With no age check set up, that notice says it can't be turned off here for now.

## Crash reports

When a player's game falls over in a world here (a phone running out of memory, say) and they come
back into it, their game sends what its debug log kept of the crash, unless they've turned **Send
crash reports** off in its Game options (docs/GAME.md, *Crash reports*). A game opened with
`?shadow` whose frames differed from its copy sends what it found the same way, its event a
`shadow` in place of a crash and its summary saying so (docs/WAR.md, *The shadow*). Each world keeps the last
five it's been sent, with the world (`crashes.json` in its folder: backed up and archived with it,
left as it is by a restore, gone when it's deleted; server/storage/crashes.js), newest first.

- **Seeing them:** the management page alone, never a world's owner or players: a world's
  **Crash reports** (on its card, or its dialog's tab) lists each, when the game fell over and
  when the report came, who sent it (the name they go by here, or their player id), the crash's
  summary, how many events its log has, and the code it was.
- **Copy all** copies them all as one piece of JSON (the world, and each report: who, when, the
  code it was, and the log's events, the crash first); each one's **Copy** copies it alone, in
  the shape the game's own **Copy the log** gives, with who sent it and when. Where the browser
  won't copy (the page from another device on the Wi-Fi, over plain http), it's shown selected, to
  copy by hand.
- **Clear** (asked first) lets them all go. The world's journal says when one came in, and when
  they were cleared.
- **Sending one:** `POST /api/v1/worlds/:id/crashes {report}` with a player's session in that
  world (from `/enter`): the debug log as the game copies it, a crash among its events (no more
  than 10 events, and 256 KB); six a minute from one address at most. The admin's are `GET` and
  `DELETE /api/v1/server/worlds/:id/crashes` (server/api.js).

## Measured runs

A game opened with `measure=<name>` in its link counts every frame for some minutes and makes a
report of how the device kept up (docs/GAME.md, *Measuring a device*). In a world here, the game
sends that report to the server as the run ends. Each world keeps the last twenty it's been sent,
with the world (`measures.json` in its folder: backed up and archived with it, left as it is by a
restore, gone when it's deleted; server/storage/measures.js), newest first. Nothing's kept of who
sent one beyond what a crash report keeps: their player id here, the name they go by, and whether
they came from home or the internet; the report says of the device what a debug log says (its
browser, screen and cores). No game sends one unless its link asked for the run.

- **Seeing them:** the management page alone: a world's **Measured runs** (on its card, or its
  dialog's tab) lists each: when it began and when it came, who sent it, the run's name and how
  long it was ("ended early" for one the browser cut short), and how it went in a line (the
  frames' middle and 95th percentile, their work, a step of the world, the share of frames more
  than 50 ms late, the most held), with the quality it was drawn at, the frames a second the
  browser was asking for, how many were in the world, and what the run found of the device where
  it could: **heat** (its frames' work in the last twelfth of the run over their work in the
  second: 1 is no warmer) and whether **the graphics card** was the limit (the frames came quicker
  for the twenty seconds it drew half the pixels) or not.
- **Minutes** shows the run minute by minute: the frames, their interval (middle, 95 in 100,
  worst), their work and a step (95 in 100), the frames over 50 ms, and the most held (MB).
- **Copy all** and each run's **Copy** copy them as JSON (the world, who and when, and the whole
  report: every phase's percentiles each minute, the histograms, every reading of what was held),
  as crash reports are copied; **Clear** (asked first) lets them all go. The world's journal says
  when one came in, and when they were cleared.
- **A run cut short** (the phone closed the page for what it held, or the server couldn't be
  reached as the run ended) isn't lost: the game keeps the report on the device every ten seconds,
  and sends it, as far as it got, the next time that player's in the world.
- **Sending one:** `POST /api/v1/worlds/:id/measures {report}` with a player's session in that
  world: the report as the game makes it (a format number, a row for each minute, 31 rows and
  64 KB at most; the game's own is under 48 KB for fifteen minutes); six a minute from one address
  at most. The admin's are `GET` and `DELETE /api/v1/server/worlds/:id/measures` (server/api.js).

## Device tests

The game's debug overlay runs **device tests** (docs/GAME.md *Device tests*): each a measured run
on a player's device with a verdict against the scaling plan's targets. Their results come here.

- **Who may send them** is the `deviceTests` setting (Settings): *Nobody*; *its admin, and
  worlds' owners and moderators* (as it ships); or *every player in a world here*. A game is
  told on its way into a world whether its player may (`deviceTests: true` in `/api/v1/enter`'s
  answer), and sends none otherwise.
- **What's kept** (server/storage/devicetests.js): for the whole server, not a world, in
  `device-tests.json` in the server's folder: the newest 500 results. Each is the test, when it
  ended, the device's kind ("iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)": the models its
  screen could be, a guess among those that share it, its system's version and its screen;
  "Mac, Safari": never anything that tells one person's device from another's of its kind), the
  quality, the game's code and build,
  some two dozen numbers (frame times, draw calls, memory, heat) and each check with its verdict.
  A run in a world joined also keeps what its link was (how the world's played, the round trip,
  KB a second heard, the shadow's frames compared and differences, the forecast's corrections,
  how often the view was taken again and the page put away). And each keeps its device's
  **topology**: system, browser and version, the graphics card as the browser names it, the
  screen, the page's size and the size it's drawn at, cores and memory as told, touch, the
  largest texture, and the connection as the browser tells it (its kind, Mbit/s, data saving).
  That's still the kind of device and never which one; the browser's agent isn't kept.
  Of whoever sent it: their id and name in the world, their part in it, the world, and whether
  they came from home or the internet, as a measured run keeps.
- **Its verdict is worked out here**, from its numbers, not taken from the game: a result can't
  say it passed what it didn't. A check set against another test (the players' draw calls over
  that device's solo run) is set against that device's newest result of it kept here.
- **Reading them:** the management page's **Device tests** tab. A panel for each test, a row for
  each kind of device: how many runs and how they went, the last one's verdict, and the median
  and the worst of frame time's 95th percentile, draw calls, memory and heat. **Checks** shows
  the last run's checks, each with what it came to and what it's held to. **Copy** and **Copy
  all** give the results as JSON; **Clear** lets them all go.
- **The runs waited on from real devices** (the game's **Run Critical Tests**, docs/GAME.md
  *Capture Critical Testing Data*): the phone checkpoints P2 to P5, each a run the device plays
  itself in a world here and sends as it ends. The **Performance** tab's **Client test runs**
  panel has them with every other result, by device (*Performance testing*, below). They stay
  till they're cleared, there or here: both clear the same file.
- **Sending them:** `POST /api/v1/worlds/:id/tests {results}` with a session in that world: up
  to 20 at once, 96 KB, six sendings a minute from one address; one sent twice is kept once. The
  admin's are `GET` and `DELETE /api/v1/server/tests`, and `GET /api/v1/server/tests/file` (all
  of them as a JSON file to save).

### Measuring a phone

The owner's own, by hand (generated/multiplayer_scaling_plan.md, `0-10` and `0-11`). For each
table wanted (8 players spread, 8 in one town, each with and without a field battle):

1. **The world:** on the Mac, a world running on the server with the other players in it, placed
   as the table says. Make an invite link for it (the management page, the world's **Invite
   players**).
2. **The phone:** off the charger, out of its case, the screen at half brightness, Low Power Mode
   off (a run at 30 frames a second, the report's `hz`, is thrown away). On plain `http://` (the
   Wi-Fi address) the browser gives a page no wake lock, so set Auto-Lock to Never for the run;
   from the server's `https://` address the game keeps the screen awake itself.
3. **The link:** the invite link with `?measure=<name>&minutes=12` put in before its `#`, a name
   for each table:
   `http://<the Mac>:8480/?measure=iphone-8-spread&minutes=12#server=…&world=…&key=…`. Open it in
   Safari on the phone and go into the world. The countdown starts at the top of the screen once
   the game's under way ("Measuring iphone-8-spread: 12:00 left").
4. **For twelve minutes, play:** walk and fight as the table says, and leave the game in front
   the whole time (put away, the run stops, and goes on when it's back). Twice in the run, for the
   twenty seconds up to 6:00 and up to 11:00, the picture's a little softer: the game's drawing
   half the pixels, to tell whether it's the graphics card that holds the frames back. Play
   through them.
5. **What comes back:** the words turn to "Measured iphone-8-spread: sent to <the server>". On
   the Mac, the management page (`http://localhost:8481`), **Worlds**, the world's **Measured
   runs**: the run's row, its **Minutes**, and **Copy** for the whole report to paste into the
   baseline. The plan's reading of it: green is a step's 95th percentile at 5 ms or under, the
   frames' at 20 ms or under, fewer than 1 frame in 100 over 50 ms, heat 1.25 or under and 400 MB
   or less held; amber is a step's 95th percentile at 12 ms or under; anything else is red.
   If the words say it couldn't be sent, **Copy results** on the phone copies it (selected to
   copy by hand, on plain `http://`), and it's sent anyway the next time the phone's in the world.

**Where the phone gives up** (`0-10`, once in Safari and once from the Home Screen: Share, Add to
Home Screen, from the link with `measure` in it, which the Home Screen app keeps). The phone
cabled to the Mac; on the Mac, Console.app with the phone chosen and `jetsam` in its search, and
Safari's Develop menu, the phone, the page's Web Inspector, Timelines, Memory. Open the link with
`&minutes=30` and play into whatever holds most (a city, a field battle, a dungeon after it) until
the page is closed and loaded again. Note what Console says of it (which process, its footprint
and the limit it passed) and what the Memory timeline last showed. Then go back into the world
(any link will do): the run cut short is sent as the phone comes in, and its **Copy** gives
`held.mb`, the game's own count every two seconds to within ten seconds of the end. The game's
count at the end against Console's footprint is the calibration the memory guard's marks
(`MEMORY_GUARD.marks`, client/js/app/memoryguard.js) are reset from. On the Mac, for the same
note: how many performance cores it has (`sysctl -n hw.perflevel0.physicalcpu`), and the quality
of service the menu-bar app runs the server at (`sudo powermetrics --samplers tasks
--show-process-qos -n 1`, the `node` row).

## Server tests

The management page's **Server tests** tab runs the server's own suites on the computer it runs
on (`server/servertests.js`): the server's side of what the game's debug overlay runs on a
device. Each is played in a process of its own, never in the server's, one at a time. A soak or
the drill starts a second, throwaway server in a folder of its own on a port of its own;
nothing of this server's worlds is touched.

| Group | Test | About | What it does |
|---|---|---|---|
| Load | A quick look | 1 min | 8 players walking for 20 s: that the load plays here. Noted, not judged |
| Load | The baseline table | 10 min | 8, 25, 50 and 100 players spread and walking: what a step costs and where, what each player's sent, memory (the plan's 0-11). Noted, not judged |
| Load | Stage 1's gate | 15 min | Its six runs and its verdict (1-14). The first run here that misses no line is kept as this computer's baseline (`gate-baseline.json` in the data folder), and every run after is held to it |
| Step | The step budget | 2 min | A world stepped for a minute: no step over its budget |
| Step | The view feed, flat out | 1 min | 8 players playing from views alone, stepped as fast as the computer goes: what the view feed costs a step with the processor kept busy, to compare between machines (a soak's paced world can read high on a computer that runs an idle thread slowly). Noted, not judged. Not in the pack |
| Soak | Server soak, 10 minutes | 11 min | 4 players with a copy of the world each: steps on time, the world keeping its pace, everyone still in |
| Soak | Server soak with a crowd | 11 min | The same with 25 thin players besides |
| Soak | Server soak with 300 links open | 4 min | 2 players, and 300 more links to the play socket held open at once: none refused (6C-5: what a Mac must take with its limit on open files) |
| Soak | Server soak, 30 minutes; 2 hours | 31 min; 2 h | 8 players. The 2 hours is the one that judges memory (flat after the first hour) |
| Soak | Replicated-world soak | 11 min | 8 players playing from views alone: what the views cost, the bytes each is sent |
| Soak | Shadow soak | 11 min | 8 players in lockstep, each also sent its views and holding every frame to its own copy: nothing may differ; and what the views cost, dark (3-17). Four of them run to the nearest dungeon, go in, come out and go in again, so a dungeon's floor and its door are held too. Not in the pack: gate (a) reads it (*The first replicated world*, below) |
| Soak | Join storm into a replicated world | 6 min | Twice, 20 players saying hello within a second to a world one is in: 20 who'd been in and went out, then 20 strangers never yet in it. No step of the world's over its 50 ms as they come in, each sent their view. Gate (b) reads it. Not in the pack |
| Restart | Drain and restart drill | 2 min | 25 players given 20 seconds' notice, drained, the server started again: back within 30 s at the 95th percentile, as who they were, no character lost (6C-3's gate) |
| Restart | Trading while the server's killed | 3 min | A second world server of its own, keeping its worlds in its database too, with 4 players passing gold back and forth; its process killed dead 6 times with no warning and started again. Each time, and at the end, the heroes it kept have all their gold between them and no more (6D-4) |
| Link | Network drill | 20 min | Players coming into a world and playing it as a phone does, over links that are far, thin, held up, cut, dead without a word or asleep: fourteen scenarios in a replicated world and again in lockstep, then five minutes of anything at any time in each (`npm run drill:net`, contribution.md section 2). Not in the pack |

- **Run** plays one. **Run all in series** plays the pack one after another (the step budget,
  the table, the gate, the two 10-minute soaks, the replicated soak and the drill: about an
  hour); the two long soaks are run by themselves. One thing runs at a time; **Stop** ends the
  one going and drops those still to come, and what it had measured is still kept.
- **With players in, it asks first.** A test takes processors and memory their worlds are
  stepped with: they're slower meanwhile, and the test's own numbers are worse for sharing. The
  page says how many are in and what it costs them, and runs it only if you go on. They're
  truest, and kindest, with nobody in.
- **What's gathered.** From the test: its own numbers (a step's mean, 99th percentile and
  worst; pace; memory; bytes sent; the time out of the world) and a verdict: *Passed* or
  *Failed* for a judged test, *Noted* for one that only measures, *Stopped*, or *Couldn't be
  played*. From this server meanwhile, looked at every 15 seconds: how many players were in
  before, at the most and after, its worlds' slowest step, its memory and the machine's load.
  And what the computer is (processor, cores, memory, Node) and the game's version.
- **Results** are kept in `server-tests.json` in the server's folder, the newest 40, across
  restarts. **Copy the result** copies one run's whole text (all of the above and everything
  the run said) to paste to whoever reads it; **Copy the table** copies a line for each result.
  Where the page isn't let copy, the text is shown selected to copy by hand. **Clear** lets
  them all go.

A release carries the scripts they play (`scripts/load.js`, `step-budget.js`, `view-budget.js`, `server-soak.js`,
`view-soak.js`, `stage2.js`, `drain-drill.js`, `restore-drill.js`, `trade-soak.js`, `net-drill.js`: the Mac app, the Linux archive and the Docker
image). The routes are the admin's alone: `GET /api/v1/server/servertests` (the tests, what's
going, who's in, the results without their text), `POST {test}`, `{tests}` or `{pack: true}`
(with players in, only with `confirmed: true`; else 409 `players-in`), `DELETE
/api/v1/server/servertests/going` (stop), `GET /api/v1/server/servertests/:id` (a result
whole) and `DELETE /api/v1/server/servertests` (clear).

### Capture Critical Testing Data

At the top of **Server tests** is **Capture Critical Testing Data**, with one button, **Run
Critical Tests**. It plays, one after another, every run the game's development is waiting on
from this computer: a server test from the tables above, or the performance soak below with the
options wanted. You needn't know which, or with what options: the list comes with each version of
the server, in `server/criticaltests.js` (`CRITICAL_TESTS`), and under each run the panel says
what's wanted of it, why, about how long it takes, and how it ended the last time.

- Press **Run Critical Tests** with nobody in (with players in it asks first, as any test here).
  It says which run is going and how many are to come; **Stop the critical tests** ends the one
  going and begins none after it. No other test can be begun meanwhile.
- Each run is kept exactly as if you'd run it from its own place: a server test under *Results*
  below, a soak under *Performance*, and the gates read them as any other.
- When it's done, **Copy the critical data** gives the whole capture as one text: each run, what
  was wanted and why, how it ended, and its result whole. Paste that to whoever's waiting. There's
  no key or secret in it. The last capture is kept in `critical-tests.json` in the data folder.

The list is development's to keep (contribution.md, section 2, *Capture Critical Testing Data*):
a run is added when a change needs a real machine's numbers, and taken out once they've been
read, so the button plays only what's outstanding. With nothing outstanding the panel says so and
there's no button. So after updating the server, look here: if runs are listed that haven't been
captured on this version, one click is all that's asked.

The routes are the admin's alone: `GET /api/v1/server/critical` (the list, what's going, who's
in, the last capture), `POST` (begin them all; with players in, only with `confirmed: true`),
`DELETE /api/v1/server/critical/going` (stop) and `GET /api/v1/server/critical/report` (the last
capture as text). `test/criticaltests.test.js`, `test/admin.test.js`, `e2e/admin.spec.js`.

### Performance testing

**Performance**, on the management page, runs the replicated-world soak (`scripts/view-soak.js`,
`npm run soak:view`) as you ask for it there and shows what it measured when it ends
(`server/performance.js`). It's for finding what a computer can carry and where a step's time
goes: a server test's soak answers pass or fail with a few numbers; this keeps the whole of it.

- **What's asked for**: the players (2 to 100), the minutes (1 to 120; the first two aren't
  judged), whether the players start fights (field battles among them, on as the page opens),
  whether they're all in one town, and where the views are made (a thread of
  their own, as shipped, or the world's thread: the `feedThread` setting's two values, for that run only;
  the server's own setting isn't changed), and how the war's news and who's come are paced (8 KB
  a second each, as shipped, or as fast as each link takes them: the `feedPace` setting's
  two values, the same way; a run always says which, so it never takes another).
- **How it runs**: as a server test does, in a process of its own on the server's computer: a
  second, throwaway server in a folder of its own with pretend players, each sent views of one
  world. Nothing of this server's worlds is touched, but it takes the processors they're
  stepped with, so with players in the page asks first, and the run says who was in. One test
  runs at a time, a performance test or a server test. While it goes the page says how long
  it's been going of how long it's to take, with the last lines the soak said (a line a
  minute: the steps' 99th percentile, how many are in the battle, how busy its thread is), and
  **Stop** ends it (a stopped run leaves no statistics: the soak writes them at its end).
- **What's shown after**, for the run chosen in **Runs** (the one just ended, of itself):
  whether anything failed and what; the steps counted, their mean and the lengths half, 90 in a
  hundred and 99 in a hundred were within; the worst minute's 99th percentile and how many
  minutes were over the budget; the pace kept; what the views cost a step and what each player
  was sent; memory; and then
  - **Each minute**, charted: a step's 99th percentile (the dashed line is the 50 ms budget)
    and mean, how busy the world's thread was, how many were in the battle, the world's memory
    and the server's;
  - **Where a step's time went**: each pass of a step over the whole run, the dearest first,
    with its seconds, its share and what one call cost (the 24 dearest);
  - **How long steps took**: how many ended within each length;
  - **The steps that came late** (over 50 ms; the latest 32): when, how long, and the passes
    that were slowest in each. The soak's report carries them (`late`: `server-metrics.js`
    `lateOf`).
  **Copy it as text** copies the run with those tables, tab-separated, to paste to whoever
  reads it or into a spreadsheet.
- **Runs** are kept in `performance-runs.json` in the server's folder, the newest 12, across
  restarts; **Clear** lets them all go.
- **Client test runs**, the panel under them, is the other side of it: what players' own
  devices measured and sent here (*Device tests*, above; the game's Run Critical Tests and
  Device tests). In all: results and devices, frame time's 95th percentile, the round trip and
  KB a second heard (the median and the worst), the shadow's frames compared and differences.
  **The runs waited on**: each run development wants from a real device
  (`client/js/app/devicetests.js` `DEVICE_CRITICAL`), since when, how many have come in from
  how many devices, and the last one's verdict. **By device**: what it is (system and browser;
  graphics card, cores, memory, largest texture; screen, page and drawn sizes, touch,
  installed), how it was joined (the connection's kind, Mbit/s, how the worlds were played),
  its runs and how they went, and the same three numbers. **Copy client runs** and a device's
  **Copy** give them as JSON; **Download client runs** saves them as a file
  (`pellagos-client-test-runs.json`); **Clear client runs** lets them all go, asked first.
  They're kept in `device-tests.json` in the server's folder (the panel says where), plain
  JSON, across restarts and until cleared: read it there with anything that reads JSON.

Its numbers are this computer's, with whatever else it was doing: compare runs made the same
way on the same machine, and run it with nobody in. The routes are the admin's alone: `GET
/api/v1/server/performance` (what can be asked for, the run going and its last lines, who's
in, whether a server test is going, the runs in short), `POST {options: {players, minutes,
fights, oneTown, feedThread, feedPace}}` (with players in, only with `confirmed: true`; else 409
`players-in`; 409 `performance` for what isn't a run or while a test is going), `DELETE
/api/v1/server/performance/going` (stop), `GET /api/v1/server/performance/:id` (a run whole:
its statistics, what it said, and it all as text; 404 `no-run`) and `DELETE
/api/v1/server/performance` (clear). `test/performance.test.js`, `test/admin.test.js` and
`e2e/admin.spec.js` hold it; the client test runs, `test/devicetests.test.js`, `e2e/admin.spec.js`
and `e2e/replicated.spec.js` (Run Critical Tests played in a replicated world, and what the
server keeps of it).

### The first replicated world: gate (a)

The plan asks for a list of things to be true before a replicated world opens to players: one
world of 8, entered by key (generated/multiplayer_scaling_plan.md, *The four gates*, gate (a)).
The Server tests tab has them as a list, each **Met** or **Not yet** with why, and how many are
met (`server/access/gate.js` `gateA`, as `publicReady` is for public worlds). It opens nothing:
a replicated world is opened by hand, with the server's Replication setting and a world's
netcode. Each condition is one of four kinds:

- **Read by the server**, from the latest result of one of its own tests (one stopped or that
  couldn't be played isn't a run), with **Run its test** beside it:
  - *Stage 1's gate passed on the Mac*: the Server test of that name said "met", on a Mac. Met
    on another computer, it says so, and isn't: the gate's run is the Mac's.
  - *A shadow soak with nothing differing*: the **Shadow soak** passed, with no differences in
    frames that were held to a copy (none held proves nothing).
  - *The view feed within its cost*: the Server test **The view feed, flat out** at no more
    than 0.5 ms of a step on the mean and 20 KB a second each player. (Until 25 December 2026
    this read the Shadow soak's own figure, as `dark-cost`: a computer that runs a mostly
    idle thread slowly says that dearer than the work is, the Mac 0.77 ms where its feed
    flat out is 0.091. The owner's ruling: the flat-out measure is the one read.)
  - *No player's game has reported its shadow differing in the last 7 days*: a game opened with
    `?shadow` that finds a difference sends it as a crash report is sent; those kept by any
    world here count against it.
- **Held by the build**: the welcome's size and time, the forecast's limits over the mirror,
  the six replicated browser tests, the refusal's words, the far door's limit. A running server
  can't find these out; each names the test that holds it, which every release has passed.
- **Yours to say**: seven nights of shadow with nothing differing and 100 bot-hours (the nightly
  Scale workflow on GitHub plays it, 8 shadows for 110 minutes, and its run's summary says how
  many nights running nothing has differed and their bot-hours: `scripts/shadow-nights.js`;
  soaks on the Mac count too). It says how it's done. **Say it's done** marks it, with who said
  so and when; **Take it back** unmarks it. Both are journalled. It's kept in `gates.json` in
  the server's folder.
- **Waived by the owner** (26 December 2026): the kill switch rehearsed here, a release's
  rollback rehearsed on the Mac and on Linux, and the phone checkpoints P2 to P5. Each stays in
  the list under its own id, **Met**, saying it was waived, with nothing to say of it (the
  route refuses). The checkpoints' numbers are read from real devices all the same, by the runs
  a device plays itself: the game's Run Critical Tests, and this page's Client test runs
  (*Performance testing*, above).

**Gate (b), more than 8 in a public world,** is listed under it the same way (`gateB`): what
the plan asks before a public, replicated world takes 16. Meeting it raises nothing: the cap's
rule is `server/access/cap.js`, whose `publicReady()` answers no until a release of the server
raises the tiers (the plan's 3-37), once you've signed the gate. The panel says the most a world
here may take now.

- **Read by the server**: that gate (a) is met; Nanny Mode on, its country source and list
  fresh (`nannyReady`); the Contact setting; that the internet comes in through its tunnel and
  not on a port of its own; that the retention job ran in the last day; the latest **Drain and
  restart drill**, **Trading while the server's killed** and **Join storm into a replicated
  world** (Server tests); that an off-site
  set was sent in the last six hours and none has failed since; that the backups were proved to
  restore in the last 8 days; and the gate's soak, read from **Performance**: the latest run of
  20 players or more (1.25 times 16), starting fights, that wasn't stopped. That it passed with
  every minute's 99th-percentile step under 50 ms; that its players were sent 20 KB a second on
  the mean at the most, and no more than 30 KB came to any one of them in any one second (each
  player counts what comes in each second by its own clock: a run from before that was measured
  says so, and is played again); and that it was two hours on the Mac. And the canary's count:
  10 hours of people's time in this server's replicated worlds, and a view sent again no
  oftener than once in a player-hour. The server counts both as it runs (a look every ten
  seconds at who's in each replicated world, and at how many views each has told again), keeps
  them in `canary.json`, and judges the rate only once there are 10 hours. A soak's players
  aren't in it: a soak plays on a server of its own.
- **Held by the build**: what public worlds need (6B-1 to 6B-14), the shared rules, the ledger,
  the duplication suite, the hardening, fuzz and view-leak tests, the far door's limit and the
  welcome queue.
- **Yours to say**: that the soak came through the front players will use; Stage 2's gate on
  the Mac; each alert seen on your phone; moderation and Nanny Mode rehearsed with a second
  device; the legal checklist; phone checkpoint P6.

A KB in both gates is 1,024 bytes, as the soaks count one (`KB` in `server/access/gate.js`), so
a run reads the same in the gate as in its own report: 20 KB is 20,480 bytes a second and 30 KB
is 30,720.

**The raise itself** is one constant, `CAP_RAISED` in `server/access/cap.js`: null as the
server ships, which is what makes `publicReady()` answer no (its `missing` names "a release of
the server that opens public worlds and raises the cap past 8"), keeps every world's settings
from being read as public or shared, and holds the ceiling and a world's `mostPlayers` to 8.
No setting of the server's or of a world's stands in for it. Signing gate (b) is a release
that sets it to 16, with `test/cap.test.js`'s pin and `CLAUDE.md`'s line (the plan's 3-37).
From then the server's ready only as it stands (Nanny Mode, the retention job, its contact),
a public world on the shared preset can be made, and you raise `mostPlayersCeiling` to 16
yourself, in Settings.

**The whole report.** Above the gates, **Copy the whole report** copies both gates with why
each condition is or isn't met, the canary's count, the latest result of each server test with
its numbers, and the two newest performance runs whole, as one text (`server/report.js`;
`GET /api/v1/server/report`, the admin's alone). It's for whoever reads the server's state for
you and isn't at its computer: paste it to them. There's no key or secret in it.

The join storm is played twice. In the first its players have all been in the world before
they go out and come back, so the ground they stand on is made. In the second they're strangers
(`--strangers`): let in at the door and no further, their heroes never in the world till they
all say hello, each by their own people's town, so their ground is made as they come. The
welcome queue lets them in a few at a time: on the container the last stranger had a frame
5.5 s after their hello, and no step went over 50 ms.

The routes are the admin's alone: `GET /api/v1/server/gates` (`a` and `b`: `ready`, `met`, `of`,
each condition with its `kind`, `met` and `why`; with `a`, how the server's set: `replication`,
`newWorlds`, how many worlds are `replicated`; with `b`, `cap`) and `POST
/api/v1/server/gates/a` or `/b` `{id, done}` (400 `bad-request` for a condition there isn't, or
one the server reads for itself). `test/gate.test.js`, `test/admin.test.js` and
`e2e/admin.spec.js` hold it.

### The restore drill

A backup that's never been restored is a hope. So the server proves its own
(`server/restoredrills.js`, `scripts/restore-drill.js`; generated/multiplayer_scaling_plan.md
6C-7): every 7 days (the `restoreDrillDays` setting; 0, never), at night from the update hour,
in a process of its own, it takes **each world's newest backup**, never the world as it stands,
and:

1. restores it into a scratch folder in the system's temporary files (deleted after);
2. opens it as the server opens a world (a save that doesn't read, or one a newer server kept,
   fails here);
3. reads every hero it keeps, brings each to this version of the game, and brings each into the
   world as its player would, eight at a time;
4. steps the world 200 times with them in it.

Then it does the same for **the server's own records** (the plan's 6D-5): its players
(`players.json`, with each one's Nanny Mode hold and age-check pass), its reports
(`reports.json`) and its audit log (`audit.jsonl`). These are backed up once a day into
`backups/server/<when>-records/`, the newest seven kept (`server/storage/recordbackups.js`; the
retention job makes them as it runs). The drill takes the newest backup that holds them (one of
these, or one made before an update), restores it into the scratch folder, opens each as the
server opens it and reads every record; and loads each into a database made there and reads it
back, which must be the same.

It reads the data folder and writes nothing in it but `restore-drill.json`: how the last drill
went, and when the backups were last **proved** (a drill that passed with a backup to prove). A
world that's never been backed up is said, and isn't the drill's failure. It fails if anything
above does, by world and by hero, or by which of the server's records, or if the whole of it
takes more than 10 minutes. With players
in it waits for a night with none, till it's a day overdue. Three worlds take about 7 seconds on
a small machine.

- **Server tests › Restore drill** on the management page says when the backups were last
  proved, how the last drill went (worlds, heroes, how long, or what failed), when the next is
  due, and has **Run a restore drill now**.
- **The alert** *The backups haven't been proved to restore* fires when a drill fails, at once,
  and when none has passed in 8 days.
- **By hand**, on any data folder, a copy of one from another machine included: `npm run
  drill:restore -- --root <the data folder>` (`--json`, `--out FILE`). It exits 1 if anything's
  wrong.
- What it doesn't prove: the server's settings and keys, which no backup above holds, and
  anything off this disk. Those are the archive's (*Archives*) and the off-site set's
  (*Off-site backups*).

`GET /api/v1/server/restore-drill` and `POST` (run one now), the admin's alone.

## When something's wrong

| What | What to do |
| --- | --- |
| Players on the Wi-Fi can't reach it | macOS's firewall: allow "node" (System Settings › Network › Firewall). Use the address on the Overview, not `localhost` |
| A player's told the server plays an older or a newer version of the game | Their game and the server play different versions (players' games and the server must agree). The game from the server itself always matches: they open it from the server's address (its link in Multiplayer, Known Servers). If the server's the older, **Update** brings it up to date; if theirs is, reloading the page does, and a game that has the update downloaded already when the server turns it away loads itself again at once, into it. In the game's list of a server's worlds, a world open to anyone on a server of another version stays tappable: it opens the game from the server itself |
| It's not in the game's Nearby list | Bonjour is off, or macOS refused Local Network (the page says so). Add it by address |
| "The data folder … is at version N, written by Pellagos server X" | A newer server wrote it. Use that version or later, or restore the backup made before the upgrade |
| A world "can't be carried on" | None of its saves read, or it was saved by a version of the game older than this one can bring forward. Restore a backup, or **Start it afresh** (its Backups tab): its land made again from its seed, its war and heroes kept |
| An update was rolled back | Settings › Updates says why. Everything is as it was; the journal (Activity) has it too |
| The internet can't reach it | The internet panel's **Tested from outside**, and the router's state. Behind CGNAT, use Tailscale Funnel |

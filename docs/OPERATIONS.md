# Operating a Pellagos server

What whoever runs a world server looks at, and what to do when something is wrong. This is the
runbook the scaling plan asks for (`generated/multiplayer_scaling_plan.md`, 6A-8).

How each thing works is in [SERVER.md](SERVER.md); keeping players safe is in
[MODERATION.md](MODERATION.md). This page says what to do.

Everything here works with the server alone. Nothing below needs an account anywhere, and the two
outside services at the end are optional and have free tiers.

## Set up once

Do these before anyone you don't know plays on the server.

1. **Alerts.** On the management page's first tab, under **Alerts**, set a webhook and press
   **Send a test alert**. The server then tells you when something needs you. With
   [ntfy](https://ntfy.sh): install its app, subscribe to a topic with a name nobody would guess,
   and set the webhook to `https://ntfy.sh/<that topic>`.
2. **Heartbeat.** The server can't tell you that it has stopped. Something outside it must. Set
   the heartbeat address (same panel) to a dead-man's switch; the recipe is under
   *An outside uptime check*, below.
3. **Backups you can reach.** The server backs every world up hourly and daily into its own data
   folder. That doesn't survive the disk. Settings, **Off-site backups**: give it a bucket
   (Cloudflare R2 and Backblaze B2 both have a free allowance) and it puts a sealed copy of the
   whole server there every hour. Write down the recovery key it shows, somewhere that isn't
   this computer: no set can be opened without it. [SERVER.md](SERVER.md), *Off-site backups*,
   has the steps, and how a server is brought back from its bucket. Without a bucket, copy the
   data folder's `backups` somewhere else on a schedule of your own (Time Machine does it on a
   Mac).
4. **Updates.** Settings, **Updates**: leave them on. An update that fails is rolled back and the
   journal says why.

## Each day

Open the management page (`http://localhost:8481` on the server's computer, or over SSH with
`ssh -L 8481:localhost:8481 you@server`).

| Look at | It's fine when | If it isn't |
| --- | --- | --- |
| Overview, **Alerts** | Nothing is firing | Find the alert under *When an alert fires*, below |
| **Health**, the top panel | "Every world going is keeping up" | *A world is running slow*, below |
| **Health**, **Late steps** | Empty, or a few a day | A pass named again and again is where the time goes; say which in a bug report |
| **Health**, **Players' games** | Phones' typical frame time under 34 ms, few games under 20 frames a second | *The game runs badly for players*, below |
| **Health**, **Crash reports, all worlds** | None, or old ones | *A game sent a crash report*, below |
| **Moderation** | No reports waiting | [MODERATION.md](MODERATION.md) |
| **Activity** | No lines you don't expect | Read the line; most say what to do |

## Each week

- Look at **Health**'s charts with **Week** chosen: memory that climbs all week and never falls
  back is a leak. Restart the server at a quiet hour (Settings › Restart gives whoever's in notice and brings them
  back by themselves; `restartEvery` does it every so many days till the leak's fixed) and report it with the chart.
- Check how much of the disk is free (Finder, or `df -h`). Under a fifth free, delete old backups
  made by hand (each world's Backups tab) or move archives off the computer.
- Check that an alert still reaches you: **Send a test alert**.
- Restore one backup into a new world (New world, **Or bring a world in**, from an export) to know
  that restoring works before you need it.

## When an alert fires

Each alert is sent when it begins and again when it's over.

| Alert | What it means | What to do |
| --- | --- | --- |
| A world is running slow | Its slowest steps took over 50 ms for five minutes: players there see it stutter | Health shows which world and, under **Late steps**, which pass. Too many players in one place or a very large battle is the usual cause. If the computer's load is over its number of cores, something else on it is taking the processor: close it. If only one world is slow, lower **The most players in it at once** in its Settings |
| A world couldn't be saved | A save didn't reach the disk | Check the disk isn't full and the data folder can be written. The world keeps running and tries again at the next turn; the alert ends when a save works. If it doesn't end, set the world aside and back up its folder by hand before anything else |
| A backup failed | A backup made by hand failed | The world's journal says why (usually the disk). Free space and press **Back up now** again |
| A world's backups have stopped | A running world has had no backup for over 26 hours | Press **Back up now**. If that works, the hourly backups were failing: read the world's journal. If it fails, treat it as *A backup failed* |
| The disk is nearly full | Under a tenth of the data folder's disk is free | Delete backups made by hand and old archives. Saves fail on a full disk, so do this first |
| The certificate is running out | Under seven days left and it hasn't renewed | The internet panel says why renewal failed (usually the name no longer points at this server). Fix that; the server tries again by itself |
| A game sent a crash report | A player's game fell over in a world here in the last 24 hours | Health, **Crash reports, all worlds**: many from one build is a bad build, so update the server (players get the game from it). One alone is often a phone out of memory. The world's **Crash reports** tab has each log to copy into a bug report |
| Nanny Mode's country file is out of date | Nanny Mode is on and the country source is stale | [MODERATION.md](MODERATION.md), *When the country file is old* |
| Nanny Mode's country list is due a review | 90 days since its oldest entry was reviewed | [MODERATION.md](MODERATION.md), *Every 90 days: review the country list* |
| The database and the files disagree | With **storage** set to keep both, something read from the database didn't match the files in the last 24 hours | Players are unaffected: the files' answer is the one used. Health, **The server and its computer**, lists the latest (which world, heroes or saves, what differed; or `server` and which of its own records: players, reports, the audit log). If you restored a backup or copied files in by hand, that's the cause: restart the server, which copies every world's files into the database afresh. If you did neither, it's a fault in the database's side: report it with those lines, and leave storage as it is or set it back to files |
| The backups haven't been proved to restore | The weekly restore drill failed, or none has passed in 8 days | Open **Server tests › Restore drill**: it names the world and what was wrong (a save that doesn't read, a hero's file that doesn't). The world itself is untouched and still running from its own files; what's in doubt is its newest backup. Back the world up by hand now (its page, **Back up now**), then **Run a restore drill now**: if the fresh backup passes, the older one was bad and time will retire it. If it still fails, the fault is in the world's own files: report it with the drill's words, and don't delete older backups. If it says none has passed in 8 days, the server was off or busy at night: run one now |
| A world's gold or goods have leapt | A world's total gold, or its count of things, at least doubled within an hour | It may be honest (a big hoard found, many players arriving with full packs). If nothing explains it, turn that world's **Players may trade with each other** off (its Rules) so nothing spreads while you look, and read its journal for a restore or a stop around then. Graph `pellagos_world_gold` and `pellagos_world_items` to see when it began. [SERVER.md](SERVER.md), *A world's supply* |
| The off-site backups have stopped | A bucket is set and no set has reached it in over 6 hours | Settings, **Off-site backups** says why the last try failed. A 403 means the bucket's key was changed or revoked: set it again. Anything else is usually the network or the service: **Send a set now** once it's back. The backups on the server's own disk carry on meanwhile |

## When the heartbeat stops

The outside check tells you the server has gone quiet. In order:

1. Is the computer on and awake? A Mac that slept stops the server; the server asks macOS to stay
   awake, but a closed lid on battery wins.
2. Is its network up? Open any site from it.
3. Is the server running? On a Mac, the menu-bar app shows it; otherwise `curl
   http://localhost:8481/metrics` answers if it is.
4. If it isn't running, start it. Worlds were saved at their last turn, so at most a few seconds
   of play are lost. The journal's last lines (Activity) say why it stopped.
5. If it's running but nobody can reach it, the route from the internet is broken, not the
   server: the internet panel's **Tested from outside**.

## The game runs badly for players

**Players' games** on Health is what players' own games say of how the game runs for them. It's
off until you turn on **Take a beacon a minute from players' games** in Settings. A game then
tells the server once a minute its frame times, how much memory its page holds, the round trip to
the server, how many errors it caught, its build and whether it's a phone, tablet or computer.
The server counts these together and keeps nothing of who sent one. A player who turns off
**Send crash reports** in the game sends none.

| What you see | What it means | What to do |
| --- | --- | --- |
| Frame times high on phones only | The world asks more than phones can draw | Nothing on the server fixes this. Report it with the numbers; meanwhile players can lower Quality in the game |
| Frame times high on every device at once | Rare: usually a bad build | Check **Errors caught** by build. Update the server |
| Round trip high (over 250 ms) | The route between players and the server is long or congested | If it's one evening, wait. If it's always, the server is far from its players or behind a slow tunnel: see *Reaching it from the internet* in [SERVER.md](SERVER.md) |
| Many games in **Over 1 GB** | Pages are close to what a phone allows | Expect crash reports from phones. Report it with the build |
| Errors caught rising for one build | That build has a fault | Update the server; copy a crash report from that build into a bug report |

The same numbers are in `/metrics` as `pellagos_client_beacons_total`,
`pellagos_client_frame_seconds`, `pellagos_client_rtt_seconds`, `pellagos_client_memory_total`
and `pellagos_client_errors_total`.

## Recipes

Both are optional. The server needs neither.

### Grafana's free tier

Grafana Cloud's free tier takes Prometheus metrics and draws them. The server's metrics are only
answered on its own computer, so a small agent on that computer reads them and sends them on.

1. Make a free account at [grafana.com](https://grafana.com). Under **Connections**, **Hosted
   Prometheus metrics**, it shows a remote-write address, a username and how to make a token.
2. Install [Grafana Alloy](https://grafana.com/docs/alloy/latest/) on the server's computer.
3. Give Alloy this configuration, with the three values from step 1. Keep the token out of any
   file you share.

   ```alloy
   prometheus.scrape "pellagos" {
     targets         = [{ __address__ = "localhost:8481" }]
     scrape_interval = "60s"
     forward_to      = [prometheus.remote_write.grafana.receiver]
   }

   prometheus.remote_write "grafana" {
     endpoint {
       url = "<the remote-write address>"
       basic_auth {
         username = "<the username>"
         password = "<the token>"
       }
     }
   }
   ```

4. In Grafana, make a dashboard. Useful first panels:

   | Panel | Query |
   | --- | --- |
   | A world's slowest steps | `histogram_quantile(0.99, sum by (le, world) (rate(pellagos_world_step_seconds_bucket[5m])))` |
   | Players in each world | `pellagos_world_players` |
   | A world's gold and goods | `pellagos_world_gold`, `pellagos_world_items` |
   | The server's memory | `pellagos_rss_bytes` |
   | Phones' typical frame time | `histogram_quantile(0.5, sum by (le) (rate(pellagos_client_frame_seconds_bucket{q="p50", device="phone"}[1h])))` |
   | Refusals by reason | `sum by (reason) (rate(pellagos_refusals_total[5m]))` |

The free tier keeps a limited number of series. A world's series are labelled by its id, so a
server with many worlds sends many; if you near the limit, scrape less often or drop the
`pellagos_world_pass_*` series in Alloy.

### An outside uptime check

[healthchecks.io](https://healthchecks.io)'s free tier is a dead-man's switch: it expects to be
called on a schedule and tells you when the calls stop.

1. Make a free account and a check with a **period of 1 minute** and a **grace of 5 minutes**.
2. Copy the check's ping address (`https://hc-ping.com/<id>`).
3. On the management page's first tab, under **Alerts**, paste it as the **heartbeat**.
4. In healthchecks.io, choose how it tells you (email is on by default).

Unplug the server's network for six minutes once to see the message arrive. That one test covers
a power cut, the network going and the server hanging, none of which the server can report itself.

If the server is reachable from the internet, a second check from outside is worth having: any
free uptime monitor pointed at `https://<your server's address>/api/v1/status` tells you when the
route from the internet breaks while the server itself is fine.

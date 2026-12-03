# Moderating a Pellagos server

What the owner of a world server does to keep its players safe, and when. This is the runbook the
scaling plan asks for (`generated/multiplayer_scaling_plan.md`, 6B-13 and 6B-23). It covers Nanny
Mode, reports from players, and what you can do about a player today. The rest is added here
as it's built (6B-8 to 6B-10).

How each thing works is in [SERVER.md](SERVER.md) (*Nanny Mode*); this says what to do.

## Nanny Mode

A player in Nanny Mode sends and sees quick phrases only. A server puts a player in it by the
country they connect from; a player, or a parent, can also choose it. It ships **off**.

### Before turning it on

1. Read the country list in Settings (*Nanny Mode's countries*). It ships with the
   United Kingdom (16), Brazil (18) and Indonesia (16). These are readings of each country's
   rules from summaries, not legal advice.
2. Choose where it applies: **public worlds** or **every world**. A world entered with a key from
   someone the player knows is arguably not "strangers"; the rules' own words don't say so.
3. Decide about **unknown countries** (on, as shipped). On, a connection whose country can't be
   told is in Nanny Mode. That includes anyone on the server's own Wi-Fi, which has no country.
4. Know that **nothing lifts it yet** for a player a country's rules put in it: no age-check
   provider ships. The chat panel tells such a player so.
5. Turning it on downloads DB-IP's country file (about 31 MB, once a month), under its licence
   (CC BY 4.0): the credit is in the game and on the management page. Behind Cloudflare Tunnel,
   Cloudflare's own word for the country is used instead.

### Every 90 days: review the country list

The rules change. The management page lists what Nanny Mode lacks under its countries, and says
when the list is due a review: 90 days after the oldest entry's `reviewed` date.

1. For each entry, read its `source` again and look for news of that country's rules: has the
   age changed, has the rule come into force, been delayed or struck down?
2. Look for countries to add: a rule that limits children's chat with strangers in online games,
   with an age.
3. In the settings file (`server.json`, in the data folder), change `nannyCountries`: each entry
   has `code`, `threshold`, `reason`, `source` and `reviewed`. Set `reviewed` to today's date
   (as 2026-11-28) on every entry you checked, changed or not.
4. Start the server again, or save any setting from the management page, and check that the
   page no longer says the list is due.

The list that ships with the game is reviewed with each release; a server that has changed its
own list keeps its own.

### When the country file is old

If you've set an alert address (SERVER.md, *Alerts*), the server sends **Nanny Mode's country
file is out of date** when this happens, and **Nanny Mode's country list is due a review** when
the list above is due.

The page says so when the file is more than 62 days old. From then every connection's country is
unknown, so (as shipped) everyone is in Nanny Mode.

1. Settings shows why the last download failed, if it did.
2. Check the server can reach `download.db-ip.com`. It tries again each day while Nanny Mode is
   on.
3. If DB-IP's file is gone for good, put the server behind Cloudflare Tunnel (which says the
   country itself) or turn Nanny Mode for unknown countries off, knowing what that lets through.

### When someone may be under age

**May be under age** is one of the reasons a player can give when they report another (see
*Reports from players*, below), and it comes to you like any other report. If a report, or
anything else, gives you reason to think a player who is out of Nanny Mode should be in it:

- A player who **passed an age check** can be made to pass it again:
  `POST /api/v1/server/players/<their player id>/agecheck/again`, with the admin key. Their key
  can be carried to another device, and so to another person. They are back in Nanny Mode where
  they stand.
- Never ask a player their age, for a photo, or for a document yourself. An age someone says
  they are lifts nothing, and what they send you is yours to keep safe.

### What a player can do themselves

A player can switch Nanny Mode on for themselves in Game options, under Chat and players, and
lock it with a code. That lock is kept on their device: clearing the browser's data forgets it.
It is a parent's tool, and it doesn't replace the server's.

## The filter

In a **public** world the server reads three things before letting them through: what is
shouted, what is said to the area channel, and the names of heroes and players.

- **Blocked words.** A short list ships with the server, kept as hashes so the words themselves
  aren't in the code. It covers the slurs and threats nobody should have to read from a
  stranger. It reads through the usual dressing-up: capitals, accents, digits and symbols
  standing for letters, look-alike letters from other alphabets, dots or spaces between letters,
  and letters repeated. A shout or area line with a blocked word isn't said, and the player is
  told so. A hero or a player by such a name can't come in.
- **Your own words.** Put them in `blocked-words.txt` in the server's data folder, one a line;
  `#` begins a note. They're read when the server starts, and a world uses them from the next
  time it's started.
- **Names that read as yours.** A hero or player can't be called anything with "admin",
  "moderator", "sysop", "official" or the game's name in it.
- **Links.** Web addresses are taken out of shouts and area lines ("[link]"); the rest is said.

The filter is short on purpose. Words of three to six letters are only matched whole, so
"therapist" and "grape" pass; that lets some dressing-up through. It doesn't read party or squad
chat, direct messages, or the quick phrases. What it misses is what reports are for.

## Reports from players

In a **public** world, each player's row in the Players tab has a **Report** button. The player
picks a reason: Abuse or harassment, Spam or adverts, Cheating, **May be under age**, or
Something else. The other player isn't told who reported them. No other kind of world takes
reports or keeps what's said.

### What a report holds

- Who reported whom: each one's player id in that world, their own identity if they came in by
  one, and their hero's name.
- The reason, the world and the time.
- The last 20 lines said between the two (one said it and the other was sent it), from the
  server's chat log.
- Where each of them stood.

### What the server does by itself

- **Five reports an hour** from one player; a sixth is refused.
- **Three different players** reporting the same one **within ten minutes** mutes them: their
  shouts and what they say to the area channel are refused, in every world of the server. Their
  party and their direct messages still work. They stay muted until you lift it.
- Nobody is banned or sent out of a world by a report. That is yours to decide.

### Reading them, and doing something about them

The management page's **Moderation** tab lists the reports that wait. Each shows who reported
whom, why, and the lines said between the two. Under it:

1. Read the lines. A report is one player's word; the lines are what was said.
2. Write **why** you're doing what you do. It's kept in the audit log.
3. Choose one:
   - **Mute** for 1 hour, 1 day or 7 days: nothing they say is sent, in any world here, on any
     channel. They're told they've been muted. It ends by itself.
   - **Send out**: they leave every world here at once, and can come straight back.
   - **Ban from this world**, for 1 day, 7 days, 30 days or for good.
   - **Ban from the server**, for the same lengths: they can't come into any world here.
   - **Rename**, where the world keeps its players' heroes: choose which hero and type a new
     name (2 to 20 letters). They're sent out of the world and come back by the new name.
   - **Dismiss**: nothing's done, and any mute the reports put on them is lifted.
4. **Muted and banned** lists who is, with **Lift** beside each. A ban from one world is
   lifted in that world's Players table.

A ban from the server also closes the banned player's network (the addresses beside the one
they last came from) to **new** players for 24 hours, in public worlds, so they can't walk
straight back in under a new code. Players you already knew aren't affected. For a week after,
anyone new from that network starts muted for a day: they're in **Muted and banned** as muted
by "the server", and you can lift it if they're plainly someone else. Lifting the ban opens the
network again at once.

## Reports the server opens itself

The server counts how much each player does in each hour of a public world. If a count is far
beyond what a person could do (thousands of kills, a fortune in gold, an hour of commands at
machine speed), it opens a report of that player, **Reported by The server**, as cheating,
with a line saying what it counted. It does nothing else: read it as you would any report. A
high count can be honest (a long session, a lucky find), so look before you act.

## Moderators

You moderate alone until a world is busy enough to need help. When it is, a world's owner can
make a player of that world a **moderator**: on the management page, open the world, then
**Players**, and set their **Part** to Moderator. Nobody is one until you do this, and setting
the part back takes it away at once.

A moderator can, in that world only:

- send a player out;
- mute a player for an hour or a day;
- ban a player for an hour or a day;
- read the reports made in that world, and dismiss one.

A moderator cannot act on an owner or another moderator, cannot ban or mute for longer than a
day, cannot lift a ban, and cannot change the world's settings, keys or players' parts. They
never see who a player is on the server, only their name and id in the world. For anything
longer or wider (a week's ban, a ban from the server), they ask you.

Everything a moderator does is in the audit log under "a moderator" and their id in the world,
so you can read back what was done and by whom.

**Where a moderator works.** In the game, in that world: the menu, **World**, then **Moderate
this world…**. The screen lists the reports waiting in the world (who it's of, why, who made
it, and what was said between them), who's here now, who's muted and who's banned. Above the
lists they choose how long a mute or ban is for (an hour or a day) and can type why; the reason
goes in the audit log. Each report and each player has **Mute**, **Send out** and **Ban**; a
report also has **Dismiss**. Acting from a report marks it answered. A mute has **Lift**; a
ban is lifted by an owner. If the server refuses something, the screen says why.

A world's owner sees the same screen, and can also lift bans there. Someone made a moderator
while they're in the world sees the button the next time they come in.

## Closing public worlds at once

If something is going wrong faster than you can deal with it player by player (a raid, a flood
of abuse, something you need time to read), close the public worlds. Nothing is lost by it.

1. On the management page, **Overview**, find **Public worlds**.
2. Press **Turn public worlds off**, and confirm.
3. Everyone in a public world is sent out at once, with a message that the owner has closed
   public worlds for now. Their heroes are kept. Nobody can go into a public world, and none
   is listed, until you turn them on again. Worlds that aren't public play on.
4. Deal with what happened from **Moderation**: reports stay, with what was said.
5. **Turn public worlds on** when you're ready. Players come back in as before.

The same panel says whether the server is ready for public worlds at all, and lists what it
still needs.

**Hold (against the law)**, on a report, keeps it past its 12 months, with the lines it
carries, till you press **Stop holding**. Use it when what's reported may be a crime, so that
the record is there for whoever must see it. The reports you're holding are listed under the
waiting ones.

A mute and a ban from the server hold to a person, so they need the player to have come in by
their own identity. One who came in by a key alone can be sent out of a world or banned from it.

**What's been done** at the foot of the tab is the audit log: who did what, to whom, why, about
which report, and till when.

The same is in the API, with the admin key from the server's computer or its Wi-Fi:
`GET /api/v1/server/moderation`, and `POST /api/v1/server/moderation/<mute|unmute|kick|ban|unban|rename|dismiss>`
with `{ identity }` or `{ world, player }`, and `for`, `slot`, `name`, `reason` and `report` as
they apply.
(`GET /api/v1/server/reports` and `POST /api/v1/server/reports/<report id>/review` still work.)

### What is kept, and how long

- **The chat log** (`chat/` in the data folder): what's said in public worlds, with who said it
  and who it went to. Each day's file is deleted when it is 30 days old. It is left out of the
  server's archives.
- **Reports** (`reports.json`): kept 12 months. A mute stays until it's lifted.
- **The audit log** (`audit.jsonl`): a line for each thing done on the Moderation tab, kept 12
  months.
- Anything in a line that looks like a key, a token or a whole address is taken out before it's
  written.
- With the server's **storage** set to keep its database beside its files, the players' records,
  the reports and the audit log are kept there too, the same records for the same time: whatever
  is deleted from a file is deleted from the database with it ([SERVER.md](SERVER.md), *The
  server's own records*).

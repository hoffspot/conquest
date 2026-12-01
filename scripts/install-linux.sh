#!/bin/bash
# Pellagos Server's installer for Linux (docs/SERVER.md, "On Linux"): the world server put on a
# Linux computer as a service of its own, from the project's newest release (the Mac app workflow
# publishes one for each change to main) or an archive at hand. Run again, it updates the server;
# worlds are kept as they are.
#
#     curl -fsSL https://raw.githubusercontent.com/hoffspot/conquest/main/scripts/install-linux.sh | sudo bash
#     sudo scripts/install-linux.sh --version 2.1.0
#     sudo scripts/install-linux.sh --archive ~/pellagos-server-2.1.0.tar.gz
#     sudo scripts/install-linux.sh --uninstall
#
# What it puts where:
#
#   /opt/pellagos-server/node      Node, from nodejs.org: the version kept here, checked against
#                                  the SHA-256 kept here (as its release's SHASUMS256.txt has it)
#   /opt/pellagos-server/app       the server and the game: a release's archive
#                                  (pellagos-server-<version>.tar.gz), unpacked. Root's, read-only
#   /var/lib/pellagos-server       its worlds, settings, keys, backups and the versions it updates
#                                  itself to. The `pellagos` user's, and nobody else's to read
#   /etc/systemd/system/pellagos-server.service   its service: run as `pellagos`, a user with no
#                                  login and no home but its data, shut in as far as systemd shuts
#                                  a service in, stopped with time to save every world
#
# What it checks before anything's put in place: that this is Linux with systemd, on x86-64 or
# arm64, run as root; that Node's download is the one kept here (its SHA-256); that a release's
# archive is the one GitHub has (its SHA-256, as GitHub keeps it for each release's files), and,
# once the project has a release key (RELEASE_KEY below; scripts/release-key.js), that it's signed
# with it; and that what's inside is Pellagos Server. A running server is stopped first, saving
# every world. If the new one can't be put in place, the one there is left as it was.
#
# --uninstall takes all of it off this computer: the service, the server, its worlds and settings,
# and the `pellagos` user. First it asks (in the terminal, even piped from curl) whether every
# world's to be saved to an archive (server/storage/archive.js), which any Pellagos server
# restores (Settings › Archive); with nobody to ask, it saves one. If the archive can't be made,
# nothing's taken away. --keep-data takes the server away alone.
#
# The management page is answered on the computer itself alone (localhost:8481). From elsewhere,
# bring it to you over SSH: the installer says the line to type when it's done.
#
# For the tests and for a mirror: PELLAGOS_RELEASES (a URL, file:// too) asks elsewhere for the
# releases, PELLAGOS_NODE_DIST elsewhere for Node, PELLAGOS_PREFIX, PELLAGOS_DATA and
# PELLAGOS_UNITS put it elsewhere, PELLAGOS_PATIENCE waits that many seconds (not 60) for it to
# answer, and PELLAGOS_TTY is where a question's answer is read (not /dev/tty).

set -euo pipefail

# (As scripts/build-mac-app.js, server/update/releases.js and scripts/install-mac.sh have them:
# test/install-linux.test.js checks they agree)
REPOSITORY="hoffspot/conquest"
SERVICE="pellagos-server"
RUNS_AS="pellagos"
RELEASES="${PELLAGOS_RELEASES:-https://api.github.com/repos/$REPOSITORY/releases?per_page=30}"
# (Node: an LTS, the version the Mac app holds; each archive's SHA-256 from its SHASUMS256.txt)
NODE_VERSION="24.21.0"
NODE_SHA256_X64="6e1db87ef58b8819e5d5402eff1536491b18edd8eb7bee5ef7897876e88dc5ff"
NODE_SHA256_ARM64="724282c3b43aec998aa9527380465b45d229e021b58035f5f4f63095eabfe5d5"
NODE_DIST="${PELLAGOS_NODE_DIST:-https://nodejs.org/dist}"
# (The project's public release key, PEM on one line with \n for its line ends: empty till the
# project makes one. With one here, a release's archive must be signed with it)
RELEASE_KEY=""
PREFIX="${PELLAGOS_PREFIX:-/opt/pellagos-server}"
DATA="${PELLAGOS_DATA:-/var/lib/pellagos-server}"
UNITS="${PELLAGOS_UNITS:-/etc/systemd/system}"
UNIT="$UNITS/$SERVICE.service"
PORT=8480
ADMIN_PORT=8481
# (How long the server has to answer once it's started, in seconds)
PATIENCE="${PELLAGOS_PATIENCE:-60}"
# (How long it has to save every world when it's stopped, in seconds: the unit's TimeoutStopSec)
STOP_WITHIN=180
# (Where a question's answered: the terminal, even when the script's piped from curl)
TTY="${PELLAGOS_TTY:-/dev/tty}"
# (Downloads over HTTPS alone; and file:// or http://, if the releases or Node are asked of one)
PROTOCOLS="=https"
case "$RELEASES$NODE_DIST" in *file://*) PROTOCOLS="=https,file" ;; esac

say() { printf '%s\n' "$*"; }

fail() {
    printf 'install-linux: %s\n' "$*" >&2
    exit 1
}

# The SHA-256 of the file $1, in hex
sha256_of() { sha256sum "$1" | cut -d' ' -f1; }

# Whether the answer to the question $1 is yes: asked in the terminal (even piped from curl), or
# $2 ("y" or "n") with nobody to ask
ask() {
    local answer

    if (exec <"$TTY") 2>/dev/null; then
        printf '%s ' "$1"
        read -r answer <"$TTY" || answer=""
        answer="${answer:-$2}"
    else
        answer="$2"
    fi

    case "$answer" in
        [Yy]*) return 0 ;;
        *) return 1 ;;
    esac
}

usage() {
    cat <<'USAGE'
Pellagos Server's installer for Linux: the world server, as a systemd service of its own.

  install-linux.sh                  the newest release, installed and started
  install-linux.sh --version 2.1.0  that release
  install-linux.sh --archive FILE   an archive at hand (pellagos-server-<version>.tar.gz)
  install-linux.sh --uninstall      everything taken off this computer: the service, the server,
                                    its worlds and settings, and its user; asks first whether
                                    every world's to be saved to an archive

  --no-start     install it, but don't start it or have it start with the computer
  --keep-data    with --uninstall: the server alone taken away; its worlds and settings kept
  --save         with --uninstall: every world saved to an archive first, without asking
  --no-save      with --uninstall: no archive, without asking (every world's gone for good)
  --save-to DIR  where that archive goes (root's home folder)
  --releases URL where the installed server asks for its updates (a mirror of the project's)

Run it as root. Without a copy of the repository:
  curl -fsSL https://raw.githubusercontent.com/hoffspot/conquest/main/scripts/install-linux.sh | sudo bash
USAGE
}

# --- Node, checked ---

# Node for this computer downloaded, checked against the SHA-256 kept here, and unpacked in the
# work folder: its folder
fetch_node() {
    local arch sha name found

    case "$(uname -m)" in
        x86_64 | amd64) arch="x64"; sha="$NODE_SHA256_X64" ;;
        aarch64 | arm64) arch="arm64"; sha="$NODE_SHA256_ARM64" ;;
        *) fail "Pellagos Server runs on x86-64 and arm64; this computer is $(uname -m)." ;;
    esac

    name="node-v$NODE_VERSION-linux-$arch.tar.gz"
    say "Downloading Node $NODE_VERSION..." >&2
    curl -fL --proto "$PROTOCOLS" --retry 2 -sS "$NODE_DIST/v$NODE_VERSION/$name" -o "$work/$name" \
        || fail "couldn't download Node $NODE_VERSION ($NODE_DIST/v$NODE_VERSION/$name). Is this computer online?"
    found="$(sha256_of "$work/$name")"
    [ "$found" = "$sha" ] || fail "Node's download isn't the one kept here (its SHA-256 is $found, not $sha): not used."
    mkdir -p "$work/node"
    tar -xzf "$work/$name" -C "$work/node" --strip-components 1 || fail "Node's archive doesn't unpack."
    [ -x "$work/node/bin/node" ] || fail "there's no node in Node's archive."
    printf '%s\n' "$work/node"
}

# The newest server release in GitHub's list (as releases.js latestRelease picks it: tagged
# server-v<version>, not a draft nor a pre-release), with its archive: "<version>\t<url>\t<digest>\t<signature's url>",
# or nothing. Run by the Node just checked: argv is the list's file, then the version wanted ("" for the newest)
PICK='
const fs = require("fs");
const [file, wanted = ""] = process.argv.slice(1);
const releases = JSON.parse(fs.readFileSync(file, "utf8"));
const parts = (version) => version.split(".").map(Number);
const newer = (a, b) => { const [x, y] = [parts(a), parts(b)]; for (let k = 0; k < 3; k++) { if (x[k] !== y[k]) { return x[k] > y[k]; } } return false; };
let best = null;
for (const release of Array.isArray(releases) ? releases : []) {
    const tag = /^server-v(\d+\.\d+\.\d+)$/.exec((release && release.tag_name) || "");
    if (!tag || release.draft || release.prerelease || (wanted && tag[1] !== wanted)) { continue; }
    const named = (name) => (release.assets || []).find((asset) => asset && asset.name === name && asset.browser_download_url);
    const archive = named("pellagos-server-" + tag[1] + ".tar.gz");
    const signature = named("pellagos-server-" + tag[1] + ".tar.gz.sig");
    if (archive && (!best || newer(tag[1], best[0]))) { best = [tag[1], archive.browser_download_url, archive.digest || "", signature ? signature.browser_download_url : ""]; }
}
process.stdout.write(best ? best.join("\t") : "");
'

# Whether the file $1 is signed by the project's key with the signature in $2 (Ed25519, base64,
# over its bytes: server/update/releases.js verifySignature)
VERIFY='
const fs = require("fs");
const { createPublicKey, verify } = require("crypto");
const [archive, signature, pem] = process.argv.slice(1);
const key = createPublicKey(pem.replace(/\\n/g, "\n"));
process.exit(verify(null, fs.readFileSync(archive), key, Buffer.from(fs.readFileSync(signature, "utf8").trim(), "base64")) ? 0 : 1);
'

# --- Checking and installing a server ---

# Fails unless the folder $1 holds Pellagos Server. Says its version.
check_app() {
    local app="$1"

    [ -f "$app/package.json" ] && [ -f "$app/server/world.js" ] && [ -f "$app/server/serve.js" ] && [ -d "$app/client" ] \
        || fail "what's in it isn't Pellagos Server (no server/world.js, server/serve.js, client/ and package.json): not installed."
    "$node/bin/node" -e 'const pkg = require(process.argv[1]); if (pkg.name !== "pellagos-server" || !/^\d+\.\d+\.\d+/.test(pkg.version)) { process.exit(1); } process.stdout.write(pkg.version);' "$app/package.json" \
        || fail "what's in it isn't Pellagos Server (its package.json says otherwise): not installed."
}

# The unit, as it's written: run as its own user, shut in, and given time to save every world
unit_text() {
    local releases_arg=""

    if [ -n "$releases_for_server" ]; then
        releases_arg=" --releases $releases_for_server"
    fi

    cat <<UNIT
# Pellagos Server (https://github.com/$REPOSITORY; docs/SERVER.md, "On Linux").
# Written by scripts/install-linux.sh: run again, it writes this again.
[Unit]
Description=Pellagos Server: worlds kept for players
Documentation=https://github.com/$REPOSITORY/blob/main/docs/SERVER.md
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$RUNS_AS
Group=$RUNS_AS
WorkingDirectory=$DATA
Environment=NODE_ENV=production HOME=$DATA
ExecStart=$PREFIX/node/bin/node $PREFIX/app/server/world.js --port $PORT --admin $ADMIN_PORT --data $DATA$releases_arg
# (Stopped, it saves every world before it goes: given the time to)
KillSignal=SIGTERM
KillMode=mixed
TimeoutStopSec=$STOP_WITHIN
Restart=on-failure
RestartSec=5
# (It writes nowhere but its data, sees no one's home, and can gain nothing it wasn't given)
NoNewPrivileges=yes
ProtectSystem=strict
ReadWritePaths=$DATA
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectKernelLogs=yes
ProtectControlGroups=yes
ProtectClock=yes
ProtectHostname=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX AF_NETLINK
RestrictNamespaces=yes
RestrictRealtime=yes
RestrictSUIDSGID=yes
LockPersonality=yes
CapabilityBoundingSet=
AmbientCapabilities=
SystemCallArchitectures=native
SystemCallFilter=@system-service
SystemCallErrorNumber=EPERM
UMask=0077

[Install]
WantedBy=multi-user.target
UNIT
}

installed() { [ -f "$UNIT" ]; }

# The server stopped, every world saved first (the unit gives it the time)
stop_server() {
    if installed && systemctl is-active --quiet "$SERVICE" 2>/dev/null; then
        say "Stopping Pellagos Server (every world is saved first)..."
        systemctl stop "$SERVICE" || fail "couldn't stop the server that's running. Nothing's been changed."
    fi
}

# Waits for it to answer, PATIENCE seconds at most
answers() {
    local waited=0

    while ! curl -fsS --max-time 2 "http://127.0.0.1:$PORT/api/v1/health" >/dev/null 2>&1; do
        [ "$waited" -lt "$PATIENCE" ] || return 1
        sleep 1
        waited=$((waited + 1))
    done
}

# The server in the folder $1 (checked) put in place of the one there, with Node, its user, its
# data folder and its unit; then started
install_app() {
    local unpacked="$1" version

    version="$(check_app "$unpacked")"
    stop_server

    if ! id "$RUNS_AS" >/dev/null 2>&1; then
        useradd --system --user-group --home-dir "$DATA" --no-create-home --shell /usr/sbin/nologin "$RUNS_AS" \
            || fail "couldn't make the user $RUNS_AS."
    fi

    mkdir -p "$DATA" "$PREFIX" "$UNITS" || fail "can't make $DATA and $PREFIX."
    chown "$RUNS_AS:$RUNS_AS" "$DATA"
    chmod 750 "$DATA"

    # (The one there kept aside until the new one's in place: put back if it isn't)
    rm -rf "$PREFIX/.before"
    mkdir -p "$PREFIX/.before"
    for part in app node; do
        if [ -e "$PREFIX/$part" ]; then mv "$PREFIX/$part" "$PREFIX/.before/$part"; fi
    done

    if ! { cp -R "$unpacked" "$PREFIX/app" && cp -R "$node" "$PREFIX/node" && (check_app "$PREFIX/app" >/dev/null); }; then
        rm -rf "$PREFIX/app" "$PREFIX/node"
        for part in app node; do
            if [ -e "$PREFIX/.before/$part" ]; then mv "$PREFIX/.before/$part" "$PREFIX/$part"; fi
        done
        rm -rf "$PREFIX/.before"
        if installed && [ "$start_it" = 1 ]; then systemctl start "$SERVICE" >/dev/null 2>&1 || true; fi
        fail "couldn't put it in $PREFIX: the one there is as it was."
    fi

    rm -rf "$PREFIX/.before"
    chown -R root:root "$PREFIX"
    chmod -R go-w "$PREFIX"

    unit_text >"$UNIT.new"
    chmod 644 "$UNIT.new"
    mv "$UNIT.new" "$UNIT"
    systemctl daemon-reload

    say "Installed Pellagos Server $version in $PREFIX; its worlds are kept in $DATA."

    if [ "$start_it" = 0 ]; then
        say "Not started (--no-start). Start it, now and with the computer: systemctl enable --now $SERVICE"
        return
    fi

    systemctl enable --now "$SERVICE" || fail "it's installed, but systemd couldn't start it: journalctl -u $SERVICE says why."

    if ! answers; then
        fail "it's installed and started, but doesn't answer on port $PORT yet: journalctl -u $SERVICE says why."
    fi

    cat <<NEXT

It's running, and starts with the computer.
  - Its management page is on this computer alone. From your own computer, bring it to you:
        ssh -L $ADMIN_PORT:localhost:$ADMIN_PORT $(logname 2>/dev/null || echo you)@$(hostname -f 2>/dev/null || hostname)
    then open http://localhost:$ADMIN_PORT there. It makes worlds and keys, and needs no key itself.
  - Players reach it on port $PORT: open that port in this computer's firewall if it has one.
  - Its admin key was printed once, as it first started: journalctl -u $SERVICE | grep -A 3 'admin key'
  - It updates itself overnight when nobody's in; run this again to update it by hand.
The guide: https://github.com/$REPOSITORY/blob/main/docs/SERVER.md
NEXT
}

# The archive at $1 unpacked in the work folder: the folder with the server in it
unpack() {
    mkdir -p "$work/unpacked"
    tar -xzf "$1" -C "$work/unpacked" --strip-components 1 --no-same-owner || fail "$1 isn't an archive that unpacks."
    printf '%s\n' "$work/unpacked"
}

# --- From a release ---

from_release() {
    local pick version url digest signature found

    say "Asking GitHub for Pellagos Server's ${wanted:-newest} release..."
    curl -fsSL --proto "$PROTOCOLS" -H "Accept: application/vnd.github+json" "$RELEASES" -o "$work/releases.json" \
        || fail "couldn't ask GitHub for its releases (is this computer online?)."
    pick="$("$node/bin/node" -e "$PICK" "$work/releases.json" "$wanted" 2>/dev/null)" \
        || fail "GitHub's answer about its releases didn't make sense; try again in a while."

    if [ -z "$pick" ]; then
        if [ -n "$wanted" ]; then
            fail "there's no release of Pellagos Server $wanted with the server's archive. Leave out --version for the newest."
        fi

        fail "there's no release of Pellagos Server yet. From a copy of the repository: npm run world-server (docs/SERVER.md)."
    fi

    IFS=$'\t' read -r version url digest signature <<EOF
$pick
EOF
    case "$digest" in
        sha256:*) ;;
        *) fail "GitHub doesn't say what Pellagos Server $version's archive should be (its SHA-256), so it can't be checked: not installed." ;;
    esac

    say "Downloading Pellagos Server $version..."
    curl -fL --proto "$PROTOCOLS" --retry 2 -sS "$url" -o "$work/server.tar.gz" || fail "couldn't download $url."
    found="$(sha256_of "$work/server.tar.gz")"
    [ "$found" = "${digest#sha256:}" ] || fail "the download isn't the archive GitHub has (its SHA-256 is $found, not ${digest#sha256:}): not installed."

    # (And signed with the project's key, once it has one)
    if [ -n "$RELEASE_KEY" ]; then
        [ -n "$signature" ] || fail "Pellagos Server $version isn't signed with the project's key: not installed."
        curl -fL --proto "$PROTOCOLS" --retry 2 -sS "$signature" -o "$work/server.tar.gz.sig" || fail "couldn't download its signature."
        "$node/bin/node" -e "$VERIFY" "$work/server.tar.gz" "$work/server.tar.gz.sig" "$RELEASE_KEY" \
            || fail "the archive's signature isn't the project's: not installed."
    fi

    install_app "$(unpack "$work/server.tar.gz")"
}

# --- Taken away ---

# Every world saved to an archive in $save_to, by the server's own code (server/world.js
# --archive), as its user: the archive's path, or nothing if it couldn't be made (nor any of it left)
save_worlds() {
    local file made

    mkdir -p "$save_to" || return 1
    file="$save_to/Pellagos-Server-archive-$(date +%Y-%m-%d-%H%M%S).pellagos-archive"
    made="$DATA/.leaving.pellagos-archive"
    say "Saving every world to an archive..." >&2

    # (Written in its own data folder, which its user may write to; then moved to where it's kept)
    if runuser -u "$RUNS_AS" -- env "HOME=$DATA" "$PREFIX/node/bin/node" "$PREFIX/app/server/world.js" --data "$DATA" --archive "$made" >&2 && [ -s "$made" ] && mv "$made" "$file"; then
        chmod 600 "$file"
        printf '%s\n' "$file"
    else
        rm -f "$made" "$file"
        return 1
    fi
}

uninstall() {
    local archive="" wanted_archive=0

    if ! installed && [ ! -d "$PREFIX" ] && [ ! -d "$DATA" ]; then
        say "Pellagos Server isn't installed here."
        return
    fi

    stop_server

    # (Its worlds: kept as they are, or saved to an archive first if so asked, then taken away too)
    if [ "$keep_data" = 0 ] && [ -d "$DATA/worlds" ] && [ -n "$(ls -A "$DATA/worlds" 2>/dev/null)" ]; then
        case "$save_mode" in
            yes) wanted_archive=1 ;;
            no) wanted_archive=0 ;;
            *) if ask "Save every world to an archive in $save_to before it's all taken away? [Y/n]" y; then wanted_archive=1; else wanted_archive=0; fi ;;
        esac

        if [ "$wanted_archive" = 1 ]; then
            [ -x "$PREFIX/node/bin/node" ] && [ -f "$PREFIX/app/server/world.js" ] \
                || fail "there's no server left to make the archive with: install it again, then uninstall; or --no-save to take its worlds away as well, or --keep-data to keep them. Nothing's been taken away."
            archive="$(save_worlds)" || fail "the archive couldn't be made. Nothing's been taken away."
        fi
    fi

    if installed; then
        systemctl disable "$SERVICE" >/dev/null 2>&1 || true
        rm -f "$UNIT"
        systemctl daemon-reload
    fi

    rm -rf "${PREFIX:?}"
    say "Took Pellagos Server and its service off this computer."

    if [ "$keep_data" = 1 ]; then
        say "Its worlds and settings are kept, in $DATA, and its user $RUNS_AS with them. Uninstall again without --keep-data to take them away too."
        return
    fi

    rm -rf "${DATA:?}"

    if id "$RUNS_AS" >/dev/null 2>&1; then
        userdel "$RUNS_AS" >/dev/null 2>&1 || say "The user $RUNS_AS couldn't be taken away: userdel $RUNS_AS"
    fi

    say "Took everything it kept: its worlds, settings, keys and backups, and the user $RUNS_AS."

    if [ -n "$archive" ]; then
        say "Every world is in the archive $archive: restore it on any Pellagos server's management page (Settings › Archive)."
    fi
}

# --- What it's asked to do ---

# (All of it in a function, called on the last line: piped from curl, nothing runs until the whole
# script's arrived, and nothing it runs can read the rest of it as its input)
main() {
    mode="release"
    wanted=""
    archive_file=""
    start_it=1
    keep_data=0
    save_mode="ask"
    save_to="${HOME:-/root}"
    releases_for_server=""

    while [ $# -gt 0 ]; do
        case "$1" in
            --version) [ $# -ge 2 ] || fail "--version needs a version (2.1.0)"; wanted="$2"; shift 2 ;;
            --archive) [ $# -ge 2 ] || fail "--archive needs the archive's path"; mode="archive"; archive_file="$2"; shift 2 ;;
            --uninstall) mode="uninstall"; shift ;;
            --no-start) start_it=0; shift ;;
            --keep-data) keep_data=1; shift ;;
            --save) save_mode="yes"; shift ;;
            --no-save) save_mode="no"; shift ;;
            --save-to) [ $# -ge 2 ] || fail "--save-to needs a folder"; save_to="$2"; shift 2 ;;
            --releases) [ $# -ge 2 ] || fail "--releases needs a URL"; releases_for_server="$2"; shift 2 ;;
            -h | --help) usage; exit 0 ;;
            *) usage >&2; fail "unknown option: $1" ;;
        esac
    done

    case "$wanted" in
        "" | [0-9]*.[0-9]*.[0-9]*) ;;
        *) fail "--version takes a version such as 2.1.0, not $wanted" ;;
    esac

    # (Written into the unit as it is: a URL and nothing else)
    case "$releases_for_server" in
        "" | http://* | https://*) ;;
        *) fail "--releases takes an http or https URL, not $releases_for_server" ;;
    esac
    case "$releases_for_server" in
        *[[:space:]\"\'\\\$\`%]*) fail "--releases takes a plain URL: no spaces, quotes, backslashes, dollars or percents" ;;
    esac

    # --- This computer ---

    [ "$(uname -s)" = "Linux" ] || fail "this installs the server on Linux. On a Mac: scripts/install-mac.sh (docs/MAC_APP.md)."
    command -v systemctl >/dev/null 2>&1 && systemctl --version >/dev/null 2>&1 \
        || fail "this computer has no systemd, which runs the server as a service. Without it: from a copy of the repository, npm run world-server; or the Dockerfile (docs/SERVER.md, \"On Linux\")."
    [ "$(id -u)" = "0" ] || fail "run it as root (sudo): it makes a user and a service."

    for tool in curl tar sha256sum; do
        command -v "$tool" >/dev/null 2>&1 || fail "it needs $tool, which this computer hasn't: install it, then run this again."
    done

    work="$(mktemp -d "${TMPDIR:-/tmp}/pellagos-install.XXXXXX")"
    trap 'rm -rf "$work"' EXIT

    case "$mode" in
        release)
            node="$(fetch_node)"
            from_release
            ;;
        archive)
            [ -f "$archive_file" ] || fail "there's no archive at $archive_file."
            node="$(fetch_node)"
            install_app "$(unpack "$archive_file")"
            ;;
        uninstall) uninstall ;;
    esac
}

main "$@"

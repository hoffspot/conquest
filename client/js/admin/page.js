// The world server's management page (generated/world_server_plan.md §10), as the server serves it
// (server/admin.js): on its own computer at localhost:8481, needing no key (every call carries the
// cookie the page was given and the management header); from the Wi-Fi at /admin on the play port,
// where the admin key's traded for a session, kept in this tab alone. It calls the server's own
// /api/v1 (server/api.js), and shows:
//
// - Overview: where players reach it (each address with a QR code), the admin key (on the computer
//   itself), the internet, about, power, how many worlds it may run, stopping it.
// - Worlds: a card each, most recently played first, its state in words; Play, Start or Set aside,
//   Keys, Players, Backups, Crash reports, Measured runs, Settings, Export, Delete (its name typed).
// - New world: its basics, heroes and rules; then its owner's and players' keys, as links and QR codes.
// - Settings: the server's, each with what it's for; creator keys.
// - Activity: the server's journal and every world's. Health: how each world's keeping up, and
//   how it's been over the last day or week, charted (what the server keeps of it: history.js).

import { qrcode } from "../../vendor/qrcode-generator-2.0.4/qrcode.min.js";
import { deviceTest } from "../app/devicetests.js";
import { addressOf, inviteLink } from "../app/invites.js";

const API = "/api/v1";

/** The header every management call carries (server/admin.js ADMIN_HEADER). */
const MANAGE = Object.freeze({ "x-pellagos": "manage" });

/** Where the session the admin key was traded for is kept (this tab alone). */
const SESSION = "pellagos.admin.session";

// An update the page's following, kept over its loading again (followUpdate), and for how long it's
// followed (minutes) before it's said it isn't back
const FOLLOWED = "pellagos.admin.update";
const FOLLOW_MINUTES = 15;

/** How often what's shown is asked for again (ms), while it's on screen. */
const REFRESH = 5000;

/** A world's lives, as the cards name them (server/registry.js LIFE). */
const LIFE_WORDS = Object.freeze({ stored: "Set aside", waiting: "Waiting", loading: "Opening", running: "Running", empty: "Empty", stopping: "Saving" });

/** Why each backup was made, as it's shown. */
const WHY = Object.freeze({ hourly: "Hourly", daily: "Daily", "by-hand": "Made by hand", "before-restore": "Before a restore", "before-delete": "Before it was deleted", "before-fresh-start": "Before a fresh start" });

const ROLES = Object.freeze([
    ["player", "Player"],
    ["trusted", "Trusted"],
    ["moderator", "Moderator"],
    ["owner", "Owner"],
]);

const $ = (selector) => document.querySelector(selector);

const state = { session: null, server: null, worlds: [], tab: "overview", world: null, worldTab: "settings", timer: null };

const sessions = {
    get() {
        try {
            return sessionStorage.getItem(SESSION);
        } catch {
            return null;
        }
    },
    set(session) {
        try {
            if (session) {
                sessionStorage.setItem(SESSION, session);
            } else {
                sessionStorage.removeItem(SESSION);
            }
        } catch {
            // (Kept in memory alone, then)
        }
    },
};

const followed = {
    /** The update this page's following: { version, from, tab, until }, or null. */
    get() {
        try {
            return JSON.parse(sessionStorage.getItem(FOLLOWED) ?? "null");
        } catch {
            return null;
        }
    },
    set(update) {
        try {
            if (update) {
                sessionStorage.setItem(FOLLOWED, JSON.stringify(update));
            } else {
                sessionStorage.removeItem(FOLLOWED);
            }
        } catch {
            // (Followed till the page's loaded again, then)
        }
    },
};

// ---- Little helpers

/** An element: its tag, its attributes (or properties, for anything not a string, and handlers), and what's in it. */
function h(tag, props = {}, ...children) {
    const node = document.createElement(tag);

    for (const [key, value] of Object.entries(props ?? {})) {
        if (value === undefined || value === null || value === false) {
            continue;
        }

        if (key === "class") {
            node.className = value;
        } else if (key === "dataset") {
            Object.assign(node.dataset, value);
        } else if (key.startsWith("on") && typeof value === "function") {
            node.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (typeof value !== "string" && key in node) {
            node[key] = value;
        } else {
            node.setAttribute(key, value === true ? "" : String(value));
        }
    }

    node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));

    return node;
}

const button = (label, onClick, kind = "") => h("button", { type: "button", class: kind, onClick }, label);
const panel = (title, ...children) => h("section", { class: "panel" }, h("h2", {}, title), ...children);
const facts = (pairs) => h("dl", { class: "facts" }, pairs.filter(Boolean).map(([term, value]) => [h("dt", {}, term), h("dd", {}, value)]));

function bytes(n) {
    if (n === null || n === undefined) {
        return "—";
    }

    return n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1e3 ? `${Math.round(n / 1e3)} KB` : `${n} bytes`;
}

function duration(ms) {
    const minutes = Math.round((ms ?? 0) / 60000);

    if (minutes < 1) {
        return "under a minute";
    }

    if (minutes < 60) {
        return `${minutes} min`;
    }

    const hours = Math.floor(minutes / 60);

    return hours < 48 ? `${hours} h ${minutes % 60} min` : `${Math.floor(hours / 24)} days`;
}

const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "never");

/** A QR code of `text`, as a picture. */
function qr(text) {
    const code = qrcode(0, "M");

    code.addData(text);
    code.make();

    return h("div", { class: "qr" }, h("img", { src: code.createDataURL(4, 8), alt: `QR code: ${text}`, title: text }));
}

/** A thing to copy: as text, with a button that copies it. */
function copyable(text, { link = false } = {}) {
    const copy = button("Copy", async () => {
        try {
            await navigator.clipboard.writeText(text);
            copy.textContent = "Copied";
        } catch {
            copy.textContent = "Select it and copy";
        }
    });

    return h("div", { class: "row" }, link ? h("a", { href: text, target: "_blank", rel: "noopener", class: "code" }, text) : h("code", {}, text), copy);
}

/** What's said at the top: how something went. */
function say(text = "", { bad = false } = {}) {
    const status = $("#status");

    status.textContent = text;
    status.classList.toggle("bad", bad);
}

// ---- The API

// A refusal from a server started again since this page loaded (an update, a restore): it answers,
// but not to this page, whose cookie (on the server's computer: admin.js) or session (from the
// Wi-Fi) went with the server before. Loaded again, the page's the new server's
const startedAgain = (error) => error.status === 401 || error.error === "csrf";

/** A call to the server's API: its answer (JSON), or the response itself for a download. Throws, saying why, if it's refused. A `raw` body (a file) is sent as it is. */
async function call(method, route, body, { key = null, raw = false } = {}) {
    const headers = { ...MANAGE, ...(body === undefined ? {} : { "Content-Type": raw ? "application/octet-stream" : "application/json" }) };

    if (key) {
        headers.Authorization = `Key ${key}`;
    } else if (state.session) {
        headers.Authorization = `Bearer ${state.session}`;
    }

    let response;

    try {
        response = await fetch(`${API}${route}`, { method, headers, credentials: "same-origin", ...(body === undefined ? {} : { body: raw ? body : JSON.stringify(body) }) });
    } catch {
        throw Object.assign(new Error("The server isn't answering: is it still running?"), { status: 0 });
    }

    const json = response.headers.get("content-type")?.includes("application/json");

    if (!response.ok) {
        const answer = json ? await response.json().catch(() => ({})) : {};

        throw Object.assign(new Error(answer.message ?? `Refused (${response.status}).`), { status: response.status, error: answer.error });
    }

    return json ? response.json() : response;
}

/** Something done, saying how it went (in `status`: an element, or the page's own). Returns its answer, or null if it failed. */
async function doing(work, { status = null, done = "" } = {}) {
    const where = status ?? $("#status");

    where.textContent = "";
    where.classList?.remove("bad");

    try {
        const answer = await work();

        where.textContent = done;

        return answer ?? true;
    } catch (error) {
        where.textContent = error.message;
        where.classList?.add("bad");

        return null;
    }
}

/** A download (an export, a backup): fetched, then saved as its file. */
async function download(route) {
    const response = await call("GET", route);
    const blob = await response.blob();
    const name = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? "world.pellagos.json.gz";
    const link = h("a", { href: URL.createObjectURL(blob), download: name });

    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

// ---- Where players reach it

/** Whether this page is the computer's own (localhost:8481), not the Wi-Fi's /admin. */
const onMac = () => Boolean(state.server?.overview.mac);

/** The game's page on this server, as this page's reader would open it: on the computer itself, localhost; else this page's own address. */
function playPage() {
    return onMac() ? `${state.server.overview.addresses[0]}/` : `${location.origin}/`;
}

/** The game's page as it's given to others: the server's address on the Wi-Fi (an IPv4 one first: every phone finds those). */
function sharePage() {
    const home = state.server.overview.addresses.filter((address) => !/\/\/(localhost|127\.0\.0\.1)[:/]/.test(address));
    const plain = home.find((address) => /\/\/\d+\.\d+\.\d+\.\d+[:/]/.test(address));

    return `${plain ?? home[0] ?? playPage().replace(/\/$/, "")}/`.replace(/\/\/$/, "/");
}

/** An invite to a world (app/invites.js), on `page`: with a key, a short code or a ticket. */
function linkTo(world, extra, page = sharePage()) {
    return inviteLink(page, { address: addressOf(new URL(page).host), id: state.server.overview.id, world, ...extra });
}

// ---- Dialogs

/** Something shown once (a key, a ticket, a code), with its link and QR code. */
function showOnce({ title, note = "", value = null, code = null, link = null, more = [] }) {
    $("#showntitle").textContent = title;
    $("#shownnote").textContent = note;
    $("#shownbody").replaceChildren(
        ...[
            code ? h("p", { class: "shown-code" }, code) : null,
            value ? h("p", { class: "shown-value" }, value) : null,
            link ? h("div", { class: "address" }, qr(link), copyable(link, { link: true })) : null,
            ...more,
        ].filter(Boolean),
    );
    if (!$("#shown").open) {
        $("#shown").showModal();
    }
}

/** Something that can't be undone, asked again (`typed`: a name to type first). Resolves whether to go on. */
function confirmIt({ title, note = "", go, typed = null }) {
    const dialog = $("#confirm");

    $("#confirmtitle").textContent = title;
    $("#confirmnote").textContent = note;
    $("#confirmgo").textContent = go;
    $("#confirmtyped").hidden = !typed;
    $("#confirmname").value = "";
    $("#confirmstatus").textContent = "";
    dialog.showModal();

    return new Promise((resolve) => {
        const finish = (yes) => {
            $("#confirmform").onsubmit = null;
            $("#confirmback").onclick = null;
            dialog.close();
            resolve(yes);
        };

        $("#confirmform").onsubmit = (event) => {
            event.preventDefault();

            if (typed && $("#confirmname").value.trim() !== typed) {
                $("#confirmstatus").textContent = `Type "${typed}" to go on.`;

                return;
            }

            finish(true);
        };
        $("#confirmback").onclick = () => finish(false);
    });
}

// ---- Overview

/** Whether it's shown to others on the Wi-Fi (Bonjour), and the servers it's found near it there. */
function nearbyPanel({ bonjour, nearby }) {
    const rows = nearby.map((near) =>
        h(
            "tr",
            { dataset: { nearby: near.id } },
            h("td", {}, near.name),
            h("td", {}, near.version ?? "—"),
            h("td", {}, Number.isFinite(near.worlds) ? String(near.worlds) : "—"),
            h("td", {}, [...new Set([near.ip, near.address].filter(Boolean))].map((where) => h("div", {}, h("a", { href: `http://${where}/`, target: "_blank", rel: "noopener" }, where)))),
        ),
    );

    return panel(
        "On the Wi-Fi",
        h("p", { class: bonjour.refused ? "warning" : "" }, bonjour.words),
        bonjour.on && !bonjour.refused
            ? rows.length
                ? h("div", { class: "table" }, h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Nearby server"), h("th", {}, "Version"), h("th", {}, "Worlds listed"), h("th", {}, "Where"))), h("tbody", {}, rows)))
                : h("p", { class: "muted" }, "No other Pellagos servers found near it yet.")
            : null,
        h("p", { class: "muted small" }, "Players who reach this server see the others it finds, in the game's Multiplayer, Known Servers, and add them with a tap."),
    );
}

/**
 * Whether it answers the internet (§9.1: over TLS alone, with the `internet` setting on and a
 * certificate), its secure addresses, its certificate, and a certificate of the owner's own put in
 * (its key and chain, PEM) or taken out.
 */
// Free certificates from Let's Encrypt (server/certify.js): how getting them goes, asked for again
// or let go; or, if they aren't got yet, the form that sets it up (the routes, and the CA's terms,
// asked of the server once it's opened)
function acmePart(acme) {
    const status = h("p", { class: "warning", role: "status" });

    if (acme) {
        return h(
            "div",
            { class: "acme" },
            h("h3", {}, "Free certificates"),
            h("p", { class: acme.last && !acme.last.ok ? "warning" : acme.issued ? "good" : "" }, acme.words),
            facts([
                ["How", acme.label],
                ["For", acme.names.join(", ")],
                acme.hostLabel ? ["DNS host", acme.hostLabel] : null,
                ["Last got", when(acme.issued)],
                acme.renewAt ? ["Renewed next", `about ${when(acme.renewAt)}`] : null,
                acme.last && !acme.last.ok ? ["Last try", `${when(acme.last.at)}: ${acme.last.message}`] : null,
            ]),
            h(
                "div",
                { class: "actions" },
                button(acme.working ? "Getting one…" : "Get one now", async () => {
                    if (await doing(() => call("POST", "/server/certificate/acme/renew", {}), { status, done: "Asked: it takes a minute or so." })) {
                        await renderOverview();
                    }
                }),
                button(
                    "Stop getting them",
                    async () => {
                        if (await confirmIt({ title: "Stop getting free certificates", note: "The server forgets how it got them, and the token it was given. The certificate it has stays till it runs out (or it's taken out).", go: "Stop" })) {
                            if (await doing(() => call("DELETE", "/server/certificate/acme"), { status })) {
                                await renderOverview();
                            }
                        }
                    },
                    "danger",
                ),
            ),
            status,
        );
    }

    const form = h("form", { class: "acme" }, h("p", { class: "muted small" }, "Asking Let's Encrypt for its terms…"));
    const part = h(
        "details",
        { class: "acme" },
        h("summary", {}, "A free certificate from Let's Encrypt"),
        h("p", { class: "muted small" }, "The server gets one itself, and renews it before it runs out. Choose how it proves the name (or address) is yours."),
        form,
        status,
    );

    part.addEventListener("toggle", async () => {
        if (!part.open || form.dataset.ready) {
            return;
        }

        const choices = await doing(() => call("GET", "/server/certificate/acme"), { status });

        if (choices) {
            form.dataset.ready = "yes";
            form.replaceChildren(...acmeForm(choices, status));
        }
    });
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const { route, name, host, token, address, email, agree } = form.elements;
        const body = { route: route.value, name: name.value, host: route.value === "duckdns" ? "duckdns" : host.value, token: token.value, address: address.value, email: email.value || null, agree: agree.checked };

        if (await doing(() => call("POST", "/server/certificate/acme", body), { status, done: "Set up: it's getting the certificate." })) {
            await renderOverview();
        }
    });

    return part;
}

// The free certificate's form: the route, then what that route needs (each shown for its route alone)
function acmeForm({ routes, hosts, terms, tokens }, status) {
    const route = select("route", Object.entries(routes).map(([id, { label }]) => [id, label]), "duckdns");
    const host = select("host", Object.entries(hosts).filter(([, one]) => one.route === "dns").map(([id, { label }]) => [id, label]), "cloudflare");
    const tokenLabel = h("span", {});
    const notes = {
        duckdns: "Sign in at duckdns.org, add a name, and paste the token shown at the top of the page there. The server keeps the name pointed at this home.",
        dns: "Your domain's DNS must be with Cloudflare or deSEC: the token lets the server write the record that proves the domain's yours.",
        ip: "The router must send the internet's port 443 to this server's port. Certificates for an address last under a week, so it renews one every couple of days.",
    };
    const note = h("p", { class: "muted small" });
    const kept = tokens ? h("p", { class: "muted small" }, `A token's kept in ${tokens}, and never shown again.`) : null;
    const fields = {
        name: field("The name", h("input", { name: "name", type: "text", autocomplete: "off", spellcheck: "false", placeholder: "yourname.duckdns.org" })),
        host: field("Its DNS host", host),
        token: field(tokenLabel, h("input", { name: "token", type: "password", autocomplete: "off", spellcheck: "false" })),
        address: field("This home's address, as the internet sees it", h("input", { name: "address", type: "text", autocomplete: "off", spellcheck: "false", placeholder: "203.0.113.7" })),
    };
    const shown = () => {
        const which = route.value;
        const kind = which === "duckdns" ? "duckdns" : host.value;

        fields.name.hidden = which === "ip";
        fields.name.querySelector("input").placeholder = which === "duckdns" ? "yourname.duckdns.org" : "play.example.com";
        fields.host.hidden = which !== "dns";
        fields.token.hidden = which === "ip";
        fields.address.hidden = which !== "ip";

        if (kept) {
            kept.hidden = which === "ip";
        }

        tokenLabel.textContent = hosts[kind]?.token ?? "Its token";
        note.textContent = notes[which];
    };

    route.addEventListener("change", shown);
    host.addEventListener("change", shown);
    shown();
    status.textContent = "";

    return [
        field("How", route),
        note,
        fields.name,
        fields.host,
        fields.token,
        fields.address,
        field("An email for Let's Encrypt to write to, if it must (not needed)", h("input", { name: "email", type: "email", autocomplete: "email" })),
        h("label", { class: "check" }, h("input", { type: "checkbox", name: "agree" }), "I agree to Let's Encrypt's ", terms ? h("a", { href: terms, target: "_blank", rel: "noopener" }, "terms of service") : "terms of service"),
        kept,
        h("button", { type: "submit" }, "Get a certificate"),
    ];
}

// The home's router (server/router.js), while the internet's answered: what it forwards, how the
// internet sees this home, whether the server reached itself; or why it won't, and how to forward
// the port by hand. Asked again on demand
function routerPart(router, on) {
    if (!router || !on) {
        return null;
    }

    const status = h("p", { class: "warning", role: "status" });
    const failing = router.error || router.sharing || !router.asking;
    const ports = router.mappings.map(({ external, internal }) => (external === internal ? String(external) : `${external} (to ${internal})`)).join(", ");

    return h(
        "div",
        { class: "acme" },
        h("h3", {}, "The router"),
        h("p", { class: failing ? "warning" : router.hairpin ? "good" : "" }, router.words),
        router.mappings.length
            ? facts([
                  ["Asked by", router.methodLabel],
                  ["Its public address", router.external ?? "unknown"],
                  router.seen && router.seen !== router.external ? ["The internet sees", router.seen] : null,
                  ["Ports forwarded", ports],
                  router.pinhole ? ["IPv6", `${router.pinhole.address}, port ${router.pinhole.port}`] : null,
                  router.checkedAt ? ["Looked", when(router.checkedAt)] : null,
              ])
            : null,
        router.asking
            ? h(
                  "div",
                  { class: "actions" },
                  button(router.working ? "Asking…" : "Ask the router again", async () => {
                      if (await doing(() => call("POST", "/server/router", {}), { status, done: "Asked." })) {
                          await renderOverview();
                      }
                  }),
              )
            : null,
        status,
    );
}

// Tailscale Funnel (server/funnel.js): the way in for a home whose provider shares its address. Not
// asked for: what it is, and a button to use it (named the way in when the router says the
// provider shares the address). Asked for: how it stands, where Tailscale says to put it right, asked again
// or no longer used
function funnelPart(funnel, { sharing = null } = {}) {
    if (!funnel) {
        return null;
    }

    const status = h("p", { class: "warning", role: "status" });
    const use = (on) => doing(() => call("PATCH", "/server", { settings: { funnel: on } }), { status });

    if (!funnel.asking) {
        return h(
            "details",
            { class: "funnel" },
            h("summary", {}, sharing ? "Tailscale Funnel: the way in when the provider shares the address" : "Tailscale Funnel"),
            h("p", { class: "muted small" }, funnel.words),
            h("p", { class: "muted small" }, "Install Tailscale on this computer (tailscale.com/download), sign in, and allow Funnel for it. Players then reach the server at this computer's name on your tailnet, with Tailscale's own certificate: no router, no certificate of the server's own."),
            h(
                "div",
                { class: "actions" },
                button("Use Tailscale Funnel", async () => {
                    if (await use(true)) {
                        await renderOverview();
                    }
                }),
            ),
            status,
        );
    }

    return h(
        "div",
        { class: "acme" },
        h("h3", {}, "Tailscale Funnel"),
        h("p", { class: funnel.url ? "good" : funnel.error ? "warning" : "" }, funnel.words),
        funnel.allow && !funnel.url ? h("p", {}, h("a", { href: funnel.allow, target: "_blank", rel: "noopener" }, "Put it right in Tailscale")) : null,
        facts([funnel.url ? ["Players type", funnel.url.replace(/^https:\/\//, "")] : null, ["The tunnel, on this computer alone", `127.0.0.1:${funnel.port ?? "—"}`], funnel.checkedAt ? ["Looked", when(funnel.checkedAt)] : null]),
        h(
            "div",
            { class: "actions" },
            button(funnel.working ? "Asking…" : "Ask Tailscale again", async () => {
                if (await doing(() => call("POST", "/server/funnel", {}), { status, done: "Asked." })) {
                    await renderOverview();
                }
            }),
            button(
                "Stop using Funnel",
                async () => {
                    if (await confirmIt({ title: "Stop using Tailscale Funnel", note: "Tailscale stops bringing the internet to the server, and whoever came in that way is sent out.", go: "Stop" })) {
                        if (await use(false)) {
                            await renderOverview();
                        }
                    }
                },
                "danger",
            ),
        ),
        status,
    );
}

// What games found reaching the server from elsewhere ("Test this server"), the latest first; and,
// while the internet reaches it, a code a phone on its cellular data scans to test it (the game
// opened at its internet address, testing it at once: #test)
function testsPart(tests, addresses = []) {
    if (!tests) {
        return null;
    }

    const scan = addresses[0] ? `${addresses[0]}/#test` : null;

    const latest = tests.reports[0];
    const proved = latest && latest.from === "internet" && latest.results.some((one) => one.ok);

    return h(
        "div",
        { class: "acme" },
        h("h3", {}, "Tested from outside"),
        h("p", { class: proved ? "good" : latest ? "warning" : "muted" }, tests.words),
        scan
            ? h(
                  "div",
                  { class: "addresses" },
                  h("div", { class: "address" }, qr(scan), copyable(scan, { link: true })),
                  h("p", { class: "muted small" }, "On a phone with the Wi-Fi turned off (its cellular data, so it's really the internet), scan this: the game opens at the server's internet address and tests it, and what it finds comes back here."),
              )
            : null,
        tests.reports.length > 1
            ? h(
                  "details",
                  {},
                  h("summary", {}, "Earlier tests"),
                  facts(tests.reports.slice(1).map((report) => [when(report.at), `from ${report.from === "home" ? "the Wi-Fi" : report.address === "tunnel" ? "the internet, through Tailscale Funnel" : report.address}: ${report.results.map((one) => `${one.address} ${one.ok ? "reached" : "not reached"}`).join(", ")}`])),
              )
            : null,
    );
}

function internetPanel({ internet }) {
    const { certificate } = internet;
    const status = h("p", { class: "warning", role: "status" });
    const opening = (on) => doing(() => call("PATCH", "/server", { settings: { internet: on } }), { status });
    const sharing = internet.router?.sharing ?? null;
    const own = h(
        "form",
        { class: "certificate" },
        field("Its key (PEM: server.key, privkey.pem)", h("input", { type: "file", name: "key", accept: ".key,.pem,.txt", required: true })),
        field("Its certificate and chain (PEM: fullchain.pem)", h("input", { type: "file", name: "cert", accept: ".crt,.pem,.cer,.txt", required: true })),
        h("button", { type: "submit" }, certificate ? "Use this one instead" : "Use it"),
    );

    own.addEventListener("submit", async (event) => {
        event.preventDefault();

        const [key, cert] = await Promise.all([own.elements.key.files[0]?.text(), own.elements.cert.files[0]?.text()]);

        if (await doing(() => call("PUT", "/server/certificate", { key, cert }), { status, done: "Put in." })) {
            await renderOverview();
        }
    });

    return panel(
        "The internet",
        h("p", { class: internet.open ? "good" : "" }, internet.words),
        h(
            "div",
            { class: "actions" },
            internet.on
                ? button(
                      "Close to the internet",
                      async () => {
                          if (await confirmIt({ title: "Close to the internet", note: "From this moment the internet isn't answered: the router's forwarding and Tailscale Funnel are let go, and everyone in from the internet is sent out. The Wi-Fi carries on.", go: "Close it" })) {
                              if (await opening(false)) {
                                  await renderOverview();
                              }
                          }
                      },
                      "danger",
                  )
                : button("Open to the internet", async () => {
                      if (await opening(true)) {
                          await renderOverview();
                      }
                  }),
        ),
        status,
        internet.addresses.length ? h("div", { class: "addresses" }, internet.addresses.map((address) => h("div", { class: "address" }, qr(`${address}/`), copyable(`${address}/`, { link: true })))) : null,
        certificate
            ? facts([
                  ["Its certificate's names", certificate.names.join(", ")],
                  ["From", certificate.issuer],
                  ["Runs till", when(certificate.notAfter)],
                  ["Fingerprint (SHA-256)", h("code", { class: "small" }, certificate.fingerprint)],
              ])
            : null,
        h("p", { class: "muted small" }, "On the Wi-Fi, plain http is still taken, and what's sent there isn't encrypted. From the internet, nothing but TLS: never the admin key, nor this page."),
        h("h3", { class: "way-in" }, "A way in"),
        acmePart(internet.acme),
        h(
            "details",
            {},
            h("summary", {}, "A certificate of your own"),
            h("p", { class: "muted small" }, "One for this server's name (or address) from any certificate authority browsers trust. It's checked first: the key must be the certificate's, and it mustn't have run out."),
            own,
            certificate
                ? button(
                      "Take the certificate out",
                      async () => {
                          if (await confirmIt({ title: "Take the certificate out", note: "The server stops answering the internet at once, and anyone in from there is sent out.", go: "Take it out" })) {
                              if (await doing(() => call("DELETE", "/server/certificate"), { status })) {
                                  await renderOverview();
                              }
                          }
                      },
                      "danger",
                  )
                : null,
        ),
        funnelPart(internet.funnel, { sharing }),
        routerPart(internet.router, internet.on),
        internet.on ? testsPart(internet.tests, internet.addresses) : null,
    );
}

async function renderOverview() {
    state.server = await call("GET", "/server");

    const { overview } = state.server;
    const mac = onMac();

    showWho(overview);

    // (From the Wi-Fi, the server's own computer's name for itself is no use)
    const addresses = overview.addresses.filter((address) => mac || !/\/\/(localhost|127\.0\.0\.1)[:/]/.test(address));

    const sections = [
        panel(
            "Where players reach it",
            h("p", { class: "muted" }, "On the same Wi-Fi, players open the game from one of these (a phone can scan its code): the title shows the server's worlds open to anyone, and any they've been in. To invite someone into a world, give them its link: Worlds, the world's Invite players."),
            h(
                "div",
                { class: "addresses" },
                addresses.map((address) => h("div", { class: "address" }, qr(`${address}/`), copyable(`${address}/`, { link: true }))),
            ),
        ),
        nearbyPanel(overview),
        panel(
            "This page",
            h("p", {}, mac ? "You're on the server's own computer: the page needs no key here." : "You're on the server's Wi-Fi, with the admin key."),
            facts([
                ["On the computer", overview.admin ?? "—"],
                ["From the Wi-Fi", `${sharePage()}admin`],
            ]),
            h("p", { class: "muted small" }, "Never from the internet, whatever key is offered."),
        ),
        mac
            ? panel(
                  "The admin key",
                  overview.adminKey
                      ? [h("p", { class: "shown-value" }, overview.adminKey), h("p", { class: "muted small" }, "Shown here, on this computer alone, since it was made while the server's been running. Keep it safe: it manages the server from the Wi-Fi, and makes worlds from the game.")]
                      : h("p", { class: "muted" }, "The admin key was shown in Terminal when it was made. Lost it? Make a new one here: the old one stops working."),
                  button("Make a new admin key", async () => {
                      if (await confirmIt({ title: "A new admin key", note: "The old key stops working at once, wherever it's used.", go: "Make a new one" })) {
                          const made = await doing(() => call("POST", "/server/admin-key", {}));

                          if (made?.key) {
                              showOnce({ title: "The new admin key", note: "Keep it safe: it manages the server from the Wi-Fi, and makes worlds from the game.", value: made.key });
                              renderOverview();
                          }
                      }
                  }),
              )
            : null,
        internetPanel(overview),
        panel(
            "About",
            facts([
                ["Server", h("span", {}, overview.name, h("span", { class: "muted small" }, overview.name === overview.ownName ? " · the computer's own name: Settings gives it another" : ` · its own name (Settings), the computer's ${overview.ownName}`))],
                ["Version", overview.version],
                ["Its id", h("code", {}, overview.id)],
                ["Up for", duration(overview.uptime)],
                ["Started", when(overview.started)],
            ]),
            h("p", { class: "muted small" }, "Its id is what the game checks it by: invite links carry it, so a player's game knows it's reached this server and no other."),
        ),
        panel(
            "Power",
            facts([
                ["Keep the computer awake", overview.power.keepAwake ? ({ players: "While players are in", public: "All the time, while a public world here is open", always: "All the time the server runs" }[overview.power.when] ?? "On") : "Off"],
                [
                    "Now",
                    overview.power.holding
                        ? h("span", { class: "good" }, { players: "Kept awake: players are in", public: "Kept awake: a public world here is open", always: "Kept awake: all the time" }[overview.power.for] ?? "Kept awake")
                        : overview.power.keepAwake
                          ? "Not held awake: nobody's in"
                          : "Not held awake",
                ],
            ]),
            // (A public world on a computer that sleeps when nobody's in: no stranger reaches it then)
            overview.power.publicOpen && !(overview.power.keepAwake && overview.power.when !== "players")
                ? h("p", { class: "warning", id: "sleepswarning" }, 'A public world here is open, and this computer may sleep when nobody\'s in: asleep, it answers no one. In Settings, set "When the computer\'s kept awake" to all the time while a public world is open.')
                : null,
            h("p", { class: "muted small" }, "Sleep stops the server. A laptop on battery, or with its lid closed, may sleep anyway: docs/SERVER.md, The Mac as a server, has the settings a Mac kept as one wants."),
        ),
        panel(
            "Worlds",
            facts([
                ["Kept", String(overview.worlds.kept)],
                ["Running now", `${overview.worlds.going} of ${overview.worlds.atOnce} at once`],
                ["Waiting their turn", String(overview.worlds.waiting)],
            ]),
            h("p", { class: "small" }, overview.recommended.words),
        ),
        // (Reports of players from its public worlds: how many wait, and who they've muted.
        // Read and answered through the server's API for now: docs/MODERATION.md, Reports)
        overview.reports?.waiting || overview.reports?.muted
            ? panel(
                  "Reports from players",
                  h("p", { class: "muted" }, "Players in a public world can report one another. Three different players reporting the same one within ten minutes mutes them till you've looked."),
                  facts([
                      ["Waiting to be looked at", String(overview.reports.waiting)],
                      ["Players muted by reports", String(overview.reports.muted)],
                  ]),
                  h("p", { class: "small", "data-reports": "" }, "Read them, and do something about them, on the Moderation tab."),
              )
            : null,
        publicPanel(overview.public),
        alertsPanel(overview.alerts),
        overview.blocked.length
            ? panel(
                  "Addresses blocked a while",
                  h("p", { class: "muted" }, "Too many refused requests from these: they're turned away till the time shown."),
                  facts(overview.blocked.map(({ address, until, times }) => [address, `till ${when(until)}${times > 1 ? ` (blocked ${times} times today)` : ""}`])),
              )
            : null,
        mac
            ? panel(
                  "Stopping it",
                  h("p", { class: "muted" }, "Stopping saves every world first (Ctrl+C in Terminal does too). Closing the Terminal window without it may leave worlds unsaved."),
                  button(
                      "Stop the server",
                      async () => {
                          if (await confirmIt({ title: "Stop the server", note: "Everyone playing is sent out, and every world saved. Start it again from Terminal.", go: "Stop it" })) {
                              await doing(() => call("POST", "/server/stop", {}), { done: "Stopping: every world's being saved. Once the Terminal says so, you can close this page." });
                              clearInterval(state.timer);
                          }
                      },
                      "danger",
                  ),
              )
            : null,
    ];

    $("#overview").replaceChildren(...sections.filter(Boolean));
}

// ---- Worlds

async function renderWorlds() {
    const { worlds } = await call("GET", "/server/worlds");

    state.worlds = worlds;

    if (!worlds.length) {
        $("#worlds").replaceChildren(panel("No worlds yet", h("p", { class: "muted" }, "Make one: it's made from its seed when someone first comes in."), button("Make a world", () => show("new"), "primary")));

        return;
    }

    $("#worlds").replaceChildren(h("div", { class: "grid" }, worlds.map(worldCard)));
}

// What a world does with its players' characters (server/storage/worlds.js CHARACTER_RULES), in words
const RULE_WORDS = Object.freeze({
    own: "Made here: the world's own (one taken home leaves it)",
    copies: "Copied in once each: the copy stays here",
    visiting: "Visiting: players bring their own, kept on their devices",
});

// The same, as its owner chooses it
const RULE_CHOICES = Object.freeze([
    ["own", "Made here: characters belong to the world (one taken home leaves it)"],
    ["copies", "Copied in: each character copied in once, the copy staying here"],
    ["visiting", "Visiting: players bring their own, kept on their device as they play"],
]);

function heroesWords(world) {
    return RULE_WORDS[world.characters] ?? RULE_WORDS.own;
}

// How a world's played (core/netplay.js NETCODES; server/world-server.js playedAs), in a word
const NETCODE_NAMES = Object.freeze({ lockstep: "Lockstep", replicated: "Replicated" });

function worldCard(world) {
    const going = world.life !== "stored" && world.life !== "waiting";

    return h(
        "article",
        { class: "card", dataset: { world: world.id } },
        h("header", {}, h("h3", {}, world.name), h("span", { class: "life", dataset: { life: world.offline && !going ? "offline" : world.life } }, world.offline && !going ? "Offline" : (LIFE_WORDS[world.life] ?? world.life))),
        world.description ? h("p", { class: "small" }, world.description) : null,
        h("p", { class: "muted small words" }, world.words),
        world.players.length ? h("p", { class: "small" }, "In now: ", world.players.map((one) => `${one.name ?? one.player}${one.away ? " (away)" : ""}`).join(", ")) : null,
        facts([
            ["Home people", world.people],
            ["Characters", heroesWords(world)],
            ["Who can join", world.offline ? "Nobody: it's offline" : world.settings.open ? "Anyone who opens the server: no key needed" : "Those with its invite link or a key"],
            ["Listed", world.settings.listed || world.settings.open ? "Yes: anyone can see it" : "No: those with a key alone"],
            ["Most players", String(world.settings.mostPlayers)],
            ["How it's played", `${NETCODE_NAMES[world.playedAs] ?? world.playedAs}${world.settings.experimental ? " (experimental)" : ""}`],
            ["Seed", String(world.seed)],
            ["Made", `${when(world.created)}${world.creator ? `, by ${world.creator}` : ""}`],
            ["Played", duration(world.played)],
            ["Its time", `Day ${world.day}, ${world.hour}`],
            ["On disk", bytes(world.size)],
        ]),
        h(
            "div",
            { class: "actions" },
            button("Play", () => play(world), "primary"),
            button("Invite players", () => invitePlayers(world), "primary"),
            world.offline ? null : going ? button("Set aside", () => lifeOf(world, "aside")) : button("Start", () => lifeOf(world, "start")),
            world.offline || !going ? null : button("Stop with notice", () => lifeOf(world, "stop")),
            world.offline ? button("Bring online", () => lifeOf(world, "online"), "primary") : button("Take offline", () => takeOffline(world)),
            going ? button("Save now", () => lifeOf(world, "save")) : null,
            button("Keys", () => openWorld(world.id, "keys")),
            button("Players", () => openWorld(world.id, "players")),
            button("Backups", () => openWorld(world.id, "backups")),
            button("Crash reports", () => openWorld(world.id, "crashes")),
            button("Measured runs", () => openWorld(world.id, "measures")),
            button("Settings", () => openWorld(world.id, "settings")),
            button("Export", () => doing(() => download(`/worlds/${world.id}/export`), { done: `${world.name} exported: it's in your downloads.` })),
            button("Delete", () => deleteWorld(world), "danger"),
        ),
    );
}

// The world's invite link (server/manage.js invite): one for anyone, to the game on this server at
// its internet address if it has one (else its Wi-Fi's), with the code to scan and what it does; and
// replaced, should it have gone too far
async function invitePlayers(world, { replace = false } = {}) {
    const made = await doing(() => call("POST", `/worlds/${world.id}/invite`, replace ? { replace: true } : {}));

    if (!made) {
        return;
    }

    const again = button("Replace the link", async () => {
        if (await confirmIt({ title: "Replace the invite link", note: `The old link stops letting anyone new into ${world.name}. Everyone who came in by it keeps their place, and can come back as before. Send the new link to anyone still to come.`, go: "Replace it" })) {
            await invitePlayers(world, { replace: true });
        }
    });

    showOnce({
        title: `Invite players to ${world.name}`,
        note: `${replace ? "A new link: the old one lets nobody else in. " : ""}Anyone with this link can join ${world.name} as a player, as many as you send it to. Send it by message or email, or let them scan the code.`,
        link: made.link,
        more: [
            h("p", { class: made.everywhere ? "good" : "warning" }, made.everywhere ? "It works from anywhere: it opens the game at this server's internet address." : "It works only on this Wi-Fi: the server isn't open to the internet. To invite people elsewhere, open it to the internet (Overview, The internet), then make the link again: it'll carry the internet address."),
            h(
                "div",
                { class: "world-help" },
                h("h3", {}, "What they do"),
                h("ol", {}, h("li", {}, "Open the link (or scan the code with a phone's camera). The game opens, from this server."), h("li", {}, "Make a character, if it's their first time: the game takes them through it."), h("li", {}, `They're in ${world.name}. Next time, they open the server's address (or the link again) and carry on.`)),
            ),
            made.open ? h("p", { class: "muted small" }, `${world.name} is open to anyone too: whoever opens the server can join it without the link (its Settings).`) : null,
            h("div", { class: "actions" }, again),
        ].filter(Boolean),
    });
}

// Into a world, as its owner: the game opened on it with an owner's key
async function play(world) {
    await doing(async () => {
        const { keys } = await call("GET", `/worlds/${world.id}/keys`);
        const owner = keys.find((key) => key.role === "owner" && !key.revoked && !(key.expires && Date.parse(key.expires) <= Date.now()));

        if (!owner) {
            throw new Error(`${world.name} has no owner's key that works: issue one under its Keys first.`);
        }

        const { key } = await call("POST", `/worlds/${world.id}/keys/${owner.id}/show`, {});

        window.open(linkTo(world.id, { key }, playPage()), "_blank", "noopener");
    });
}

// A world taken offline for upkeep, asked first: everyone in it sent out, nobody let in, its
// owners neither, till it's brought back online (server/manage.js takeOffline)
async function takeOffline(world) {
    if (await confirmIt({ title: `Take ${world.name} offline`, note: `Everyone in it is sent out, and it's saved and set aside. Nobody may come in, its owners neither, till it's brought back online. While it's offline, what it does with its players' characters can be changed (its Settings).`, go: "Take it offline" })) {
        await lifeOf(world, "offline");
    }
}

async function lifeOf(world, what) {
    const WORDS = {
        start: [`Opening ${world.name}…`, `${world.name} is open.`],
        aside: [`Saving ${world.name}, then setting it aside…`, `${world.name} is set aside: saved, and using nothing.`],
        save: [`Saving ${world.name}…`, `${world.name} is saved.`],
        stop: [`Giving ${world.name}'s players notice…`, `Everyone in ${world.name} has been told: it'll be saved and set aside in a minute.`],
        offline: [`Taking ${world.name} offline…`, `${world.name} is offline: nobody may come in till it's brought back online. What it does with its players' characters can be changed in its Settings now.`],
        online: [`Bringing ${world.name} back online…`, `${world.name} is back online: its players can come in again.`],
    };
    const [saying, said] = WORDS[what];

    say(saying);

    const done = await doing(() => call("POST", `/worlds/${world.id}/${what}`, {}), { done: said });

    if (done) {
        await renderWorlds();
    }
}

async function deleteWorld(world) {
    const yes = await confirmIt({
        title: `Delete ${world.name}`,
        note: "Everyone in it is sent out, and it's gone from the server. A last backup of it is kept in the server's data folder (backups), with its others, but it can't be played again from here.",
        go: "Delete it",
        typed: world.name,
    });

    if (yes && (await doing(() => call("DELETE", `/worlds/${world.id}`, { confirm: world.name }), { done: `${world.name} was deleted.` }))) {
        await renderWorlds();
    }
}

// ---- A world's own dialog: settings, keys, players, backups, crash reports

async function openWorld(id, tab = "settings") {
    state.world = id;
    state.worldTab = tab;
    $("#worldstatus").textContent = "";

    if (!$("#world").open) {
        $("#world").showModal();
    }

    await renderWorld();
}

async function renderWorld() {
    const world = await doing(() => call("GET", `/worlds/${state.world}`), { status: $("#worldstatus") });

    if (!world) {
        return;
    }

    $("#worldname").textContent = world.name;
    $("#worldwords").textContent = world.words;

    for (const tab of document.querySelectorAll("[data-world-tab]")) {
        tab.setAttribute("aria-current", tab.dataset.worldTab === state.worldTab ? "page" : "false");
    }

    const body = await doing(() => WORLD_TABS[state.worldTab](world), { status: $("#worldstatus") });

    if (body) {
        $("#worldbody").replaceChildren(body);
    }
}

function field(label, ...controls) {
    return h("label", { class: "field" }, label, ...controls);
}

function check(name, label, checked) {
    return h("label", { class: "check" }, h("input", { type: "checkbox", name, checked: Boolean(checked) }), label);
}

function select(name, options, value, disabled = false) {
    return h(
        "select",
        { name, disabled },
        options.map(([option, label]) => h("option", { value: option, selected: option === value }, label)),
    );
}

// A setting that's one of a few (a schema's "choice"): its choices, each by its words
function choice(key, setting, value, disabled = false) {
    return field(
        setting.about,
        select(
            key,
            setting.of.map((option) => [option, setting.words?.[option] ?? option]),
            value,
            disabled,
        ),
    );
}

// What a settings form holds for a setting, as its schema's kind has it
// A setting that's a list (the server's `nannyCountries`): shown, each entry a line, not changed here
function listed(key, setting, value) {
    const lines = (Array.isArray(value) ? value : []).map((entry) => h("li", {}, Object.values(entry).join(" · ")));

    return h("div", { class: "field", "data-setting": key }, h("p", {}, setting.about), lines.length ? h("ul", { class: "muted small" }, lines) : h("p", { class: "muted small" }, "None listed."), key === "nannyCountries" ? countryFile(state.server.overview.countries) : null, key === "nannyCountries" ? nannyLacks(state.server.overview.nanny, state.server.settings.nanny !== "off") : null);
}

/**
 * The country file Nanny Mode reads (server/net/geoip.js), in words: its month, how many ranges
 * it holds and when it was fetched; or that there's none, or it's too old, and every connection's
 * country is unknown; and why the last fetch failed, if it did.
 */
function countryFileWords({ month = null, fetchedAt = null, rows = null, stale = true, error = null } = {}) {
    const fetched = fetchedAt === null ? "" : new Date(fetchedAt).toISOString().slice(0, 10);
    const file = month === null ? "No country file yet: every connection's country is unknown. It's downloaded once Nanny Mode is on." : `Country file: ${month}, ${Number(rows).toLocaleString("en")} ranges, downloaded ${fetched}.${stale ? " It's too old to go by: every connection's country is unknown till a newer one's downloaded." : ""}`;

    return `${file}${error ? ` The last download failed (${error}).` : ""}`;
}

// The country file as the Settings show it, under Nanny Mode's countries, with the credit its licence asks for
function countryFile(countries) {
    if (!countries) {
        return null;
    }

    return h("p", { class: "muted small", "data-countries": "" }, countryFileWords(countries), " ", h("a", { href: countries.credit.href, target: "_blank", rel: "noopener" }, countries.credit.text), ".");
}

// Alerts to the owner (server/alerts.js; the scaling plan's 6A-6): what's firing, and the two
// addresses they go to, which are set here and never shown again
function alertsPanel(alerts) {
    if (!alerts) {
        return null;
    }

    const status = h("p", { class: "warning", role: "status" });
    const webhook = h("input", { name: "webhook", type: "password", autocomplete: "off", spellcheck: "false", placeholder: alerts.webhook ? "Set: type a new one to change it" : "https://ntfy.sh/your-topic" });
    const heartbeat = h("input", { name: "heartbeat", type: "password", autocomplete: "off", spellcheck: "false", placeholder: alerts.heartbeat ? "Set: type a new one to change it" : "https://hc-ping.com/your-check" });
    const save = async (body, done) => {
        if (await doing(() => call("POST", "/server/alerts", body), { status, done })) {
            await renderOverview();
        }
    };
    const form = h(
        "form",
        { class: "alerts", "data-alerts": "" },
        field("Send alerts to (a webhook: ntfy, or anything that takes a POST)", webhook),
        field("Heartbeat (an address fetched each minute, so a check elsewhere can tell you when the server's gone quiet)", heartbeat),
        h(
            "div",
            { class: "actions" },
            button("Save", () => save({ ...(webhook.value.trim() ? { webhook: webhook.value } : {}), ...(heartbeat.value.trim() ? { heartbeat: heartbeat.value } : {}) }, "Saved.")),
            alerts.webhook
                ? button("Send a test alert", async () => {
                      const sent = await doing(() => call("POST", "/server/alerts/test", {}), { status });

                      if (sent) {
                          status.textContent = sent.ok ? "Sent: it should reach you in a moment." : "It couldn't be sent: check the address.";
                      }
                  })
                : null,
            alerts.webhook ? button("Stop alerts", () => save({ webhook: "" }, "Alerts are off.")) : null,
            alerts.heartbeat ? button("Stop the heartbeat", () => save({ heartbeat: "" }, "The heartbeat is off.")) : null,
        ),
        status,
    );

    form.addEventListener("submit", (event) => event.preventDefault());

    return panel(
        "Alerts",
        h("p", { class: "muted" }, "The server can tell you when something needs you: a world running slow, a save or backup that failed, the disk nearly full, the certificate running out, a crash report, Nanny Mode's country file or list out of date. Each is sent once when it begins and once when it's over."),
        alerts.firing.length
            ? h("ul", { class: "warning", "data-alerts-firing": "" }, alerts.firing.map((alert) => h("li", {}, `${alert.title}, since ${when(alert.since)}. ${alert.text}`)))
            : h("p", { class: "good", "data-alerts-firing": "" }, "Nothing's wrong that it knows of."),
        facts([
            ["Alerts", alerts.webhook ? (alerts.last ? `On. Last sent ${when(alerts.last.at)}${alerts.last.ok ? "" : ": it couldn't be reached"}${alerts.waiting ? ` (${alerts.waiting} waiting)` : ""}` : "On. None sent yet") : "Off: no address set"],
            ["Heartbeat", alerts.heartbeat ? (alerts.beat ? `On. Last sent ${when(alerts.beat.at)}${alerts.beat.ok ? "" : ": it couldn't be reached"}` : "On") : "Off: no address set"],
        ]),
        // (Open, the page leaves this tab alone, so an address half typed isn't taken away)
        h("details", { "data-alerts-set": "" }, h("summary", {}, "Where they're sent"), form),
    );
}

// Public worlds (the scaling plan's 6B-13): whether the server's ready for them and what it
// still lacks (server/access/cap.js publicReady), how many there are and who's in them, and the
// switch that closes them all at once: everyone in one is sent out, and nobody's let in till
// it's turned on again
function publicPanel(shown) {
    const status = h("p", { class: "warning", role: "status" });
    const turn = async (on) => {
        if (on || (await confirmIt({ title: "Turn public worlds off", note: `Everyone in a public world is sent out now${shown.players ? ` (${shown.players} ${shown.players === 1 ? "player" : "players"})` : ""}, and nobody can go into one till you turn them on again. The worlds and their heroes are kept.`, go: "Turn them off" }))) {
            if (await doing(() => call("PATCH", "/server", { settings: { publicWorlds: on } }), { status })) {
                await renderOverview();
            }
        }
    };

    return panel(
        "Public worlds",
        h("p", { class: "muted" }, "A public world is open to strangers. The server must be ready for them before any world can be made public."),
        facts([
            ["Public worlds", shown.on ? "On" : "Off"],
            ["Ready for them", shown.ready ? "Yes" : "Not yet"],
            ["Public worlds here", String(shown.worlds)],
            ["Players in them now", String(shown.players)],
        ]),
        shown.missing?.length ? h("div", { "data-public-lacks": "" }, h("p", { class: "small" }, "Still needed:"), h("ul", { class: "warning small" }, shown.missing.map((line) => h("li", {}, line)))) : null,
        status,
        h("div", { class: "actions", "data-public-switch": "" }, shown.on ? button("Turn public worlds off", () => turn(false), "danger") : button("Turn public worlds on", () => turn(true))),
    );
}

// What Nanny Mode lacks to be fit for public worlds (server/access/nanny.js nannyReady), under its
// countries: each thing a line, the list's review prompted when it's due; nothing while it's off
// and nothing's amiss but that (a server with no public worlds needn't be told)
function nannyLacks(nanny, on) {
    const lacks = (nanny?.missing ?? []).filter((line) => on || !line.startsWith("Nanny Mode is off"));

    if (!on || !lacks.length) {
        return null;
    }

    return h("ul", { class: "warning small", "data-nanny-lacks": "" }, lacks.map((line) => h("li", {}, line)));
}

function valueOf(form, key, setting) {
    const control = form.elements[key];

    return setting.kind === "text" ? control.value.replace(/\s+/g, " ").trim() : setting.kind === "boolean" ? control.checked : setting.kind === "choice" ? control.value : Number(control.value);
}

function worldSettings(world) {
    const schema = state.server.worldSchema;
    const going = world.life !== "stored" && world.life !== "waiting";
    const status = h("p", { class: "warning", role: "status" });
    const form = h(
        "form",
        {},
        field("Name", h("input", { name: "name", value: world.name, maxlength: "60", required: true })),
        field("Description", h("textarea", { name: "description", maxlength: "500", rows: "2" }, world.description)),
        h(
            "fieldset",
            {},
            h("legend", {}, "Characters"),
            going ? h("p", { class: "muted small" }, "What it does with its players' characters changes only while nobody's in it: take it offline first (on its card), or set it aside.") : null,
            field("What it does with its players' characters", select("characters", RULE_CHOICES, world.characters, going)),
            h("p", { class: "muted small" }, "Characters a world keeps stay on the server if it's switched to visiting, and are there again if it's switched back. Copies already in a world stay copies."),
        ),
        h(
            "fieldset",
            {},
            h("legend", {}, "Rules"),
            Object.entries(schema).map(([key, setting]) =>
                setting.kind === "boolean" ? check(key, setting.about, world.settings[key]) : setting.kind === "choice" ? choice(key, setting, world.settings[key], going) : field(`${setting.about} (${setting.min} to ${setting.max})`, h("input", { type: "number", name: key, min: String(setting.min), max: String(setting.max), value: String(world.settings[key]) })),
            ),
            h("p", { class: "muted small" }, "A player who does nothing is marked away, then sent out, after the minutes above; a change to those is taken when the world's next opened. With anyone else in the world a rest passes no time, and no one can pause it."),
        ),
        status,
        h("button", { type: "submit", class: "primary" }, "Save"),
    );

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const changes = {};
        const settings = {};
        const name = form.elements.name.value.trim();
        const description = form.elements.description.value;

        if (name !== world.name) {
            changes.name = name;
        }

        if (description !== world.description) {
            changes.description = description;
        }

        if (!form.elements.characters.disabled && form.elements.characters.value !== world.characters) {
            changes.characters = form.elements.characters.value;
        }

        for (const [key, setting] of Object.entries(schema)) {
            const value = valueOf(form, key, setting);

            if (value !== world.settings[key]) {
                settings[key] = value;
            }
        }

        if (Object.keys(settings).length) {
            changes.settings = settings;
        }

        if (!Object.keys(changes).length) {
            status.textContent = "Nothing's changed.";

            return;
        }

        if (await doing(() => call("PATCH", `/worlds/${world.id}`, changes), { status, done: "Saved." })) {
            await renderWorld();
            renderWorlds().catch(() => {});
            $("#worldstatus").textContent = "Saved.";
        }
    });

    return form;
}

const works = (key) => !key.revoked && !(key.expires && Date.parse(key.expires) <= Date.now());

async function worldKeys(world) {
    const { keys, codes } = await call("GET", `/worlds/${world.id}/keys`);
    const working = keys.filter(works);
    const labelOf = (id) => keys.find((key) => key.id === id)?.label ?? id;
    const status = h("p", { class: "warning", role: "status" });

    const showKey = async (key) => {
        const shown = await doing(() => call("POST", `/worlds/${world.id}/keys/${key.id}/show`, {}), { status });

        if (shown?.key) {
            showOnce({
                title: key.label,
                note: `Anyone with this key comes in as ${key.role === "owner" ? "an owner" : `a ${key.role}`}. Give them the link (or let them scan it): it opens the game on this server and this world, and their game checks it's reached this server and no other.`,
                value: shown.key,
                link: linkTo(world.id, { key: shown.key }),
            });
        }
    };

    const issue = h(
        "form",
        { class: "row" },
        field("Label", h("input", { name: "label", maxlength: "40", placeholder: "Tuesday group" })),
        field("Part", select("role", ROLES, "player")),
        field("Stops working", h("input", { name: "expires", type: "date" })),
        field("Lets in at most", h("input", { name: "uses", type: "number", min: "1", placeholder: "Any number" })),
        h("button", { type: "submit" }, "Issue a key"),
    );

    issue.addEventListener("submit", async (event) => {
        event.preventDefault();

        const { label, role, expires, uses } = issue.elements;
        const made = await doing(
            () =>
                call("POST", `/worlds/${world.id}/keys`, {
                    label: label.value.trim() || null,
                    role: role.value,
                    ...(expires.value ? { expires: new Date(`${expires.value}T23:59:59`).toISOString() } : {}),
                    ...(uses.value ? { uses: Number(uses.value) } : {}),
                }),
            { status },
        );

        if (made?.key) {
            showOnce({ title: made.record.label, note: `A ${made.record.role}'s key: shown now, and again from this list while it works.`, value: made.key, link: linkTo(world.id, { key: made.key }) });
            await renderWorld();
        }
    });

    const coder = h(
        "form",
        { class: "row" },
        field("Gives the key", select("key", working.map((key) => [key.id, `${key.label} (${key.role})`]), working.find((key) => key.role === "player")?.id)),
        field("Lasts (minutes)", h("input", { name: "minutes", type: "number", min: "15", max: "60", value: "30" })),
        field("Uses", h("input", { name: "uses", type: "number", min: "1", max: "20", value: "1" })),
        h("button", { type: "submit", disabled: !working.length }, "Make a short code"),
    );

    coder.addEventListener("submit", async (event) => {
        event.preventDefault();

        const made = await doing(() => call("POST", `/worlds/${world.id}/codes`, { key: coder.elements.key.value, minutes: Number(coder.elements.minutes.value), uses: Number(coder.elements.uses.value) }), { status });

        if (made?.code) {
            showOnce({
                title: "A short code",
                note: `It gives "${labelOf(made.record.key)}", till ${when(made.record.expires)}, ${made.record.uses === 1 ? "once" : `${made.record.uses} times`}. A player types it in Multiplayer, Join a World Hosted on a Server (Enter a short code), or follows the link.`,
                code: made.code,
                link: linkTo(world.id, { code: made.code }),
            });
            await renderWorld();
        }
    });

    return h(
        "div",
        {},
        h("h3", {}, "Keys"),
        h("p", { class: "muted small" }, `Up to 10 work at once. A key revoked or replaced sends out everyone who came in by it; their tickets still say who they are, so with a new key they come back to their heroes.`),
        h(
            "div",
            { class: "table" },
            h(
                "table",
                {},
                h("thead", {}, h("tr", {}, ["Label", "Part", "Made", "Let in", "Stops", ""].map((head) => h("th", {}, head)))),
                h(
                    "tbody",
                    {},
                    keys
                        .slice()
                        .reverse()
                        .map((key) =>
                            h(
                                "tr",
                                { class: works(key) ? "" : "gone", dataset: { key: key.id } },
                                h("td", {}, key.label),
                                h("td", {}, key.role),
                                h("td", {}, when(key.made)),
                                h("td", {}, key.uses === null ? String(key.used) : `${key.used} of ${key.uses}`),
                                h("td", {}, key.revoked ? (key.replacedBy ? "Replaced" : `Revoked ${when(key.revoked)}`) : key.expires ? when(key.expires) : "Never"),
                                h(
                                    "td",
                                    { class: "actions" },
                                    works(key)
                                        ? [
                                              button("Show", () => showKey(key)),
                                              button("Replace", async () => {
                                                  if (await confirmIt({ title: `Replace "${key.label}"`, note: "A new key takes its place (the same label and part); everyone who came in by the old one is sent out, and needs the new one to come back.", go: "Replace it" })) {
                                                      const made = await doing(() => call("POST", `/worlds/${world.id}/keys/${key.id}/replace`, {}), { status });

                                                      if (made?.key) {
                                                          showOnce({ title: made.record.label, note: "The new key, in the old one's place.", value: made.key, link: linkTo(world.id, { key: made.key }) });
                                                          await renderWorld();
                                                      }
                                                  }
                                              }),
                                              button(
                                                  "Revoke",
                                                  async () => {
                                                      if (await confirmIt({ title: `Revoke "${key.label}"`, note: "It stops working at once, and everyone who came in by it is sent out.", go: "Revoke it" })) {
                                                          if (await doing(() => call("DELETE", `/worlds/${world.id}/keys/${key.id}`), { status })) {
                                                              await renderWorld();
                                                          }
                                                      }
                                                  },
                                                  "danger",
                                              ),
                                          ]
                                        : null,
                                ),
                            ),
                        ),
                ),
            ),
        ),
        issue,
        h("h3", {}, "Short codes"),
        h("p", { class: "muted small" }, "Eight letters to read out: each gives one of the keys, once (or a few times), for 15 minutes to an hour."),
        codes.length
            ? h(
                  "div",
                  { class: "table" },
                  h(
                      "table",
                      {},
                      h("thead", {}, h("tr", {}, ["Gives", "Made", "Till", "Used", ""].map((head) => h("th", {}, head)))),
                      h(
                          "tbody",
                          {},
                          codes.map((code) =>
                              h(
                                  "tr",
                                  {},
                                  h("td", {}, labelOf(code.key)),
                                  h("td", {}, when(code.made)),
                                  h("td", {}, when(code.expires)),
                                  h("td", {}, `${code.used} of ${code.uses}`),
                                  h(
                                      "td",
                                      { class: "actions" },
                                      button(
                                          "Revoke",
                                          async () => {
                                              if (await doing(() => call("DELETE", `/worlds/${world.id}/codes/${code.id}`), { status })) {
                                                  await renderWorld();
                                              }
                                          },
                                          "danger",
                                      ),
                                  ),
                              ),
                          ),
                      ),
                  ),
              )
            : h("p", { class: "muted small" }, "None working."),
        coder,
        status,
    );
}

async function worldPlayers(world) {
    const { players } = await call("GET", `/worlds/${world.id}/players`);
    const status = h("p", { class: "warning", role: "status" });
    const act = async (player, what, body = {}, done = "") => {
        if (await doing(() => call("POST", `/worlds/${world.id}/players/${player.id}/${what}`, body), { status, done })) {
            await renderWorld();
        }
    };

    // (By the name they go by, if they've shown their own identity; else the hero they're playing, or have)
    const nameOf = (player) => player.playerName ?? player.name ?? (player.heroes.length ? player.heroes.map((hero) => hero.name).join(", ") : `A player (${player.id})`);

    return h(
        "div",
        {},
        h("p", { class: "muted small" }, "Everyone who's been in, and who's in now. A player's known by the ticket their game was given the first time they came in."),
        players.length
            ? h(
                  "div",
                  { class: "table" },
                  h(
                      "table",
                      {},
                      h("thead", {}, h("tr", {}, ["Player", "Part", "Came by", "First seen", "Last seen", ""].map((head) => h("th", {}, head)))),
                      h(
                          "tbody",
                          {},
                          players.map((player) =>
                              h(
                                  "tr",
                                  { dataset: { player: player.id } },
                                  h("td", {}, h("strong", {}, nameOf(player)), player.here ? h("span", { class: "good small" }, player.away ? " · in, away" : " · in now") : null, world.heroes === "kept" && player.heroes.length ? h("div", { class: "muted small" }, `Heroes: ${player.heroes.map((hero) => hero.name).join(", ")}`) : null, player.identity ? h("div", { class: "muted small player-id", title: "Their own player id, the same on every server" }, `Player id ${player.identity}`) : null),
                                  h(
                                      "td",
                                      {},
                                      player.banned
                                          ? h("span", { class: "bad" }, "Banned")
                                          : (() => {
                                                const part = select("role", ROLES, player.role);

                                                part.addEventListener("change", () => act(player, "role", { role: part.value }, "Their part's changed."));

                                                return part;
                                            })(),
                                  ),
                                  h("td", {}, player.via),
                                  h("td", {}, when(player.made)),
                                  h("td", {}, when(player.seen)),
                                  h(
                                      "td",
                                      { class: "actions" },
                                      player.here ? button("Send out", () => act(player, "kick", {}, `${nameOf(player)} was sent out.`)) : null,
                                      // (Their heroes kept here as a character file, to give them, or keep: app/character-file.js)
                                      world.heroes === "kept" && player.heroes.length ? button("Export heroes", () => doing(() => download(`/worlds/${world.id}/players/${player.id}/heroes`), { status, done: "Their heroes are in the file: any copy of the game brings them in (Characters on this device › Import from a file)." })) : null,
                                      player.banned
                                          ? button("Lift the ban", () => act(player, "unban", {}, "Their ban's lifted."))
                                          : button(
                                                "Ban",
                                                async () => {
                                                    if (await confirmIt({ title: `Ban ${nameOf(player)}`, note: "Their ticket never works here again, and the address they last came from is turned away for a day. You can lift it.", go: "Ban them" })) {
                                                        await act(player, "ban", {}, "Banned.");
                                                    }
                                                },
                                                "danger",
                                            ),
                                      button("New ticket", async () => {
                                          const made = await doing(() => call("POST", `/worlds/${world.id}/players/${player.id}/ticket`, {}), { status });

                                          if (made?.ticket) {
                                              showOnce({
                                                  title: `A new ticket for ${nameOf(player)}`,
                                                  note: "Their old ticket no longer works. Give them this link (or let them scan it): their game takes the new ticket, and they come back as themselves, to their heroes, while the key they last came by works.",
                                                  link: linkTo(world.id, { ticket: made.ticket }),
                                              });
                                          }
                                      }),
                                  ),
                              ),
                          ),
                      ),
                  ),
              )
            : h("p", { class: "muted" }, "Nobody's been in yet."),
        status,
    );
}

async function worldBackups(world) {
    const { backups } = await call("GET", `/worlds/${world.id}/backups`);
    const status = h("p", { class: "warning", role: "status" });

    return h(
        "div",
        {},
        h("p", { class: "muted small" }, "Its latest save and the five before it, one an hour (the last 12), one a day (the last 7), and those made by hand or before something that can't be undone. Restoring sets the world aside, and backs it up as it is first: who may come in, and its journal, stay as they are."),
        h(
            "div",
            { class: "row" },
            button(
                "Back up now",
                async () => {
                    if (await doing(() => call("POST", `/worlds/${world.id}/backups`, {}), { status, done: "Backed up." })) {
                        await renderWorld();
                    }
                },
                "primary",
            ),
        ),
        h(
            "div",
            { class: "row" },
            // (One that can't be carried on: none of its saves reads, or it's older than this version brings forward)
            button("Start it afresh", async () => {
                if (await confirmIt({ title: `Start ${world.name} afresh`, note: "Its land is made again from its seed, as new; its war carries on as far as any save of it reads, and the heroes it keeps are kept. It's backed up as it is first. For a world that can't be carried on: none of its saves reads, or it was saved by a version of the game older than this one can bring forward.", go: "Start it afresh" })) {
                    if (await doing(() => call("POST", `/worlds/${world.id}/afresh`, {}), { status, done: "Started afresh." })) {
                        await renderWorld();
                    }
                }
            }),
        ),
        backups.length ? null : h("p", { class: "muted" }, "None yet: it's first saved when someone first plays in it."),
        h(
            "div",
            { class: "table", hidden: !backups.length },
            h(
                "table",
                {},
                h("thead", {}, h("tr", {}, ["When", "What", "Size", ""].map((head) => h("th", {}, head)))),
                h(
                    "tbody",
                    {},
                    backups.map((backup) =>
                        h(
                            "tr",
                            { dataset: { backup: backup.id } },
                            h("td", {}, when(backup.when)),
                            h("td", {}, backup.kind === "autosave" ? (backup.id === "now" ? "The latest save" : `Autosave ${backup.id.replace("auto-", "")}`) : (WHY[backup.why] ?? backup.why.replace(/-/g, " "))),
                            h("td", {}, bytes(backup.size)),
                            h(
                                "td",
                                { class: "actions" },
                                backup.id === "now"
                                    ? null
                                    : button("Restore", async () => {
                                          if (await confirmIt({ title: `Restore ${world.name}`, note: `To how it was ${when(backup.when)}. Everyone in it is sent out and it's set aside; it's backed up as it is first, so this can be undone.`, go: "Restore it" })) {
                                              if (await doing(() => call("POST", `/worlds/${world.id}/backups/${backup.id}/restore`, {}), { status, done: "Restored." })) {
                                                  await renderWorld();
                                                  renderWorlds().catch(() => {});
                                              }
                                          }
                                      }),
                                button("Download", () => doing(() => download(`/worlds/${world.id}/backups/${backup.id}/download`), { status, done: "Downloaded." })),
                            ),
                        ),
                    ),
                ),
            ),
        ),
        status,
    );
}

// The crash reports its players' games sent as they came back into it after falling over in it
// (server/storage/crashes.js: the last five, newest first), each the game's debug log as it stood
// then: copied all together or one at a time, to send to whoever's looking into them (where the
// browser won't copy, the text shown selected, to copy by hand); and cleared
async function worldCrashes(world) {
    const { crashes } = await call("GET", `/server/worlds/${world.id}/crashes`);
    const status = h("p", { class: "warning", role: "status" });
    const out = h("div", {});
    const copy = async (text, done) => {
        out.replaceChildren();

        try {
            await navigator.clipboard.writeText(text);
            status.textContent = done;
        } catch {
            const area = h("textarea", { class: "copy-out", readOnly: true, rows: 12 });

            area.value = text;
            out.replaceChildren(area);
            area.select();
            status.textContent = "Copying wasn't allowed here: it's selected below to copy yourself.";
        }
    };
    const of = (report) => ({ world: { id: world.id, name: world.name }, ...report });

    return h(
        "div",
        {},
        h("p", { class: "muted small" }, "When a player's game falls over in this world and they come back into it, their game sends what it kept of the crash (its debug log), unless they've turned that off in Game options. The last five are kept with the world."),
        h(
            "div",
            { class: "row" },
            h("button", { type: "button", class: "primary", disabled: !crashes.length, onClick: () => copy(JSON.stringify({ world: { id: world.id, name: world.name }, reports: crashes }, null, 2), crashes.length === 1 ? "Copied the report." : `Copied all ${crashes.length}.`) }, "Copy all"),
            h(
                "button",
                {
                    type: "button",
                    class: "danger",
                    disabled: !crashes.length,
                    onClick: async () => {
                        if (await confirmIt({ title: `Clear ${world.name}'s crash reports`, note: "They're gone from the server for good: copy them first if they're wanted.", go: "Clear them" })) {
                            if (await doing(() => call("DELETE", `/server/worlds/${world.id}/crashes`), { status, done: "Cleared." })) {
                                await renderWorld();
                            }
                        }
                    },
                },
                "Clear",
            ),
        ),
        crashes.length ? null : h("p", { class: "muted" }, "None: no game has fallen over in it and sent one."),
        h(
            "div",
            { class: "table", hidden: !crashes.length },
            h(
                "table",
                {},
                h("thead", {}, h("tr", {}, ["Crashed", "Who", "What", "Code", ""].map((head) => h("th", {}, head)))),
                h(
                    "tbody",
                    {},
                    crashes.map((report) =>
                        h(
                            "tr",
                            { dataset: { crash: report.id } },
                            h("td", {}, when(report.crashed ?? report.received), h("div", { class: "muted small" }, `sent ${when(report.received)}`)),
                            h("td", {}, report.name ?? report.player ?? "—", report.from === "internet" ? h("div", { class: "muted small" }, "from the internet") : null),
                            h("td", {}, report.events?.find((event) => event.kind === "crash")?.summary ?? "A crash", h("div", { class: "muted small" }, `${report.events?.length ?? 0} event${report.events?.length === 1 ? "" : "s"} in its log`)),
                            h("td", {}, h("code", {}, report.code ?? "—")),
                            h("td", { class: "actions" }, button("Copy", () => copy(JSON.stringify(of(report), null, 2), "Copied."))),
                        ),
                    ),
                ),
            ),
        ),
        out,
        status,
    );
}

// A measured run in a line (its report: client/js/app/measure.js Meter.report): how its frames
// came, what a step of the world took, how many frames came late, and the most it held
function measuredWords(report) {
    const total = report?.total ?? {};
    const ms = (value) => (Number.isFinite(value) ? `${value} ms` : "—");
    const late = report?.frames ? `${Math.round(((report.over?.[50] ?? 0) / report.frames) * 1000) / 10}%` : "—";

    return `Frames ${ms(total.interval?.p50)} (95 in 100 within ${ms(total.interval?.p95)}); work ${ms(total.work?.p95)}; a step ${ms(total.perStep?.p95)}; ${late} over 50 ms; held ${report?.heldMB ?? "—"} MB`;
}

// What a measured run found of the device, where it could: how it warmed (`heat`: its frames' work
// late in the run over their work early in it) and whether the graphics card held its frames back
// (`gpuBound`: they came quicker for fewer pixels), each said only if the run could tell
function measuredFindings(report) {
    return [Number.isFinite(report?.heat) ? `heat ${report.heat}` : null, report?.gpuBound === true ? "the graphics card the limit (quicker for fewer pixels)" : report?.gpuBound === false ? "the graphics card not the limit" : null].filter(Boolean);
}

// A measured run's minutes as a table: each minute's frames, how they came (the middle, 95 in 100,
// the worst), their work, a step, how many came more than 50 ms late, and the most held
function measuredTable(report) {
    const cell = (value) => h("td", {}, value === undefined || value === null ? "—" : String(value));

    return h(
        "div",
        { class: "table", dataset: { measureRows: "" } },
        h(
            "table",
            {},
            h("thead", {}, h("tr", {}, ["Minute", "Frames", "Frame ms (middle)", "95 in 100", "Worst", "Work ms (95)", "A step ms (95)", "Over 50 ms", "Held MB"].map((head) => h("th", {}, head)))),
            h(
                "tbody",
                {},
                (report?.rows ?? []).map((row) => h("tr", {}, cell(row.seconds < 60 ? `${row.minute} (${row.seconds} s)` : row.minute), cell(row.frames), cell(row.interval?.[0]), cell(row.interval?.[1]), cell(row.interval?.[3]), cell(row.work?.[1]), cell(row.perStep?.[1]), cell(row.over?.[1]), cell(row.heldMB))),
            ),
        ),
    );
}

// The measured runs its players' games sent (server/storage/measures.js: the last twenty, newest
// first), each the report of a run a link's ?measure= asked for (docs/GAME.md, Measuring a
// device): its minutes shown as a table, copied all together or one at a time, and cleared
async function worldMeasures(world) {
    const { measures } = await call("GET", `/server/worlds/${world.id}/measures`);
    const status = h("p", { class: "warning", role: "status" });
    const out = h("div", {});
    const copy = async (text, done) => {
        out.replaceChildren();

        try {
            await navigator.clipboard.writeText(text);
            status.textContent = done;
        } catch {
            const area = h("textarea", { class: "copy-out", readOnly: true, rows: 12 });

            area.value = text;
            out.replaceChildren(area);
            area.select();
            status.textContent = "Copying wasn't allowed here: it's selected below to copy yourself.";
        }
    };
    const of = (run) => ({ world: { id: world.id, name: world.name }, ...run });
    const length = (run) => `${Math.floor((run.seconds ?? 0) / 60)}:${String(Math.round((run.seconds ?? 0) % 60)).padStart(2, "0")}${run.done ? "" : ` of ${run.minutes ?? "?"} min, ended early`}`;

    return h(
        "div",
        {},
        h("p", { class: "muted small" }, "A game opened with measure=<name> in its link (and minutes=12) counts every frame for that long and sends its report here as it ends. The last twenty are kept with the world."),
        h(
            "div",
            { class: "row" },
            h("button", { type: "button", class: "primary", disabled: !measures.length, onClick: () => copy(JSON.stringify({ world: { id: world.id, name: world.name }, runs: measures }, null, 2), measures.length === 1 ? "Copied the run." : `Copied all ${measures.length}.`) }, "Copy all"),
            h(
                "button",
                {
                    type: "button",
                    class: "danger",
                    disabled: !measures.length,
                    onClick: async () => {
                        if (await confirmIt({ title: `Clear ${world.name}'s measured runs`, note: "They're gone from the server for good: copy them first if they're wanted.", go: "Clear them" })) {
                            if (await doing(() => call("DELETE", `/server/worlds/${world.id}/measures`), { status, done: "Cleared." })) {
                                await renderWorld();
                            }
                        }
                    },
                },
                "Clear",
            ),
        ),
        measures.length ? null : h("p", { class: "muted" }, "None: no game has been measured in it."),
        h(
            "div",
            { class: "table", hidden: !measures.length },
            h(
                "table",
                {},
                h("thead", {}, h("tr", {}, ["Began", "Who", "Run", "How it went", "Code", ""].map((head) => h("th", {}, head)))),
                h(
                    "tbody",
                    {},
                    measures.map((run) =>
                        h(
                            "tr",
                            { dataset: { measure: run.id } },
                            h("td", {}, when(run.began ?? run.received), h("div", { class: "muted small" }, `sent ${when(run.received)}`)),
                            h("td", {}, run.name ?? run.player ?? "—", run.from === "internet" ? h("div", { class: "muted small" }, "from the internet") : null),
                            h("td", {}, run.run ?? "—", h("div", { class: "muted small" }, length(run))),
                            h("td", {}, measuredWords(run.report), h("div", { class: "muted small" }, [run.report?.quality ? `drawn at ${run.report.quality}` : null, Number.isFinite(run.report?.hz) ? `${run.report.hz} frames a second asked for` : null, run.report?.world?.players ? `${run.report.world.players} in the world` : null, ...measuredFindings(run.report)].filter(Boolean).join("; "))),
                            h("td", {}, h("code", {}, run.code ?? "—")),
                            h(
                                "td",
                                { class: "actions" },
                                button("Minutes", () => {
                                    status.textContent = "";
                                    out.replaceChildren(measuredTable(run.report));
                                }),
                                button("Copy", () => copy(JSON.stringify(of(run), null, 2), "Copied.")),
                            ),
                        ),
                    ),
                ),
            ),
        ),
        out,
        status,
    );
}

const WORLD_TABS = { settings: worldSettings, keys: worldKeys, players: worldPlayers, backups: worldBackups, crashes: worldCrashes, measures: worldMeasures };

// ---- A new world

function setUpNewWorld() {
    const form = $("#new");
    // (As many players as this server lets a world take, and that many unless fewer are asked for)
    const most = state.server.worldSchema?.mostPlayers;

    if (most) {
        Object.assign(form.elements.mostPlayers, { min: String(most.min), max: String(most.max), value: String(most.default) });
    }

    $("#newrace").replaceChildren(...state.server.peoples.map(({ id, name }) => h("option", { value: id, selected: id === "human" }, name)));

    form.onsubmit = async (event) => {
        event.preventDefault();

        const field = (name) => form.elements[name];
        const seed = field("seed").value.trim();
        const made = await doing(
            () =>
                call("POST", "/worlds", {
                    name: field("name").value.trim(),
                    description: field("description").value,
                    race: field("race").value,
                    characters: field("characters").value,
                    ...(seed ? { seed: Number(seed) } : {}),
                    settings: {
                        mostPlayers: Number(field("mostPlayers").value),
                        listed: field("listed").checked,
                        pauseWhenHidden: field("pauseWhenHidden").checked,
                        trustedMayInvite: field("trustedMayInvite").checked,
                        debugCommands: field("debugCommands").checked,
                    },
                }),
            { status: $("#newstatus") },
        );

        if (!made?.world) {
            return;
        }

        form.reset();
        showKeys(made, `${made.name} is made`);
    };

    // (A world exported from a server, brought in: the file sent as it is, its keys shown as a new world's)
    $("#importbutton").onclick = async () => {
        const file = $("#importfile").files[0];
        const status = $("#importstatus");

        if (!file) {
            status.textContent = "Choose the exported file first (a .json.gz).";
            status.classList.add("bad");

            return;
        }

        const brought = await doing(() => call("POST", "/worlds/import", file, { raw: true }), { status });

        if (!brought?.world) {
            return;
        }

        form.reset();
        showKeys(brought, `${brought.name} is brought in`);
    };
}

/** A world's first keys (made, or brought in), shown once; then the worlds. */
function showKeys(made, title) {
    showOnce({
        title,
        note: "Two keys to start with: the owner's (yours) and the players'. Both are shown again under the world's Keys while they work.",
        more: [
            h("h3", {}, "The owner's key"),
            h("p", { class: "shown-value" }, made.ownerKey),
            h("p", {}, h("a", { href: linkTo(made.world, { key: made.ownerKey }, playPage()), target: "_blank", rel: "noopener" }, "Play it now, as its owner")),
            h("h3", {}, "The players' key"),
            h("p", { class: "shown-value" }, made.playerKey),
            h("div", { class: "address" }, qr(linkTo(made.world, { key: made.playerKey })), copyable(linkTo(made.world, { key: made.playerKey }), { link: true })),
        ],
    });
    show("worlds");
}

// ---- The server's settings, and creator keys

async function renderSettings() {
    state.server = await call("GET", "/server");

    const { settings, schema, overview } = state.server;
    const status = h("p", { class: "warning", role: "status" });

    showWho(overview);

    const form = h(
        "form",
        {},
        Object.entries(schema).map(([key, setting]) =>
            setting.kind === "text"
                ? field(setting.about, h("input", { type: "text", name: key, maxlength: String(setting.most), placeholder: key === "name" ? overview.ownName : "", value: settings[key] }))
                : setting.kind === "boolean"
                ? check(key, setting.about, settings[key])
                : setting.kind === "choice"
                ? choice(key, setting, settings[key])
                : setting.kind === "list"
                ? listed(key, setting, settings[key])
                : field(
                      `${setting.about} (${setting.min} to ${setting.max})`,
                      h("input", { type: "number", name: key, min: String(setting.min), max: String(setting.max), step: setting.kind === "integer" ? "1" : "0.5", value: String(settings[key]) }),
                      key === "worldsAtOnce" ? h("span", { class: "muted small" }, overview.recommended.words) : null,
                  ),
        ),
        h("p", { class: "muted small" }, "The ports change when the server's next started."),
        status,
        h("button", { type: "submit", class: "primary" }, "Save"),
    );

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const changes = {};

        for (const [key, setting] of Object.entries(schema)) {
            // (A list is shown, and changed in the settings file)
            if (setting.kind === "list") {
                continue;
            }

            const value = valueOf(form, key, setting);

            if (value !== settings[key]) {
                changes[key] = value;
            }
        }

        if (!Object.keys(changes).length) {
            status.textContent = "Nothing's changed.";

            return;
        }

        const changed = await doing(() => call("PATCH", "/server", { settings: changes }), { status });

        if (changed) {
            await renderSettings();
            say(changed.restart ? "Saved. The ports change when the server's next started." : "Saved.");
        }
    });

    const { creators } = await call("GET", "/server/creators");
    const creatorStatus = h("p", { class: "warning", role: "status" });
    const issue = h("form", { class: "row" }, field("Who it's for", h("input", { name: "label", maxlength: "40", placeholder: "Sam" })), h("button", { type: "submit" }, "Make a creator key"));

    issue.addEventListener("submit", async (event) => {
        event.preventDefault();

        const made = await doing(() => call("POST", "/server/creators", { label: issue.elements.label.value.trim() || null }), { status: creatorStatus });

        if (made?.key) {
            showOnce({ title: `A creator key for ${made.creator.label}`, note: "Shown this once. With it they make worlds of their own on this server, from the game (Multiplayer, Host on a Server), and own them.", value: made.key });
            await renderSettings();
        }
    });

    $("#settings").replaceChildren(
        panel("The server's settings", form),
        await updatesPanel(),
        await restartPanel(),
        archivePanel(),
        await offsitePanel(),
        panel(
            "Creator keys",
            h("p", { class: "muted" }, "Whoever holds one makes worlds on this server, and owns them; nothing more."),
            creators.length
                ? h(
                      "div",
                      { class: "table" },
                      h(
                          "table",
                          {},
                          h("thead", {}, h("tr", {}, ["For", "Made", "", ""].map((head) => h("th", {}, head)))),
                          h(
                              "tbody",
                              {},
                              creators.map((creator) =>
                                  h(
                                      "tr",
                                      { class: creator.revoked ? "gone" : "" },
                                      h("td", {}, creator.label),
                                      h("td", {}, when(creator.made)),
                                      h("td", {}, creator.revoked ? `Revoked ${when(creator.revoked)}` : "Works"),
                                      h(
                                          "td",
                                          { class: "actions" },
                                          creator.revoked
                                              ? null
                                              : button(
                                                    "Revoke",
                                                    async () => {
                                                        if (await doing(() => call("DELETE", `/server/creators/${creator.id}`), { status: creatorStatus })) {
                                                            await renderSettings();
                                                        }
                                                    },
                                                    "danger",
                                                ),
                                      ),
                                  ),
                              ),
                          ),
                      ),
                  )
                : h("p", { class: "muted small" }, "None yet."),
            issue,
            creatorStatus,
        ),
    );
}

// ---- The whole server as one archive (server/storage/archive.js)

// "Thornwick: brought forward" and the like, for a world in an archive (manage.js readArchive)
const CARRIES = {
    yes: "carried on as it was",
    afresh: "saved by a version of the game too old to carry on: its land is started afresh from its seed, its war and heroes kept",
    newer: "saved by a newer version of the game: update this server first",
};

// Made (downloaded), or one chosen: what's in it, its worlds brought in as new ones, or restored whole
// The off-site set (server/offsite.js; the scaling plan's 6C-6): every hour, all it'd take to
// bring the server back on another computer, sealed and put in a bucket of the owner's. How it
// stands, the bucket and its key set here (the secret never shown again), and its recovery key
// shown the once it's made
async function offsitePanel() {
    const offsite = await call("GET", "/server/offsite").catch(() => null);

    if (!offsite) {
        return null;
    }

    const status = h("p", { class: "warning", role: "status" });
    const url = h("input", { name: "bucket", type: "url", autocomplete: "off", spellcheck: "false", value: offsite.url ?? "", placeholder: "https://<endpoint>/<bucket>" });
    const keyId = h("input", { name: "keyId", autocomplete: "off", spellcheck: "false", value: offsite.keyId ?? "", placeholder: "The key's id (the shorter one)" });
    const secret = h("input", { name: "secret", type: "password", autocomplete: "off", spellcheck: "false", placeholder: offsite.secret ? "Set: type a new one to change it" : "The secret key (the longer one)" });
    const region = h("input", { name: "region", autocomplete: "off", spellcheck: "false", value: offsite.url ? (offsite.region ?? "") : "", placeholder: "Only if the address doesn't say (auto)" });
    const send = async (body, done) => {
        const state = await doing(() => call("POST", "/server/offsite", body), { status, done });

        if (state) {
            if (state.recoveryKey) {
                showOnce({
                    title: "The off-site set's recovery key",
                    note: "Shown this once. Every set is sealed with it before it leaves this computer, and can't be opened without it, by you or by anyone: write it down and keep it somewhere that isn't this computer.",
                    value: state.recoveryKey,
                });
            }

            await renderSettings();
        }
    };
    const form = h(
        "form",
        { class: "alerts", "data-offsite": "" },
        field("The bucket's address (its endpoint, then its name)", url),
        field("Its key's id", keyId),
        field("Its secret key", secret),
        field("Its region", region),
        h(
            "div",
            { class: "actions" },
            button("Save", () => send({ url: url.value.trim(), keyId: keyId.value.trim(), ...(secret.value.trim() ? { secret: secret.value.trim() } : {}), ...(region.value.trim() ? { region: region.value.trim() } : {}) }, "Saved.")),
            offsite.set
                ? button("Send a set now", async () => {
                      if (await doing(() => call("POST", "/server/offsite/run", {}), { status, done: "A set's being made and sent: look again in a minute." })) {
                          setTimeout(() => renderSettings().catch(() => {}), 5000);
                      }
                  })
                : null,
            offsite.url ? button("Make a new recovery key", () => send({ recovery: "new" }, "A new recovery key was made.")) : null,
            offsite.url ? button("Stop sending sets", () => send({ url: "" }, "The off-site set is off.")) : null,
        ),
        status,
    );

    form.addEventListener("submit", (event) => event.preventDefault());

    const last = offsite.last;

    return panel(
        "Off-site backups",
        h(
            "p",
            { class: "muted" },
            "Every hour the server can put all it would take to bring it back on another computer (its settings, every world and its heroes) in a bucket of yours: Cloudflare R2, Backblaze B2 or anything else that speaks S3. Each set is sealed here first, so whoever runs the bucket can't read it. Nothing's sent till a bucket's set; the bucket's own charges, if it has any, are yours.",
        ),
        facts([
            ["Sets", offsite.set ? (offsite.going ? "On. One's being made and sent now" : "On") : offsite.url ? `Off: ${offsite.secret ? "no recovery key is kept" : "the bucket's secret key isn't kept here (set it again)"}` : "Off: no bucket set"],
            ...(offsite.url ? [["Last sent", last ? `${when(last.at)}: ${last.worlds} world${last.worlds === 1 ? "" : "s"}${last.database ? " and the database" : ""}, ${bytes(last.bytes)}, as ${last.name}` : "None yet"]] : []),
            ...(offsite.failed ? [["Last try", `Failed ${when(offsite.failed.at)}: ${offsite.failed.why}`]] : []),
            ...(offsite.url ? [["Its keys", `Kept in ${offsite.where ?? "the server's token store"}, not with its settings`]] : []),
        ]),
        // (Open, the page leaves this tab alone, so a key half typed isn't taken away)
        h("details", { "data-offsite-set": "" }, h("summary", {}, "The bucket"), form),
    );
}

function archivePanel() {
    const status = h("p", { class: "warning", role: "status" });
    const chosen = h("div", {});
    const file = h("input", { type: "file", accept: ".pellagos-archive,.gz,.json,application/gzip,application/json" });

    const open = async () => {
        if (!file.files[0]) {
            status.textContent = "Choose the archive first (a .pellagos-archive).";
            status.classList.add("bad");

            return;
        }

        const read = await doing(() => call("POST", "/server/archive/read", file.files[0], { raw: true }), { status });

        if (read?.id) {
            chosen.replaceChildren(archiveChosen(read, status));
        }
    };

    return panel(
        "Archive",
        h("p", {}, "The whole server as one file: every world (its saves, the heroes it keeps, who may come in), the server's settings, its admin key and creator keys, and what it proves itself with. Restored, everything's as it was, and players come straight back in with the keys and tickets they have. Not its backups, nor a DNS host's token (give that again)."),
        h("p", { class: "muted small" }, "Keep it as you'd keep a password: whoever has it can stand in for this server. Every world going is saved first."),
        h("div", { class: "row" }, button("Archive everything", () => doing(() => download("/server/archive"), { status, done: "The archive's in your downloads." }), "primary")),
        h("h3", {}, "From an archive"),
        h("p", { class: "muted small" }, "One made by this server or another, by any version: what's older is brought forward as it's opened."),
        h("div", { class: "row" }, h("label", { class: "field" }, "The archive ", file), button("Open it", open)),
        chosen,
        status,
    );
}

// What an archive holds (manage.js readArchive's), its worlds to tick and bring in, or all of it to restore
function archiveChosen(read, status) {
    const ticks = read.worlds.map((world) => h("input", { type: "checkbox", value: world.id, checked: world.carries !== "newer", disabled: world.carries === "newer" }));
    const results = h("div", {});

    const bringIn = async () => {
        const worlds = ticks.filter((tick) => tick.checked).map((tick) => tick.value);

        if (!worlds.length) {
            status.textContent = "Tick the worlds to bring in first.";
            status.classList.add("bad");

            return;
        }

        const brought = await doing(() => call("POST", `/server/archive/${read.id}/worlds`, { worlds }), { status });

        if (brought?.results) {
            results.replaceChildren(
                ...brought.results.map((one) =>
                    one.error
                        ? h("p", { class: "warning bad" }, `${read.worlds.find((world) => world.id === one.from)?.name ?? one.from}: ${one.error}`)
                        : h(
                              "div",
                              { class: "brought" },
                              h("h3", {}, `${one.name} is brought in`),
                              one.salvaged ? h("p", { class: "warning" }, one.salvaged) : null,
                              h("p", { class: "small" }, "The owner's key: ", h("span", { class: "shown-value" }, one.ownerKey)),
                              h("p", { class: "small" }, "The players' key: ", h("span", { class: "shown-value" }, one.playerKey)),
                          ),
                ),
            );
            renderWorlds().catch(() => {});
        }
    };

    const restore = async () => {
        const note = `Everything here is put back as it was in the archive (${read.worlds.length} world${read.worlds.length === 1 ? "" : "s"}): the server starts again to do it, and what's here now is kept in its backups. Its admin key becomes the archive's.`;

        if (await confirmIt({ title: "Restore everything", note, go: "Restore it" })) {
            if (await doing(() => call("POST", `/server/archive/${read.id}/restore`, {}), { status, done: "Restoring: the server's starting again…" })) {
                await afterRestart();
            }
        }
    };

    return h(
        "div",
        { class: "archive" },
        h("p", {}, `Made by Pellagos server ${read.archivedBy ?? "(unknown)"}${read.archived ? `, ${when(read.archived)}` : ""}.`),
        read.worlds.length
            ? h(
                  "ul",
                  { class: "plain" },
                  read.worlds.map((world, k) =>
                      h(
                          "li",
                          {},
                          h("label", { class: "check" }, ticks[k], ` ${world.name}`),
                          h("span", { class: "muted small" }, ` · ${world.players} player${world.players === 1 ? "" : "s"}, ${world.kept} kept hero${world.kept === 1 ? "" : "es"} · ${world.version === null ? "never saved" : CARRIES[world.carries]}`),
                      ),
                  ),
              )
            : h("p", { class: "muted" }, "No worlds in it."),
        h("div", { class: "row" }, button("Bring them in as new worlds", bringIn, "primary"), Object.assign(button("Restore everything", restore), { disabled: !read.restorable })),
        read.restorable ? h("p", { class: "muted small" }, "Restore everything puts the server back as it was. Brought in as new worlds, each gets keys of its own instead.") : h("p", { class: "muted small" }, `Restore everything: ${read.why}`),
        results,
    );
}

// The server started again (restored): this page loaded again once it answers
async function afterRestart() {
    const end = Date.now() + 5 * 60000;

    await new Promise((resolve) => setTimeout(resolve, 3000));

    while (Date.now() < end) {
        try {
            await call("GET", "/server");
            location.reload();

            return;
        } catch (error) {
            if (startedAgain(error)) {
                location.reload();

                return;
            }

            await new Promise((resolve) => setTimeout(resolve, 2000));
        }
    }

    say("The server hasn't come back in 5 minutes. Open this page again to see how it stands; if it doesn't open, start the server again.", { bad: true });
}

// ---- Updates (server/update/updater.js)

const UPDATING = Object.freeze({
    downloading: "Downloading the new version…",
    checking: "Checking it's the project's release…",
    notice: "Downloaded and checked. Those in have been given notice: it installs when that runs out…",
    "backing-up": "Backing up every world and the server's settings…",
    unpacking: "Unpacking it beside this one…",
    restarting: "Saving every world, then starting again as the new version…",
});

// The version it is; a newer one, its notes, and Update (or the commands that update a server
// run from a copy of the repository, or Homebrew's); how the last update went; Check now
async function updatesPanel() {
    const updates = await call("GET", "/server/update");
    const status = h("p", { class: "warning", role: "status" });
    const { last, newer, checked } = updates;
    const asked = checked ? `Last asked ${when(checked.at)}${checked.error ? `: ${checked.error}` : "."}` : updates.checks ? "It asks once a day, from a minute after it starts." : "It doesn't ask (its setting's off): check by hand.";
    // (Whether it updates itself overnight: its autoUpdate and updateHour settings, above)
    const clock = (hour) => `${String(hour % 24).padStart(2, "0")}:00`;
    const { overnight } = updates;
    const itself = updates.install.commands
        ? null
        : overnight.on
          ? `New versions install themselves at night, between ${clock(overnight.from)} and ${clock(overnight.from + overnight.hours)} (this computer's time), ${overnight.notice ? `after ${overnight.notice} minutes' notice to anyone in` : "when nobody's in"}, with every world backed up first; the computer has to be awake then. Turn it off with "Install new versions by itself", above.`
          : 'New versions wait for you to click Update ("Install new versions by itself", above, is off).';
    // (`notice`: the minutes' notice those in are given first, server/manage.js drain; null with nobody in)
    const update = async (notice = null) => {
        const note = [
            notice === null
                ? "Every world is set aside and backed up first, with the server's settings. Nobody can be in."
                : `Everyone in is told now that the server restarts in ${notice} minutes for a new version, and again as it nears. Then they're sent out, every world is set aside and backed up with the server's settings, and their games bring them back in by themselves once it's up.`,
            "The server stops, then starts again as the new version, bringing every world forward. If it can't, it goes back to this version, with everything as it was.",
            onMac() ? 'macOS may ask again whether "node" may accept incoming network connections: allow it.' : "",
        ].join(" ");

        if (await confirmIt({ title: `Update to ${newer.version}`, note, go: "Update" })) {
            if (await doing(() => call("POST", "/server/update", { version: newer.version, ...(notice === null ? {} : { notice }) }), { status })) {
                await followUpdate(newer.version, updates.version, status, Date.now() + (FOLLOW_MINUTES + (notice ?? 0)) * 60000);
            }
        }
    };

    return panel(
        "Updates",
        h("p", {}, `This is version ${updates.version}.`),
        last
            ? last.outcome === "updated"
                ? h("p", { class: "muted small" }, `Updated from ${last.from} to ${last.to}, ${when(last.when)}.`)
                : h("p", { class: "warning bad" }, `The update to ${last.to} (${when(last.when)}) didn't start: ${last.why}. It went back to ${last.from}, with every world and the settings as they were.`)
            : null,
        updates.failed ? h("p", { class: "warning bad" }, `The update to ${updates.failed.version} stopped: ${updates.failed.why}`) : null,
        updates.busy ? h("p", { class: "warning" }, UPDATING[updates.busy.stage] ?? "Updating…") : null,
        newer
            ? [
                  h("h3", {}, `Version ${newer.version} is out`),
                  newer.notes ? h("div", { class: "notes" }, newer.notes) : null,
                  newer.page ? h("p", { class: "small" }, h("a", { href: newer.page, target: "_blank", rel: "noopener" }, "Its release page")) : null,
                  updates.install.commands
                      ? [h("p", {}, `This server is run from ${updates.install.kind === "homebrew" ? "Homebrew" : "a copy of the repository"}: update it in Terminal.`), h("pre", { class: "commands" }, updates.install.commands.join("\n"))]
                      : !updates.checkedBy
                        ? h("p", { class: "muted" }, updates.key ? `Version ${newer.version} isn't signed with the project's key, which this server checks new versions with: install it by hand.` : `GitHub doesn't say what version ${newer.version}'s archive should be, so it can't be checked: install it by hand.`)
                        : updates.playersIn
                          ? [
                                h("p", { class: "muted" }, `${updates.playersIn === 1 ? "A player is" : `${updates.playersIn} players are`} in. Update with notice to them: they're told, sent out as the server restarts, and their games bring them back in by themselves. Or wait till nobody's in.`),
                                h("div", { class: "row" }, button(`Update to ${newer.version} with 5 minutes' notice`, () => update(5), "primary"), button("With 15 minutes' notice", () => update(15))),
                            ]
                          : button(`Update to ${newer.version}`, () => update(), "primary"),
              ]
            : checked && !checked.error
              ? h("p", { class: "muted small" }, "It's the newest version.")
              : null,
        h("p", { class: "muted small" }, asked),
        itself ? h("p", { class: "muted small" }, itself) : null,
        h(
            "div",
            { class: "row" },
            button("Check now", async () => {
                if (await doing(() => call("POST", "/server/update", { check: true }), { status })) {
                    await renderSettings();
                }
            }),
        ),
        status,
    );
}

// Restarting the server (server/manage.js drain; the scaling plan's 6C-3): now, with nobody in,
// or with notice to those who are, counting down, to be taken back; and whether it restarts by
// itself (its restartEvery setting, above)
async function restartPanel() {
    const [drain, updates] = await Promise.all([call("GET", "/server/drain"), call("GET", "/server/update")]);
    const status = h("p", { class: "warning", role: "status" });
    const { draining, playersIn } = drain;
    const restart = async (minutes) => {
        const note = minutes
            ? `Everyone in is told now that the server restarts in ${minutes} minutes, and again at 5 minutes, 1 minute and 10 seconds. Then every world is saved as it stands, they're sent out, and their games bring them back in by themselves once it's up (usually well within a minute). You can take the notice back until it runs out.`
            : "Nobody's in. Every world going is saved, and the server stops and starts again: it's back in a few seconds.";

        if (await confirmIt({ title: minutes ? `Restart with ${minutes} minutes' notice` : "Restart the server now", note, go: "Restart" })) {
            if (await doing(() => call("POST", "/server/drain", { minutes }), { status })) {
                if (minutes) {
                    await renderSettings();
                } else {
                    status.textContent = "Saving every world, then starting again…";
                    await afterRestart();
                }
            }
        }
    };
    const itself = updates.restart.every
        ? `It restarts by itself once it's been running ${updates.restart.every} day${updates.restart.every === 1 ? "" : "s"} (it started ${when(updates.restart.since)}), at night, with ${updates.restart.notice} minutes' notice to anyone in: "Restart by itself", above.`
        : 'It never restarts by itself ("Restart by itself", above, is 0). A server that\'s well needs no restart but an update\'s: turn it on only if Health shows its memory climbing week on week.';

    return panel(
        "Restart",
        draining
            ? [
                  h(
                      "p",
                      { class: "warning", id: "draining" },
                      draining.ending
                          ? "The notice has run out: the server's saving every world and starting again."
                          : `The server ${draining.why === "update" ? "installs a new version and restarts" : "restarts"} at ${new Date(draining.at).toLocaleTimeString()} (in ${draining.seconds >= 120 ? `${Math.round(draining.seconds / 60)} minutes` : `${draining.seconds} seconds`})${draining.by ? `, as ${draining.by} asked` : ""}. ${playersIn === 1 ? "A player is" : `${playersIn || "No"} players are`} in, and ${draining.shut ? "nobody new is let in now" : "nobody new is let in for its last minute"}.`,
                  ),
                  draining.ending ? null : h("div", { class: "row" }, button("Take the notice back", async () => (await doing(() => call("DELETE", "/server/drain"), { status })) && renderSettings())),
              ]
            : !drain.can
              ? h("p", { class: "muted" }, "This server wasn't started by its launcher, so it can't start itself again: stop it and start it by hand.")
              : playersIn
                ? [
                      h("p", {}, `${playersIn === 1 ? "A player is" : `${playersIn} players are`} in. They're given notice, and their games bring them back in by themselves afterwards.`),
                      h("div", { class: "row" }, button(`Restart with ${drain.minutes.urgent} minutes' notice`, () => restart(drain.minutes.urgent)), button(`Restart with ${drain.minutes.restart} minutes' notice`, () => restart(drain.minutes.restart))),
                  ]
                : [h("p", { class: "muted" }, "Nobody's in."), h("div", { class: "row" }, button("Restart now", () => restart(0)))],
        h("p", { class: "muted small" }, itself),
        status,
    );
}

// How a followed update ended, by how updating stands (GET /server/update): what's said at the top
// of the page ({ text, bad }), or null while it's still going
function updateEnd(updates, { version, from }) {
    if (updates.version === version) {
        return { text: `Update complete: this server is now version ${version}${from && from !== version ? ` (it was ${from})` : ""}.`, bad: false };
    }

    if (updates.failed?.version === version || (updates.last?.outcome === "rolled-back" && updates.last.to === version && !updates.busy)) {
        return { text: `The update to ${version} didn't go: this is still version ${updates.version}, with every world and the settings as they were. Updates says why.`, bad: true };
    }

    return null;
}

/**
 * An update followed till it's done: the server started again as `version` (from version `from`),
 * or why it didn't, said in `status` as it goes and at the top of the page once it's over, the page
 * as it was otherwise. The server started again doesn't answer this page (startedAgain): it's
 * loaded again, carrying the update over (`followed`), and says how it went there (followOn). Not
 * back by `until`, it says so.
 */
async function followUpdate(version, from, status, until = Date.now() + FOLLOW_MINUTES * 60000) {
    followed.set({ version, from, tab: state.tab, until });

    while (Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, 2000));

        let updates;

        try {
            updates = await call("GET", "/server/update");
        } catch (error) {
            if (startedAgain(error)) {
                location.reload();

                return;
            }

            status.textContent = "Starting again as the new version…";
            continue;
        }

        const end = updateEnd(updates, { version, from });

        if (end) {
            followed.set(null);

            if (state.tab === "settings") {
                await renderSettings();
            }

            say(end.text, { bad: end.bad });

            return;
        }

        status.textContent = UPDATING[updates.busy?.stage] ?? "Updating…";
    }

    followed.set(null);
    status.textContent = `It isn't back as version ${version} after ${FOLLOW_MINUTES} minutes. Open this page again to see how it stands; if it doesn't open, start the server again.`;
    status.classList.add("bad");
}

// The page loaded again while following an update (followUpdate): how it went said at the top, on
// the page it was on; or, still going, followed on
async function followOn() {
    const update = followed.get();

    if (!update) {
        return;
    }

    if (!(Date.now() < update.until)) {
        followed.set(null);

        return;
    }

    let updates;

    try {
        updates = await call("GET", "/server/update");
    } catch (error) {
        say(error.message, { bad: true });

        return;
    }

    const end = updateEnd(updates, update);

    if (end) {
        followed.set(null);
        say(end.text, { bad: end.bad });

        return;
    }

    await followUpdate(update.version, update.from, $("#status"), update.until);
}

// ---- What's happened

// Moderation (server/access/moderation.js; the scaling plan's 6B-7): the reports that wait, with
// what was said, and what can be done about whoever each is about; who's muted or banned, to
// lift it; and the audit log of what's been done
const REPORT_WHY = { abuse: "Abuse or harassment", spam: "Spam or adverts", cheating: "Cheating", underage: "May be under age", other: "Something else" };
const MUTE_WORDS = { hour: "1 hour", day: "1 day", week: "7 days" };
const BAN_WORDS = { day: "1 day", week: "7 days", month: "30 days", forever: "For good" };
const AUDIT_WORDS = { mute: "Muted", unmute: "Mute lifted", kick: "Sent out", ban: "Banned", unban: "Ban lifted", rename: "Renamed", dismiss: "Report dismissed", flood: "Sent out by the server" };

async function renderModeration() {
    const shown = await call("GET", "/server/moderation");
    const status = h("p", { class: "warning", role: "status" });
    const act = async (action, body, done) => {
        if (await doing(() => call("POST", `/server/moderation/${action}`, body), { status, done })) {
            await renderModeration();
            $("#moderation [role=status]").textContent = done;
        }
    };
    const till = (until) => (until ? `till ${when(until)}` : "till it's lifted");
    const waiting = shown.reports.filter((report) => !report.reviewed);

    // A report held, or let go of again: one held is kept past its twelve months
    const holdButton = (report) =>
        button(report.held ? "Stop holding" : "Hold (against the law)", async () => {
            if (await doing(() => call("POST", `/server/reports/${report.id}/hold`, { on: !report.held }), { status })) {
                await renderModeration();
                $("#moderation [role=status]").textContent = report.held ? "No longer held: it goes when it's 12 months old." : "Held: kept, with the lines it carries, till you stop holding it.";
            }
        });
    const heldReports = shown.reports.filter((report) => report.held);

    const reportCard = (report) => {
        const { about } = report;
        const reason = h("input", { name: "reason", type: "text", maxlength: 200, placeholder: "Why (kept in the audit log)" });
        const muteFor = select("mute", shown.muteFor.map((length) => [length, MUTE_WORDS[length] ?? length]), "day");
        const banFor = select("ban", shown.banFor.map((length) => [length, BAN_WORDS[length] ?? length]), "week");
        const said = () => ({ reason: reason.value, report: report.id });
        const person = about.identity ? { identity: about.identity } : null;
        const inWorld = { world: report.world, player: about.player };
        const heroOf = select("hero", (report.heroes ?? []).map((hero) => [String(hero.slot), hero.name]), String(report.heroes?.[0]?.slot ?? ""));
        const newName = h("input", { name: "name", type: "text", maxlength: 20, placeholder: "A new name for the hero" });

        return h(
            "article",
            { class: "card", dataset: { report: report.id } },
            h("h3", {}, `${about.name || about.player}: ${REPORT_WHY[report.why] ?? report.why}`),
            h("p", { class: "muted small" }, `Reported by ${report.by.name || report.by.player} in ${shown.worlds?.[report.world] ?? report.world}, ${when(report.at)}.`),
            // (One the server opened itself, for play no person could manage: what it counted. access/anomalies.js)
            report.note ? h("p", { class: "small", "data-report-note": "" }, report.note) : null,
            report.lines.length
                ? h("ol", { class: "activity", "data-report-lines": "" }, report.lines.map((line) => h("li", {}, h("time", { datetime: line.at }, when(line.at)), ` ${line.name || line.from} (${line.channel}): ${line.text}`)))
                : h("p", { class: "muted small" }, "Nothing was said between them lately."),
            field("Why", reason),
            h(
                "div",
                { class: "actions" },
                h("span", { class: "row" }, muteFor, button("Mute", () => act("mute", { ...person, for: muteFor.value, ...said() }, `${about.name} can say nothing for ${MUTE_WORDS[muteFor.value]}.`))),
                button("Send out", () => act("kick", { ...(person ?? inWorld), ...said() }, "Sent out.")),
                h(
                    "span",
                    { class: "row" },
                    banFor,
                    button("Ban from this world", async () => {
                        if (await confirmIt({ title: `Ban ${about.name || about.player} from this world`, note: "They're sent out and can't come back into this world till the ban's over or lifted.", go: "Ban them" })) {
                            await act("ban", { ...inWorld, for: banFor.value, ...said() }, "Banned from the world.");
                        }
                    }, "danger"),
                    button("Ban from the server", async () => {
                        if (await confirmIt({ title: `Ban ${about.name || about.player} from the server`, note: "They're sent out of every world here and can't come into any till the ban's over or lifted.", go: "Ban them" })) {
                            await act("ban", { ...person, for: banFor.value, ...said() }, "Banned from the server.");
                        }
                    }, "danger"),
                ),
                button("Dismiss", () => act("dismiss", said(), "Dismissed.")),
                // (Kept past its twelve months, for what's reported as against the law: server/retention.js)
                holdButton(report),
            ),
            // (One of their heroes kept in this world given another name: they're sent out first)
            report.heroes?.length
                ? h(
                      "div",
                      { class: "row", "data-rename": "" },
                      heroOf,
                      newName,
                      button("Rename", async () => {
                          if (await confirmIt({ title: `Rename ${report.heroes.find((hero) => String(hero.slot) === heroOf.value)?.name}`, note: `They're sent out of the world and come back as ${newName.value.trim()}.`, go: "Rename them" })) {
                              await act("rename", { ...inWorld, slot: Number(heroOf.value), name: newName.value.trim(), ...said() }, `Renamed ${newName.value.trim()}.`);
                          }
                      }),
                  )
                : null,
            person ? null : h("p", { class: "muted small" }, "They came in by a key alone, so they can be sent out of this world or banned from it; a mute or a ban from the server needs a player's own identity."),
        );
    };

    const held = [
        ...shown.standing.flatMap((one) => [
            one.muted ? [`${one.name}: muted ${till(one.muted.until)}`, one.muted.why, () => act("unmute", { identity: one.id }, "Mute lifted.")] : null,
            one.banned ? [`${one.name}: banned from the server ${till(one.banned.until)}`, one.banned.why, () => act("unban", { identity: one.id }, "Ban lifted.")] : null,
        ]),
        ...shown.muted.map((mute) => [`${mute.name || mute.key}: muted in shouts and the area by reports`, `${mute.reports.length} reports`, () => act("dismiss", { report: mute.reports.at(-1) }, "Mute lifted.")]),
    ].filter(Boolean);

    $("#moderation").replaceChildren(
        status,
        panel(
            "Reports",
            h("p", { class: "muted" }, "What players in your public worlds have reported. Each shows what was said between the two. Whatever you do is kept in the audit log below."),
            waiting.length ? h("div", { "data-reports-waiting": "" }, waiting.map(reportCard)) : h("p", { class: "good", "data-reports-waiting": "" }, "No reports are waiting."),
            heldReports.length
                ? h("ul", { "data-reports-held": "" }, heldReports.map((report) => h("li", {}, `Held: ${report.about.name || report.about.player}, ${REPORT_WHY[report.why] ?? report.why}, ${when(report.at)} `, holdButton(report))))
                : null,
            shown.retention
                ? h("p", { class: shown.retention.fresh ? "muted small" : "warning small", "data-retention": "" }, shown.retention.ranAt ? `What's past its time was last let go of ${when(shown.retention.ranAt)}${shown.retention.error ? ` (it went wrong: ${shown.retention.error})` : ""}. Addresses, chat and crash reports are kept 30 days; reports and this log, 12 months.` : "What's past its time hasn't been let go of since the server started.")
                : null,
            button("Again", () => renderModeration()),
        ),
        panel(
            "Muted and banned",
            held.length
                ? h("ul", { "data-held": "" }, held.map(([words, why, lift]) => h("li", {}, `${words}${why ? ` (${why})` : ""} `, button("Lift", lift))))
                : h("p", { class: "muted", "data-held": "" }, "Nobody is."),
            h("p", { class: "muted small" }, "A ban from one world is lifted in that world's Players."),
        ),
        panel(
            "What's been done",
            shown.audit.length
                ? h("ol", { class: "activity", "data-audit": "" }, shown.audit.map((line) => h("li", {}, h("time", { datetime: line.at }, when(line.at)), ` ${AUDIT_WORDS[line.action] ?? line.action}: ${line.target.name || line.target.player || line.target.identity}${line.until ? `, till ${when(line.until)}` : ""}${line.reason ? `. ${line.reason}` : ""} (${line.by}${line.report ? `, report ${line.report}` : ""})`)))
                : h("p", { class: "muted", "data-audit": "" }, "Nothing yet."),
        ),
    );
}

async function renderActivity() {
    const { activity } = await call("GET", "/server/journal");
    const shown = $("#activityfrom")?.value ?? "";
    const from = h("select", { id: "activityfrom" }, h("option", { value: "" }, "Everything"), h("option", { value: "server", selected: shown === "server" }, "The server"), [...new Map(activity.filter((entry) => entry.world).map((entry) => [entry.world, entry.name]))].map(([id, name]) => h("option", { value: id, selected: shown === id }, name)));
    const list = (filter) =>
        h(
            "ol",
            { class: "activity" },
            activity.filter((entry) => !filter || (filter === "server" ? !entry.world : entry.world === filter)).map((entry) => h("li", {}, h("time", { datetime: entry.when }, when(entry.when)), h("span", { class: "who" }, entry.name), h("span", {}, entry.text))),
        );

    const holder = h("div", {}, list(shown));

    from.addEventListener("change", () => holder.replaceChildren(list(from.value)));
    $("#activity").replaceChildren(panel("What's happened", h("div", { class: "row" }, field("From", from), button("Again", () => renderActivity())), h("p", { class: "muted small" }, "Players coming in and leaving, keys, saves and backups, the admin's doings: newest first."), holder));
}

// ---- Server tests: the server's own suites (server/servertests.js), run here on its computer,
// each in a process of its own; what's going, and each result kept, to read and to copy out

const SERVER_VERDICT_WORDS = Object.freeze({ pass: "Passed", noted: "Noted", stopped: "Stopped", fail: "Failed", error: "Couldn't be played", "not-run": "Not run" });
const SERVER_VERDICT_CLASS = Object.freeze({ pass: "good", noted: "muted", stopped: "muted", fail: "warning bad", error: "warning bad" });

/** While a server test's going, its tab's asked for again this often (ms), to follow it. */
const SERVER_TESTS_EVERY = 4000;
let serverTestsTimer = null;

async function renderServerTests() {
    clearTimeout(serverTestsTimer);

    const { tests, pack, going, now, playersIn, results, kept } = await call("GET", "/server/servertests");
    const drill = await call("GET", "/server/restore-drill");
    const gates = await call("GET", "/server/gates");
    const critical = await call("GET", "/server/critical");
    const status = h("p", { class: "warning", role: "status" });
    const out = h("div", {});
    // (Copied; or, where the page isn't let, shown selected to copy by hand)
    const copy = async (text, done, into = out, say = status) => {
        const area = h("textarea", { class: "copy-out", readOnly: true, rows: 16 });

        area.value = text;
        into.replaceChildren(area);

        try {
            await navigator.clipboard.writeText(text);
            say.textContent = done;
        } catch {
            area.select();
            say.textContent = "Copying wasn't allowed here: it's selected below to copy yourself.";
        }
    };
    const minutes = (n) => (n >= 90 ? `about ${Math.round(n / 60)} hours` : `about ${n} min`);
    // (With players in, asked first: a test takes the processors their worlds are stepped with)
    const begin = async (body, title, about) => {
        if (playersIn) {
            const sure = await confirmIt({
                title: `${playersIn === 1 ? "A player is" : `${playersIn} players are`} in`,
                note: `${title} runs on this computer, in a process of its own, for ${about}. It takes processors and memory the worlds going here are stepped with: they'll be slower meanwhile, and the test's own numbers worse for sharing. Its result will say players were in. It's truest, and kindest, with nobody in.`,
                go: "Run it anyway",
            });

            if (!sure) {
                return;
            }
        }

        if (await doing(() => call("POST", "/server/servertests", { ...body, confirmed: Boolean(playersIn) }), { status })) {
            await renderServerTests();
        }
    };
    const groups = [...new Set(tests.map(({ group }) => group))];
    const labelOf = (id) => tests.find((test) => test.id === id)?.label ?? id;
    // (Capture Critical Testing Data: every run development's waiting on from here, by one button)
    // (Its own line for what's said of it, announced as the tab's status line is)
    const criticalStatus = h("p", { class: "warning", id: "criticalstatus", "aria-live": "polite" });
    const criticalOut = h("div", {});
    const lastOf = (id) => critical.last?.entries.find((one) => one.id === id) ?? null;
    const runCritical = async () => {
        if (critical.playersIn) {
            const sure = await confirmIt({
                title: `${critical.playersIn === 1 ? "A player is" : `${critical.playersIn} players are`} in`,
                note: `The critical tests run on this computer, each in a process of its own, for ${minutes(critical.minutes)} in all. They take processors and memory the worlds going here are stepped with: they'll be slower meanwhile, and the tests' own numbers worse for sharing. They're truest, and kindest, with nobody in.`,
                go: "Run them anyway",
            });

            if (!sure) {
                return;
            }
        }

        if (await doing(() => call("POST", "/server/critical", { confirmed: Boolean(critical.playersIn) }), { status: criticalStatus })) {
            await renderServerTests();
        }
    };

    $("#servertests").replaceChildren(
        h(
            "section",
            { class: "panel", id: "critical" },
            h("h2", {}, "Capture Critical Testing Data"),
            h("p", { class: "muted small" }, "The runs the game's development is waiting on from this computer. The list comes with each version of the server (server/criticaltests.js): development adds a run when it needs a real machine's numbers, and takes it out once they've been read. One click plays them all, one after another, each kept below or under Performance as if you'd run it there; then copy the data and paste it to whoever's waiting."),
            critical.going
                ? [
                      h("p", { class: "warning", id: "criticalgoing" }, `Going: ${critical.now.at} of ${critical.now.of}, ${critical.now.title}; ${duration(Date.now() - Date.parse(critical.now.started))} so far${critical.now.by ? `, asked by ${critical.now.by}` : ""}.${critical.now.stopping ? " Stopping." : ""}`),
                      h("div", { class: "row" }, button("Stop the critical tests", async () => (await doing(() => call("DELETE", "/server/critical/going"), { status: criticalStatus })) && renderServerTests())),
                  ]
                : critical.entries.length
                  ? [
                        h("p", {}, critical.playersIn ? `${critical.playersIn === 1 ? "A player is" : `${critical.playersIn} players are`} in now: you'll be asked before they start.` : "Nobody's in: a good time to run them."),
                        h("div", { class: "row" }, h("button", { type: "button", id: "runcritical", class: "primary", disabled: going || critical.testing, onClick: runCritical }, "Run Critical Tests"), h("span", { class: "muted small" }, `${critical.entries.length} run${critical.entries.length === 1 ? "" : "s"}, ${minutes(critical.minutes)} in all${going || critical.testing ? "; a test's going now: one at a time" : ""}`)),
                    ]
                  : [h("p", { id: "criticalnone" }, "Nothing's outstanding: development is waiting on no run from here.")],
            critical.entries.length
                ? h(
                      "div",
                      { class: "table", id: "criticalentries" },
                      h(
                          "table",
                          {},
                          h("thead", {}, h("tr", {}, ["Run", "About", "Last captured"].map((head) => h("th", {}, head)))),
                          h(
                              "tbody",
                              {},
                              critical.entries.map((entry) => {
                                  const done = critical.going ? critical.now.done.find((one) => one.id === entry.id) : lastOf(entry.id);
                                  const playing = critical.going && critical.now.entry === entry.id && !done;

                                  return h(
                                      "tr",
                                      { dataset: { critical: entry.id } },
                                      h("td", {}, entry.title, h("div", { class: "muted small" }, `Wanted: ${entry.wanted}`), h("div", { class: "muted small" }, `Why: ${entry.why}`)),
                                      h("td", { class: "muted small" }, `${minutes(entry.minutes)}; ${entry.kind === "test" ? "a server test" : "a performance run"}; waited on since ${entry.since}`),
                                      h("td", { class: playing ? "warning" : done ? (SERVER_VERDICT_CLASS[done.verdict] ?? "") : "muted" }, playing ? "Going now" : done ? (SERVER_VERDICT_WORDS[done.verdict] ?? done.verdict) : critical.going ? "To come" : "Not yet"),
                                  );
                              }),
                          ),
                      ),
                  )
                : [],
            critical.last
                ? [
                      h("p", { class: "muted small", id: "criticallast" }, `Last captured ${when(critical.last.started)}${critical.last.by ? ` by ${critical.last.by}` : ""}${critical.last.stopped ? ", stopped before its end" : ""}: ${critical.last.entries.map((one) => `${one.title} ${(SERVER_VERDICT_WORDS[one.verdict] ?? one.verdict).toLowerCase()}`).join("; ")}.`),
                      h("div", { class: "row" }, h("button", { type: "button", id: "copycritical", onClick: async () => copy((await call("GET", "/server/critical/report")).text, "Copied the critical data: paste it to whoever's waiting on it.", criticalOut, criticalStatus) }, "Copy the critical data")),
                  ]
                : [],
            criticalStatus,
            criticalOut,
        ),
        panel(
            "Server tests",
            h("p", { class: "muted small" }, `The server's own suites, run on this computer: each in a process of its own, never in the server's, one at a time. A soak starts a second, throwaway server in a folder of its own with pretend players; nothing of this server's worlds is touched. The newest ${kept} results are kept across restarts, each with its numbers, who was in meanwhile, and its whole text to copy out.`),
            going
                ? [
                      h("p", { class: "warning", id: "servertestgoing" }, `Going: ${now.label}${now.runs > 1 ? `, run ${now.run} of ${now.runs}` : ""}${now.title ? ` (${now.title})` : ""}, ${duration(Date.now() - Date.parse(now.started))} so far${now.by ? `, asked by ${now.by}` : ""}.${now.queue.length ? ` Then: ${now.queue.map(labelOf).join(", ")}.` : ""}`),
                      h("div", { class: "row" }, button(now.queue.length ? "Stop it, and those still to come" : "Stop", async () => (await doing(() => call("DELETE", "/server/servertests/going"), { status })) && renderServerTests())),
                  ]
                : [
                      h("p", {}, playersIn ? `${playersIn === 1 ? "A player is" : `${playersIn} players are`} in now: you'll be asked before a test starts.` : "Nobody's in: a good time to run them."),
                      h("div", { class: "row" }, button(`Run all in series (${pack.tests.length} tests, ${minutes(pack.minutes)})`, () => begin({ pack: true }, "The pack", minutes(pack.minutes)), "primary")),
                      h("p", { class: "muted small" }, `In series: ${pack.tests.map(labelOf).join(", ")}. The longer soaks are run by themselves.`),
                  ],
            status,
        ),
        ...groups.map((group) =>
            panel(
                group,
                h(
                    "div",
                    { class: "table", dataset: { group } },
                    h(
                        "table",
                        {},
                        h(
                            "tbody",
                            {},
                            tests
                                .filter((test) => test.group === group)
                                .map((test) =>
                                    h(
                                        "tr",
                                        { dataset: { test: test.id } },
                                        h("td", {}, test.label, h("div", { class: "muted small" }, test.about)),
                                        h("td", { class: "muted small" }, `${minutes(test.minutes)}${test.judged ? "" : "; noted, not judged"}`),
                                        h("td", {}, h("button", { type: "button", disabled: going || critical.going, onClick: () => begin({ test: test.id }, test.label, minutes(test.minutes)) }, "Run")),
                                    ),
                                ),
                        ),
                    ),
                ),
            ),
        ),
        panel(
            "The whole report",
            h("p", { class: "muted small" }, "Both gates with why each condition is or isn't met, the canary's count, the latest result of each test here and the newest performance runs, as one text: for whoever reads it for you and isn't at this computer. There's no key or secret in it."),
            h("div", { class: "row" }, h("button", { type: "button", id: "copyreport", onClick: async () => copy((await call("GET", "/server/report")).text, "Copied the whole report: paste it to whoever reads it.") }, "Copy the whole report")),
        ),
        gatePanel("a", gates.a, { again: renderServerTests, going, run: (id) => begin({ test: id }, labelOf(id), minutes(tests.find((test) => test.id === id)?.minutes ?? 0)) }),
        gatePanel("b", gates.b, { again: renderServerTests, going, run: (id) => begin({ test: id }, labelOf(id), minutes(tests.find((test) => test.id === id)?.minutes ?? 0)) }),
        restoreDrillPanel(drill, { status, again: renderServerTests }),
        panel(
            "Results",
            results.length
                ? [
                      h(
                          "div",
                          { class: "row" },
                          button("Again", () => renderServerTests()),
                          button("Copy the table", () => copy(serverResultsText(results), results.length === 1 ? "Copied the result's line." : `Copied all ${results.length} results' lines.`)),
                          h(
                              "button",
                              {
                                  type: "button",
                                  class: "danger",
                                  onClick: async () => {
                                      if (await confirmIt({ title: "Clear the server tests' results", note: "They're gone from the server for good: copy them first if they're wanted.", go: "Clear them" })) {
                                          if (await doing(() => call("DELETE", "/server/servertests"), { status, done: "Cleared." })) {
                                              await renderServerTests();
                                          }
                                      }
                                  },
                              },
                              "Clear",
                          ),
                      ),
                      h(
                          "div",
                          { class: "table", id: "servertestresults" },
                          h(
                              "table",
                              {},
                              h("thead", {}, h("tr", {}, ["Test", "", "When", "Players in", "Measured", ""].map((head) => h("th", {}, head)))),
                              h(
                                  "tbody",
                                  {},
                                  results.map((result) =>
                                      h(
                                          "tr",
                                          { dataset: { result: result.id, test: result.test } },
                                          h("td", {}, result.label, h("div", { class: "muted small" }, result.pack ? "in the pack" : "")),
                                          h("td", { class: SERVER_VERDICT_CLASS[result.verdict] ?? "" }, SERVER_VERDICT_WORDS[result.verdict] ?? result.verdict),
                                          h("td", {}, when(result.started), h("div", { class: "muted small" }, `took ${duration(result.took * 1000)}${result.by ? `, by ${result.by}` : ""}`)),
                                          h("td", {}, result.players.most ? `${result.players.most} at the most` : "Nobody", h("div", { class: "muted small" }, result.players.most ? `${result.players.before} before, ${result.players.after} after; live worlds' slowest step ${result.live.p99} ms` : "")),
                                          h("td", { class: "small" }, (result.numbers ?? []).slice(0, 8).map(([what, much]) => h("div", {}, `${what}: ${much}`)), (result.numbers ?? []).length > 8 ? h("div", { class: "muted" }, `and ${result.numbers.length - 8} more in its text`) : null),
                                          h("td", {}, button("Copy the result", async () => {
                                              const whole = await doing(() => call("GET", `/server/servertests/${result.id}`), { status });

                                              if (whole) {
                                                  await copy(whole.text, `Copied ${result.label}'s result: paste it to whoever reads it.`);
                                              }
                                          })),
                                      ),
                                  ),
                              ),
                          ),
                      ),
                      out,
                  ]
                : [h("p", { class: "muted" }, "None yet: no test has been run here."), out],
        ),
    );

    // (One going: followed, while this tab's the one shown)
    if (going || drill.going || critical.going) {
        serverTestsTimer = setTimeout(() => state.tab === "servertests" && renderServerTests().catch(() => {}), SERVER_TESTS_EVERY);
    }
}

// One of the plan's gates as the server can tell it (server/access/gate.js;
// generated/multiplayer_scaling_plan.md, the four gates): (a), the first replicated world, or (b),
// the cap past 8 on a public one (`which`). Each condition met or not, and why. One
// the server reads from a test of its own has that test's Run beside it; one only its keeper can
// know is said done here, or taken back. It opens nothing: the canary's opened by hand
function gatePanel(which, gate, { again, going, run }) {
    const status = h("p", { class: "warning", role: "status" });
    const say = async (id, done) => (await doing(() => call("POST", `/server/gates/${which}`, { id, done }), { status })) && again();
    const KINDS = { read: "Read by the server", build: "Held by the build", said: "Yours to say", waived: "Waived by the owner" };
    const first = which === "a";

    return panel(
        first ? "The first replicated world: gate (a)" : "More than 8 in a public world: gate (b)",
        h(
            "p",
            { class: "muted small" },
            first
                ? "What the plan asks before a replicated world opens to players: one world of 8, entered by key. The server reads what it can from its own tests and from what players' games have reported; the tests every release has passed hold some of it; the rest only you can know, and say here. Since 29 December 2026 every world here is played replicated unless the server's Settings say otherwise (How worlds here are played), with lockstep the backup: the list's kept to say what was shown before that, and what still holds."
                : "What the plan asks before a public, replicated world takes more than 8 players: 16 first. Read from how this server's set and kept, its tests and its performance runs; held by the build's tests; or yours to say. Meeting it raises nothing: the cap is raised a tier at a time by a release of the server, once you've signed this gate.",
        ),
        h("p", { id: `gate${which}`, class: gate.ready ? "good" : "warning" }, gate.ready ? `All ${gate.of} conditions are met.` : `${gate.met} of ${gate.of} conditions are met.`),
        facts(
            first
                ? [
                      ["How worlds here are played", { replicated: "Replicated, every one", each: "Each by its own setting", lockstep: "Lockstep, every one: the backup" }[gate.worldsPlayed] ?? String(gate.worldsPlayed)],
                      ["Replication, where each world's own setting counts", { off: "Off: every world's played in lockstep", dark: "Dark: views made and counted, never sent", on: "On: worlds set to replicated may be played" }[gate.replication] ?? String(gate.replication)],
                      ["New worlds", gate.newWorlds === "replicated" ? "Replicated" : "Lockstep"],
                      ["Replicated worlds here", String(gate.replicated)],
                  ]
                : [["The most a world here may take now", String(gate.cap)]],
        ),
        h(
            "div",
            { class: "table" },
            h(
                "table",
                { id: `gate${which}conditions`, class: "gateconditions" },
                h("thead", {}, h("tr", {}, ["", "Condition", "", ""].map((head) => h("th", {}, head)))),
                h(
                    "tbody",
                    {},
                    gate.conditions.map((one) =>
                        h(
                            "tr",
                            { dataset: { gate: one.id, met: String(one.met) } },
                            h("td", { class: one.met ? "good" : "warning" }, one.met ? "Met" : "Not yet"),
                            h("td", {}, one.what, h("div", { class: "muted small" }, one.why), !one.met && one.how ? h("div", { class: "muted small" }, one.how) : null),
                            h("td", { class: "muted small" }, KINDS[one.kind] ?? one.kind),
                            h(
                                "td",
                                {},
                                one.kind === "said" ? button(one.met ? "Take it back" : "Say it's done", () => say(one.id, !one.met)) : one.test ? h("button", { type: "button", disabled: going, onClick: () => run(one.test) }, "Run its test") : null,
                            ),
                        ),
                    ),
                ),
            ),
        ),
        status,
    );
}

// The restore drill (server/restoredrills.js; the scaling plan's 6C-7): when the backups were last
// proved to restore, how the last drill went, when the next is due, and one run now
function restoreDrillPanel(drill, { status, again }) {
    const { last, verified, days, going } = drill;
    const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

    return panel(
        "Restore drill",
        h("p", { class: "muted small" }, "Proof that the backups restore: each world's newest backup is restored into a scratch folder (never over the world), opened as the server opens a world, every hero it keeps read and brought in, and the world stepped 200 times. It reads the worlds and changes nothing, in a process of its own; about a minute."),
        h(
            "p",
            { id: "restoreverified", class: verified ? "good" : "warning" },
            verified ? `The backups were last proved to restore ${when(verified)}.` : last?.ok ? "No world here has a backup yet: there's been nothing to prove." : "The backups have never been proved to restore.",
        ),
        last
            ? h(
                  "p",
                  { id: "restorelast", class: last.ok ? "" : "warning bad" },
                  last.ok
                      ? `The last drill, ${when(last.at)}${last.by ? ` (${last.by === "itself" ? "by itself" : `asked by ${last.by}`})` : ""}: ${count(last.worlds, "world")} restored and stepped, ${last.checked} of ${count(last.heroes, "kept hero", "kept heroes")} read and brought in, in ${Math.round((last.took ?? 0) / 1000)} s.${last.unbacked ? ` ${count(last.unbacked, "world has", "worlds have")} never been backed up.` : ""}`
                      : `The last drill, ${when(last.at)}, failed: ${(last.failures ?? []).slice(0, 5).join(" ")}${(last.failures ?? []).length > 5 ? ` (and ${last.failures.length - 5} more: the server's journal has them)` : ""}`,
              )
            : null,
        h("p", { class: "muted small" }, days > 0 ? `It runs by itself every ${count(days, "day")}, at night${drill.next ? ` (next due ${when(drill.next)})` : ""}; an alert says if it fails, or if none has passed in eight days. "Prove the backups restore", in Settings.` : 'It never runs by itself ("Prove the backups restore", in Settings, is 0), and no alert says so.'),
        going
            ? h("p", { class: "warning" }, `A drill is going, since ${when(going.started)}.`)
            : h("div", { class: "row" }, button("Run a restore drill now", async () => {
                  if (await doing(() => call("POST", "/server/restore-drill"), { status })) {
                      status.textContent = "The drill's begun: this page says how it went in a minute or so.";
                      setTimeout(() => state.tab === "servertests" && again().catch(() => {}), 5000);
                  }
              })),
    );
}

// The results, a line each, as plain text (server/servertests.js resultsText's twin, for the page)
function serverResultsText(results) {
    return ["Pellagos server tests", "started\ttest\tverdict\ttook\tplayers in (before, most, after)\tnumbers", ...results.map((one) => [one.started, one.label, one.verdict, `${one.took} s`, `${one.players?.before ?? 0}, ${one.players?.most ?? 0}, ${one.players?.after ?? 0}`, (one.numbers ?? []).map(([what, much]) => `${what}: ${much}`).join("; ")].join("\t"))].join("\n");
}

// ---- Performance: the replicated-world soak (server/performance.js) run from here as asked for,
// followed while it goes, and each run's statistics read after: each minute's steps, where a
// step's time went, the steps that came late, what the views cost

const PERFORMANCE_VERDICT_WORDS = Object.freeze({ pass: "Nothing failed", fail: "Failed", stopped: "Stopped", error: "Couldn't be played" });
const PERFORMANCE_VERDICT_CLASS = Object.freeze({ pass: "good", fail: "warning bad", stopped: "muted", error: "warning bad" });

/** While a performance test's going, its tab's asked for again this often (ms), to follow it. */
const PERFORMANCE_EVERY = 4000;

/** What the page is showing of the performance tests: its timer, the run open (its id), and what's been chosen in the form (kept while the tab's drawn again). */
const PERF = { timer: null, open: null, chosen: null, following: false };

// A row of bars, one for each of `rows` ({ name, value, words, note }): its share of the most of them
function bars(rows, { id }) {
    const most = Math.max(1e-9, ...rows.map(({ value }) => value));

    return h(
        "div",
        { class: "bars", id },
        rows.map(({ name, value, words, note }) => {
            const fill = h("span", { class: "bar-fill" });

            // (Set as a property: the page's policy lets no style be written into its markup)
            fill.style.width = `${Math.max(0.5, (value / most) * 100).toFixed(1)}%`;

            return h("div", { class: "bar", dataset: { bar: name } }, h("span", { class: "bar-name" }, name), h("span", { class: "bar-track" }, fill), h("span", { class: "bar-much" }, words), note ? h("span", { class: "bar-note muted" }, note) : null);
        }),
    );
}

// A run's statistics, drawn (server/performance.js statisticsOf)
function performanceRun(run, { copy }) {
    const stats = run.statistics;
    const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
    const head = [
        h("p", { class: PERFORMANCE_VERDICT_CLASS[run.verdict] ?? "", id: "performanceverdict" }, `${PERFORMANCE_VERDICT_WORDS[run.verdict] ?? run.verdict}${run.error ? `: ${run.error}` : ""}. ${run.title}; ${when(run.started)}, took ${duration(run.took * 1000)}${run.by ? `, asked by ${run.by}` : ""}.`),
        h("p", { class: "muted small" }, `${run.machine}. Game ${run.version}. ${run.players.most ? `${count(run.players.most, "player was", "players were")} in this server's worlds at the most meanwhile: its numbers are worse for sharing the processors.` : "Nobody was in this server's worlds meanwhile."}`),
        h("div", { class: "row" }, button("Copy it as text", () => copy(run.text, "Copied the run: paste it to whoever reads it."))),
    ];

    if (!stats) {
        return panel("The run", head, h("p", { class: "muted" }, "It left no statistics: the soak writes them at its end."), run.said ? h("pre", { class: "said" }, run.said) : null);
    }

    const ms = (value, digits = 1) => (value === null || value === undefined ? "—" : `${value.toFixed(digits)} ms`);
    const minutes = stats.minutes;
    const end = Date.parse(run.started) + run.took * 1000;
    const series = (title, unit, values, limit) => chart({ title, unit, values, limit }, { step: 60000, end });
    const judged = stats.judged ?? {};
    const lateBy = Object.entries(stats.lateBy).sort((a, b) => b[1] - a[1]);
    // (A time in the world, as minutes and seconds)
    const clock = (at) => `${Math.floor(at / 60000)}:${String(Math.floor(at / 1000) % 60).padStart(2, "0")}`;

    return panel(
        "The run",
        head,
        stats.failures.length ? h("div", { class: "warning", id: "performancefailures" }, h("p", {}, `It failed on ${count(stats.failures.length, "thing")}:`), h("ul", {}, stats.failures.map((why) => h("li", {}, why)))) : null,
        facts([
            ["Steps", stats.step ? `${stats.step.count}; mean ${ms(stats.step.mean, 2)}` : "—"],
            ["A step, by how many were within it", stats.step ? `half ${ms(stats.step.p50)}, 90 in a hundred ${ms(stats.step.p90)}, 99 in a hundred ${ms(stats.step.p99)}` : "—"],
            ["The worst minute's 99th percentile", `${ms(judged.worstP99 ?? null)} (${count(judged.slowMinutes ?? 0, "minute")} over the budget)`],
            ["Pace kept", Number.isFinite(judged.pace) ? `${(judged.pace * 100).toFixed(1)}%${judged.dropped ? `; ${duration(judged.dropped)} let go of` : ""}` : "—"],
            ["Steps that came late", stats.late.length ? `${stats.late.length}${stats.late.length >= 32 ? " or more (the latest kept)" : ""}; the longest in them: ${lateBy.map(([pass, many]) => `${pass} (${many})`).join(", ")}` : "None"],
            ...(stats.views ? [["The views, a step", `${ms(stats.views.ms, 2)} on the world's thread${Number.isFinite(stats.views.apart) ? `, ${ms(stats.views.apart, 2)} on their own` : ""}`]] : []),
            ...(stats.viewers ? [["Sent to each player", `${bytes(Math.round(stats.viewers.bytesASecond ?? 0))} a second on the mean, the dearest ${bytes(Math.round(stats.viewers.most ?? 0))}; a frame within ${ms(stats.viewers.arrivals?.p99 ?? null, 0)} of the last 99 times in a hundred; ${count(stats.viewers.faults ?? 0, "fault")}`]] : []),
            ["The world's memory", minutes.some((one) => one.heap !== null) ? `${bytes(minutes.findLast((one) => one.heap !== null).heap)} at the end; ${bytes(Math.max(...minutes.map((one) => one.heap ?? 0)))} at the most` : "—"],
            ...(stats.loop ? [["The server's own loop, late", `${ms(stats.loop.mean, 2)} on the mean; ${ms(stats.loop.p99)} in its worst minute (99th percentile)`]] : []),
        ]),
        h("div", { class: "chart-group", id: "performanceminutes" }, h("h3", {}, "Each minute"), h("div", { class: "charts" }, [
            series("A step, 99th percentile", "ms", minutes.map((one) => one.p99), 50),
            series("A step, mean", "ms", minutes.map((one) => one.mean)),
            series("The world's thread, busy", "share", minutes.map((one) => one.busy)),
            series("In the battle", "count", minutes.map((one) => one.actors)),
            series("The world's memory", "bytes", minutes.map((one) => one.heap)),
            series("The server's memory", "bytes", minutes.map((one) => one.rss)),
        ])),
        h("div", { class: "chart-group" }, h("h3", {}, "Where a step's time went"), h("p", { class: "muted small" }, "Each pass of a step over the whole run, the dearest first: its seconds in all, and what one call of it cost."), bars(stats.passes.map((one) => ({ name: one.name, value: one.seconds, words: `${one.seconds.toFixed(one.seconds < 1 ? 2 : 1)} s`, note: `${(one.share * 100).toFixed(1)}%; ${one.each === null ? "—" : `${one.each.toFixed(3)} ms`} a call` })), { id: "performancepasses" })),
        stats.step
            ? h("div", { class: "chart-group" }, h("h3", {}, "How long steps took"), h("p", { class: "muted small" }, "How many steps ended within each length. The budget is 50 ms."), bars(stats.step.buckets.map(({ to, count: many }, k, all) => ({ name: to === null ? `over ${all[k - 1]?.to ?? 0} ms` : `to ${to} ms`, value: many, words: String(many), note: stats.step.count ? `${((many / stats.step.count) * 100).toFixed(many && many / stats.step.count < 0.001 ? 3 : 1)}%` : "" })).filter(({ value }, k, all) => value > 0 || all.slice(k).some((later) => later.value > 0)), { id: "performancesteps" }))
            : null,
        stats.late.length
            ? h(
                  "div",
                  { class: "chart-group" },
                  h("h3", {}, "The steps that came late"),
                  h("div", { class: "table", id: "performancelate" }, h("table", {}, h("thead", {}, h("tr", {}, ["At, in the world's time", "Took", "Its slowest passes"].map((head) => h("th", {}, head)))), h("tbody", {}, stats.late.map((one) => h("tr", {}, h("td", {}, one.at === null ? "—" : clock(one.at)), h("td", {}, ms(one.ms)), h("td", { class: "small" }, one.passes.map(([name, took]) => `${name} ${took} ms`).join(", "))))))),
              )
            : null,
        h("details", {}, h("summary", {}, "What it said"), h("pre", { class: "said" }, run.said || "(Nothing.)")),
    );
}

// What players' devices have sent of the game's own test runs (the debug overlay's Run Critical
// Tests and Device tests: app/devicetests.js; the server's storage/devicetests.js), by device
// with what each is (its topology) and what the runs came to; kept till they're cleared here
function clientRunsPanel({ results, devices, statistics, critical, file }, { copy, status }) {
    const number = (value, unit = "") => (Number.isFinite(value) ? `${Math.round(value * 100) / 100}${unit}` : "—");
    const spread = (of, unit = "") => (Number.isFinite(of?.median) ? `${number(of.median, unit)} (worst ${number(of.worst, unit)})` : "—");
    const built = (topology) => [topology?.gpu, topology?.cores ? `${topology.cores} cores` : null, topology?.memoryGB ? `${topology.memoryGB} GB` : null, topology?.texture ? `textures to ${topology.texture}` : null].filter(Boolean).join(", ") || "—";
    const seen = (topology) => [topology?.screen ? `screen ${topology.screen}${topology.ratio ? ` @${topology.ratio}` : ""}` : null, topology?.view ? `page ${topology.view}` : null, topology?.buffer ? `drawn ${topology.buffer}` : null, topology?.touch ? "touch" : null, topology?.installed ? "installed" : null].filter(Boolean).join(", ") || "—";
    const linked = (device) => [...device.connections, device.topology?.downlink ? `${device.topology.downlink} Mbit/s` : null, device.topology?.saveData ? "saving data" : null, ...device.netcodes].filter(Boolean).join(", ") || "—";

    return panel(
        "Client test runs",
        h(
            "p",
            { class: "muted small" },
            "What players' own devices measured and sent here: in the game, Debug mode's overlay has Run Critical Tests (Capture Critical Testing Data), which plays every run waited on from a real device in the world the player's in, and Device tests. Each result says what the device is (its system, browser, graphics card, screen and connection: the kind of device, never which one) and what the run came to. They're kept till they're cleared here",
            file ? [", as plain JSON in ", h("code", {}, file), "."] : ".",
        ),
        facts([
            ["Results kept", String(statistics.results)],
            ["Devices", String(statistics.devices)],
            ["Frame time, 95th percentile (ms)", spread(statistics.p95)],
            ["Round trip (ms)", spread(statistics.rtt)],
            ["Heard from the server (KB/s)", spread(statistics.kbIn)],
            ["Shadow: frames held to a copy", number(statistics.compared)],
            ["Shadow: differences", number(statistics.differences)],
        ]),
        critical.length
            ? h(
                  "div",
                  { class: "table", id: "clientcritical" },
                  h(
                      "table",
                      {},
                      h("thead", {}, h("tr", {}, ["Run waited on", "Since", "Come in", "Last"].map((head) => h("th", {}, head)))),
                      h(
                          "tbody",
                          {},
                          critical.map((entry) =>
                              h(
                                  "tr",
                                  { dataset: { critical: entry.id } },
                                  h("td", {}, entry.label, h("div", { class: "muted small" }, entry.wanted)),
                                  h("td", {}, entry.since),
                                  h("td", { class: entry.runs ? "good" : "muted" }, entry.runs ? `${entry.runs} from ${entry.devices} ${entry.devices === 1 ? "device" : "devices"}` : "None yet"),
                                  h("td", { class: VERDICT_CLASS[entry.last] ?? "" }, VERDICT_WORDS[entry.last] ?? "—"),
                              ),
                          ),
                      ),
                  ),
              )
            : h("p", { class: "muted" }, "No run's waited on from a device just now."),
        devices.length
            ? h(
                  "div",
                  { class: "table", id: "clientdevices" },
                  h(
                      "table",
                      {},
                      h("thead", {}, h("tr", {}, ["Device", "Built", "Seen", "Joined by", "Runs", "Frame p95 (ms)", "Round trip (ms)", "Heard (KB/s)", "Differences", ""].map((head) => h("th", {}, head)))),
                      h(
                          "tbody",
                          {},
                          devices.map((device) =>
                              h(
                                  "tr",
                                  { dataset: { device: device.device } },
                                  h("td", {}, device.device, h("div", { class: "muted small" }, [device.topology?.system, device.topology?.browser].filter(Boolean).join(", "))),
                                  h("td", {}, built(device.topology)),
                                  h("td", {}, seen(device.topology)),
                                  h("td", {}, linked(device)),
                                  h("td", {}, String(device.runs), h("div", { class: "muted small" }, [device.pass ? `${device.pass} passed` : null, device.noted ? `${device.noted} noted` : null, device.amber ? `${device.amber} amber` : null, device.fail ? `${device.fail} failed` : null].filter(Boolean).join(", "), h("br", {}), when(device.last))),
                                  h("td", {}, spread(device.p95)),
                                  h("td", {}, spread(device.rtt)),
                                  h("td", {}, spread(device.kbIn)),
                                  h("td", { class: device.differences ? "warning" : "" }, number(device.differences)),
                                  h("td", { class: "actions" }, button("Copy", () => copy(JSON.stringify(results.filter((each) => each.device === device.device), null, 2), "Copied that device's runs."))),
                              ),
                          ),
                      ),
                  ),
              )
            : h("p", { class: "muted" }, "None yet: no device has sent a run."),
        h(
            "div",
            { class: "row" },
            h("button", { type: "button", id: "clientcopy", disabled: !results.length, onClick: () => copy(JSON.stringify({ results }, null, 2), `Copied ${results.length === 1 ? "the result" : `all ${results.length} results`}.`) }, "Copy client runs"),
            h("button", { type: "button", id: "clientdownload", disabled: !results.length, onClick: () => doing(() => download("/server/tests/file"), { status, done: "Saved as a file." }) }, "Download client runs"),
            h(
                "button",
                {
                    type: "button",
                    id: "clientclear",
                    class: "danger",
                    disabled: !results.length,
                    onClick: async () => {
                        if (await confirmIt({ title: "Clear the client test runs", note: "Every result devices have sent is gone from the server for good (the Device tests tab's too: they're the same results). Copy or download them first if they're wanted.", go: "Clear them" })) {
                            if (await doing(() => call("DELETE", "/server/tests"), { status, done: "Cleared the client test runs." })) {
                                await renderPerformance();
                            }
                        }
                    },
                },
                "Clear client runs",
            ),
        ),
    );
}

async function renderPerformance() {
    clearTimeout(PERF.timer);

    const { limits, going, now, playersIn, testing, runs, kept } = await call("GET", "/server/performance");
    const client = await call("GET", "/server/tests");
    const status = h("p", { class: "warning", role: "status" });
    const out = h("div", {});
    const copy = async (text, done) => {
        const area = h("textarea", { class: "copy-out", readOnly: true, rows: 16 });

        area.value = text;
        out.replaceChildren(area);

        try {
            await navigator.clipboard.writeText(text);
            status.textContent = done;
        } catch {
            area.select();
            status.textContent = "Copying wasn't allowed here: it's selected below to copy yourself.";
        }
    };
    const chosen = (PERF.chosen ??= { players: limits.players.usual, minutes: limits.minutes.usual, fights: true, oneTown: false, feedThread: limits.feedThread ?? limits.feedThreads[0], feedPace: limits.feedPace ?? limits.feedPaces?.[0] ?? "frame" });
    const number = (name, { least, most }) => h("input", { type: "number", name, min: least, max: most, step: 1, value: chosen[name], required: true, onInput: (event) => (chosen[name] = event.target.valueAsNumber) });
    const tick = (name) => h("input", { type: "checkbox", name, checked: chosen[name], onChange: (event) => (chosen[name] = event.target.checked) });
    const begin = async () => {
        const options = { ...chosen };

        if (playersIn) {
            const sure = await confirmIt({
                title: `${playersIn === 1 ? "A player is" : `${playersIn} players are`} in`,
                note: "The soak runs on this computer, in a process of its own. It takes processors and memory the worlds going here are stepped with: they'll be slower meanwhile, and its own numbers worse for sharing. Its result will say players were in. It's truest, and kindest, with nobody in.",
                go: "Run it anyway",
            });

            if (!sure) {
                return;
            }
        }

        if (await doing(() => call("POST", "/server/performance", { options, confirmed: Boolean(playersIn) }), { status })) {
            await renderPerformance();
        }
    };
    const open = PERF.open && runs.some((run) => run.id === PERF.open) ? await call("GET", `/server/performance/${PERF.open}`).catch(() => null) : null;
    const elapsed = going ? Date.now() - Date.parse(now.started) : 0;

    $("#performance").replaceChildren(
        panel(
            "Performance testing",
            h("p", { class: "muted small" }, `The replicated-world soak, run on this computer as you ask for it: a second, throwaway server in a folder of its own, with pretend players each sent views of one world (the netcode for worlds of more than 8). Nothing of this server's worlds is touched. When it ends, its statistics are kept here: the newest ${kept} runs, across restarts.`),
            going
                ? [
                      h("p", { class: "warning", id: "performancegoing" }, `Going: ${now.title}; ${duration(elapsed)} so far of about ${duration((now.minutes + 1) * 60000)}${now.by ? `, asked by ${now.by}` : ""}.${now.stopping ? " Stopping…" : ""}`),
                      h("progress", { max: (now.minutes + 1) * 60000, value: Math.min(elapsed, (now.minutes + 1) * 60000) }),
                      now.lines.length ? h("pre", { class: "said", id: "performancelines" }, now.lines.join("\n")) : null,
                      h("div", { class: "row" }, button("Stop", async () => (await doing(() => call("DELETE", "/server/performance/going"), { status })) && renderPerformance())),
                  ]
                : [
                      h(
                          "form",
                          {
                              id: "performanceform",
                              class: "perf-form",
                              onSubmit: (event) => {
                                  event.preventDefault();
                                  begin();
                              },
                          },
                          h("label", {}, "Players", number("players", limits.players), h("span", { class: "muted small" }, `${limits.players.least} to ${limits.players.most}`)),
                          h("label", {}, "Minutes", number("minutes", limits.minutes), h("span", { class: "muted small" }, `${limits.minutes.least} to ${limits.minutes.most}; the first two aren't judged`)),
                          h("label", { class: "check" }, tick("fights"), "The players start fights (field battles among them)"),
                          h("label", { class: "check" }, tick("oneTown"), "Everyone in one town (the crowd at its thickest)"),
                          h(
                              "label",
                              {},
                              "The views are made",
                              h("select", { name: "feedThread", onChange: (event) => (chosen.feedThread = event.target.value) }, limits.feedThreads.map((where) => h("option", { value: where, selected: chosen.feedThread === where }, where === "own" ? "on a thread of their own (as shipped)" : "on the world's thread"))),
                          ),
                          h(
                              "label",
                              {},
                              "The war's news and who's come are told",
                              h("select", { name: "feedPace", onChange: (event) => (chosen.feedPace = event.target.value) }, (limits.feedPaces ?? ["frame"]).map((pace) => h("option", { value: pace, selected: chosen.feedPace === pace }, pace === "second" ? "no more than 8 KB a second each (as shipped)" : "as fast as each link takes them"))),
                          ),
                          h("div", { class: "row" }, h("button", { type: "submit", class: "primary", disabled: testing }, "Run the soak")),
                      ),
                      h("p", { class: testing ? "warning" : "muted small" }, testing ? "A server test is going: one test at a time." : playersIn ? `${playersIn === 1 ? "A player is" : `${playersIn} players are`} in now: you'll be asked before it starts.` : "Nobody's in: a good time to run it."),
                  ],
            status,
        ),
        panel(
            "Runs",
            runs.length
                ? [
                      h(
                          "div",
                          { class: "row" },
                          button("Again", () => renderPerformance()),
                          h(
                              "button",
                              {
                                  type: "button",
                                  class: "danger",
                                  onClick: async () => {
                                      if (await confirmIt({ title: "Clear the performance runs", note: "They're gone from the server for good: copy them first if they're wanted.", go: "Clear them" })) {
                                          if (await doing(() => call("DELETE", "/server/performance"), { status, done: "Cleared." })) {
                                              PERF.open = null;
                                              await renderPerformance();
                                          }
                                      }
                                  },
                              },
                              "Clear",
                          ),
                      ),
                      h(
                          "div",
                          { class: "table", id: "performanceruns" },
                          h(
                              "table",
                              {},
                              h("thead", {}, h("tr", {}, ["Run", "", "When", "A step", "Late", "Views", ""].map((head) => h("th", {}, head)))),
                              h(
                                  "tbody",
                                  {},
                                  runs.map((run) =>
                                      h(
                                          "tr",
                                          { dataset: { run: run.id }, "aria-selected": String(run.id === PERF.open) },
                                          h("td", {}, run.title),
                                          h("td", { class: PERFORMANCE_VERDICT_CLASS[run.verdict] ?? "" }, PERFORMANCE_VERDICT_WORDS[run.verdict] ?? run.verdict),
                                          h("td", {}, when(run.started), h("div", { class: "muted small" }, `took ${duration(run.took * 1000)}${run.players?.most ? `; ${run.players.most} in meanwhile` : ""}`)),
                                          h("td", { class: "small" }, run.measured ? [h("div", {}, `mean ${measured("ms", run.measured.mean)}`), h("div", {}, `99 in a hundred within ${measured("ms", run.measured.p99)}`), h("div", {}, `worst minute ${measured("ms", run.measured.worstP99)}`)] : "—"),
                                          h("td", {}, run.measured ? String(run.measured.late) : "—"),
                                          h("td", { class: "small" }, run.measured?.views === null || !run.measured ? "—" : `${run.measured.views.toFixed(2)} ms a step`),
                                          h("td", {}, button(run.id === PERF.open ? "Shown below" : "Show", () => {
                                              PERF.open = run.id;

                                              return doing(renderPerformance);
                                          })),
                                      ),
                                  ),
                              ),
                          ),
                      ),
                      out,
                  ]
                : [h("p", { class: "muted" }, "None yet: no run has ended here."), out],
        ),
        ...(open ? [performanceRun(open, { copy })] : []),
        clientRunsPanel(client, { copy, status }),
    );

    // (One going: followed, while this tab's the one shown; and the run that's just ended, shown)
    if (going) {
        PERF.following = true;
        PERF.timer = setTimeout(() => state.tab === "performance" && renderPerformance().catch(() => {}), PERFORMANCE_EVERY);
    } else if (PERF.following) {
        PERF.following = false;

        if (runs[0] && PERF.open !== runs[0].id) {
            PERF.open = runs[0].id;
            await renderPerformance();
        }
    }
}

// ---- Device tests: what players' devices made of the tests run from the game's debug overlay
// (app/devicetests.js; the server's storage/devicetests.js), by test and by device

const VERDICT_WORDS = Object.freeze({ pass: "Passed", noted: "Noted", amber: "Amber", fail: "Failed" });
const VERDICT_CLASS = Object.freeze({ pass: "good", noted: "muted", amber: "warning", fail: "warning" });

async function renderTests() {
    const { results, table, kept, senders } = await call("GET", "/server/tests");
    const status = h("p", { class: "warning", role: "status" });
    const out = h("div", {});
    const number = (value, unit = "") => (Number.isFinite(value) ? `${value}${unit}` : "—");
    const copy = async (text, done) => {
        out.replaceChildren();

        try {
            await navigator.clipboard.writeText(text);
            status.textContent = done;
        } catch {
            const area = h("textarea", { class: "copy-out", readOnly: true, rows: 12 });

            area.value = text;
            out.replaceChildren(area);
            area.select();
            status.textContent = "Copying wasn't allowed here: it's selected below to copy yourself.";
        }
    };
    // (A result's checks, each with what it came to and what it's held to)
    const checks = (result) =>
        h(
            "div",
            { class: "table", dataset: { result: result.id } },
            h("p", { class: "small" }, `${deviceTest(result.test)?.label ?? result.test} on ${result.device}, ${when(result.at)}${result.name ? `, sent by ${result.name}${result.role && result.role !== "player" ? ` (${result.role})` : ""}` : ""}${result.code ? `; code ${result.code}` : ""}`),
            h(
                "table",
                {},
                h("thead", {}, h("tr", {}, ["Check", "Measured", "Held to", ""].map((head) => h("th", {}, head)))),
                h(
                    "tbody",
                    {},
                    (result.checks ?? []).map((check) => h("tr", {}, h("td", {}, check.label), h("td", {}, number(check.value)), h("td", {}, check.limit), h("td", { class: VERDICT_CLASS[check.verdict] ?? "" }, VERDICT_WORDS[check.verdict] ?? check.verdict))),
                ),
            ),
        );
    const who = { off: "Nobody may send results now (Settings, deviceTests).", staff: "Sent by the server's admin and worlds' owners and moderators (Settings, deviceTests).", everyone: "Sent by any player in a world here (Settings, deviceTests)." }[senders] ?? "";

    $("#tests").replaceChildren(
        panel(
            "Device tests",
            h("p", { class: "muted small" }, `In the game, Debug mode's overlay has Device tests: each runs a measured test on that device (alone, in a crowd of scripted heroes, a long soak, or the world as it is), judges it against the targets, and sends its result here the next time the player's in a world on this server. The newest ${kept} are kept, for the whole server. A device is told by its kind and screen alone. ${who}`),
            h(
                "div",
                { class: "row" },
                button("Again", () => renderTests()),
                h("button", { type: "button", class: "primary", disabled: !results.length, onClick: () => copy(JSON.stringify({ results }, null, 2), results.length === 1 ? "Copied the result." : `Copied all ${results.length} results.`) }, "Copy all"),
                h(
                    "button",
                    {
                        type: "button",
                        class: "danger",
                        disabled: !results.length,
                        onClick: async () => {
                            if (await confirmIt({ title: "Clear the device tests' results", note: "They're gone from the server for good: copy them first if they're wanted.", go: "Clear them" })) {
                                if (await doing(() => call("DELETE", "/server/tests"), { status, done: "Cleared." })) {
                                    await renderTests();
                                }
                            }
                        },
                    },
                    "Clear",
                ),
            ),
            results.length ? null : h("p", { class: "muted" }, "None yet: no device has sent a test's result."),
            status,
        ),
        ...table.map((test) =>
            panel(
                `${test.group}: ${test.label}`,
                h("p", { class: "muted small" }, test.about),
                h(
                    "div",
                    { class: "table", dataset: { test: test.test } },
                    h(
                        "table",
                        {},
                        h("thead", {}, h("tr", {}, ["Device", "Runs", "Last", "Frame p95 (ms)", "Draw calls", "Memory (MB)", "Heat", ""].map((head) => h("th", {}, head)))),
                        h(
                            "tbody",
                            {},
                            test.devices.map((device) =>
                                h(
                                    "tr",
                                    { dataset: { device: device.device } },
                                    h("td", {}, device.device, h("div", { class: "muted small" }, device.last?.quality ? `last drawn at ${device.last.quality}` : "")),
                                    h("td", {}, String(device.runs), h("div", { class: "muted small" }, [device.pass ? `${device.pass} passed` : null, device.amber ? `${device.amber} amber` : null, device.fail ? `${device.fail} failed` : null, device.noted ? `${device.noted} noted` : null].filter(Boolean).join(", "))),
                                    h("td", { class: VERDICT_CLASS[device.last?.verdict] ?? "" }, VERDICT_WORDS[device.last?.verdict] ?? "—", h("div", { class: "muted small" }, when(device.last?.at))),
                                    h("td", {}, number(device.p95.median), h("div", { class: "muted small" }, `worst ${number(device.p95.worst)}`)),
                                    h("td", {}, number(device.calls.median), h("div", { class: "muted small" }, `most ${number(device.calls.worst)}`)),
                                    h("td", {}, number(device.heldMB.median), h("div", { class: "muted small" }, `most ${number(device.heldMB.worst)}`)),
                                    h("td", {}, number(device.heat.median, "x"), h("div", { class: "muted small" }, `worst ${number(device.heat.worst, "x")}`)),
                                    h(
                                        "td",
                                        { class: "actions" },
                                        button("Checks", () => {
                                            status.textContent = "";
                                            out.replaceChildren(checks(device.last));
                                            out.scrollIntoView({ block: "nearest" });
                                        }),
                                        button("Copy", () => copy(JSON.stringify(results.filter((each) => each.test === test.test && each.device === device.device), null, 2), "Copied.")),
                                    ),
                                ),
                            ),
                        ),
                    ),
                ),
            ),
        ),
        out,
    );
}

// ---- How it's keeping up

async function renderHealth() {
    const health = await call("GET", "/server/health");
    const ms = (value) => (value === null || value === undefined ? "—" : `${value.toFixed(1)} ms`);
    // (Each world's last late steps, the latest first: a step whose passes took longer than a
    // step of the world's time, with the passes that took most of it and what it made for itself)
    const lates = health.worlds.flatMap((world) => (world.late ?? []).map((late) => ({ world, late }))).sort((a, b) => b.late.when - a.late.when);
    const partsOf = (late) =>
        Object.entries(late.passes)
            .slice(0, 3)
            .map(([name, spent]) => `${name} ${spent.toFixed(1)}`)
            .join(", ");
    const madeOf = ({ chunks, tiles, floors }) => [chunks ? `${chunks} of ground` : "", tiles ? `${tiles} navigation tiles` : "", floors ? `${floors} of floors` : ""].filter(Boolean).join(", ") || "—";

    $("#health").replaceChildren(
        panel(
            health.health === "ok" ? "All's well" : "Slow",
            h("p", { class: health.health === "ok" ? "good" : "bad" }, health.health === "ok" ? "Every world going is keeping up." : "A world's steps are falling behind (its slowest 1% take over 50 ms): fewer worlds at once, or fewer players, would help."),
            health.worlds.length
                ? h(
                      "div",
                      { class: "table" },
                      h(
                          "table",
                          {},
                          h("thead", {}, h("tr", {}, ["World", "Now", "Players", "Step (mean)", "Slowest 1%", "Worst", "Whole tick, slowest 1%", "Worst", "Pace", "Memory", "Its save"].map((head) => h("th", {}, head)))),
                          h(
                              "tbody",
                              {},
                              health.worlds.map((world) =>
                                  h(
                                      "tr",
                                      {},
                                      h("td", {}, world.name),
                                      h("td", {}, LIFE_WORDS[world.life] ?? world.life),
                                      h("td", {}, `${world.players}${world.present !== world.players ? ` (${world.present} present)` : ""}`),
                                      h("td", {}, ms(world.steps?.mean)),
                                      h("td", { class: world.slow ? "bad" : "" }, ms(world.steps?.p99)),
                                      h("td", {}, ms(world.steps?.worst)),
                                      h("td", { class: (world.ticks?.p99 ?? 0) > 50 ? "bad" : "" }, ms(world.ticks?.p99)),
                                      h("td", {}, ms(world.ticks?.worst)),
                                      h("td", { class: (world.pace ?? 1) < 0.99 ? "bad" : "" }, `${Math.round((world.pace ?? 1) * 100)}%`),
                                      h("td", {}, bytes(world.memory ? world.memory.heap + world.memory.external : null)),
                                      h("td", {}, bytes(world.save)),
                                  ),
                              ),
                          ),
                      ),
                  )
                : h("p", { class: "muted" }, "No world's going: every one is set aside, using nothing."),
        ),
        ...(lates.length
            ? [
                  panel(
                      "Late steps",
                      h("p", { class: "muted small" }, "The last steps that took longer than a step of a world's time (50 ms), newest first: each with the passes that took most of it (ms) and what ground it had to make for itself."),
                      h(
                          "div",
                          { class: "table" },
                          h(
                              "table",
                              { id: "late-steps" },
                              h("thead", {}, h("tr", {}, ["When", "World", "Step", "Its longest passes", "Made in it"].map((head) => h("th", {}, head)))),
                              h(
                                  "tbody",
                                  {},
                                  lates.map(({ world, late }) => h("tr", {}, h("td", {}, new Date(late.when).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" })), h("td", {}, world.name), h("td", { class: "bad" }, ms(late.ms)), h("td", {}, partsOf(late)), h("td", {}, madeOf(late.made)))),
                              ),
                          ),
                      ),
                  ),
              ]
            : []),
        panel(
            "The server and its computer",
            facts([
                ["The server's memory", `${bytes(health.server.rss)} (its own heap ${bytes(health.server.heap)})`],
                ["The computer's memory", `${bytes(health.machine.memory)}, ${bytes(health.machine.free)} free`],
                ["Its load", health.machine.load.map((load) => load.toFixed(2)).join(", ") + ` (over 1, 5 and 15 minutes; ${health.machine.cores} cores)`],
                ["Up for", duration(health.server.uptime)],
                ...(health.storing ? [["Storage", storingWords(health.storing)]] : []),
            ]),
            ...(health.storing?.latest?.length
                ? [
                      h("p", { class: "bad small", id: "store-mismatches" }, "The latest reads where the database and the files disagreed (the files' answer is what was used):"),
                      h("ul", { class: "small" }, health.storing.latest.slice(0, 5).map((one) => h("li", {}, `${new Date(one.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}, world ${one.world}, ${one.part}: ${one.what}`))),
                  ]
                : []),
        ),
        ...(await call("GET", "/server/clients").then((clients) => [clientsPanel(clients), crashesPanel(clients)], () => [])),
        charts(),
    );
}

// How worlds are kept, where the database is kept beside the files (server/storage/store.js; the
// plan's 6D-2): how many reads of the two were compared, and how many disagreed
function storingWords(storing) {
    if (storing.failed) {
        return `Files alone: the database couldn't be opened (${storing.failed})`;
    }

    const how = storing.mode === "sqlite" ? "The database's answers, the files still written" : "Files, with the database beside them";

    return `${how}: ${storing.reads.toLocaleString()} reads compared, ${storing.mismatched ? `${storing.mismatched.toLocaleString()} disagreed (${storing.lately} in the last day)` : "none disagreed"}`;
}

// How the game runs for players, from their games' beacons (server/beacons.js; the plan's 6A-7):
// counted together since the server started, by the kind of device, with nothing of who sent any
const MEMORY_WORDS = Object.freeze({ under256: "Under 256 MB", under512: "256 to 512 MB", under1024: "512 MB to 1 GB", over1024: "Over 1 GB", unknown: "Not told (Safari tells no page)" });
const DEVICE_WORDS = Object.freeze({ phone: "Phones", tablet: "Tablets", desktop: "Computers" });

function clientsPanel(clients) {
    if (!clients) {
        return "";
    }

    const ms = (value) => (value === null || value === undefined ? "—" : `${value.toFixed(1)} ms`);
    const table = (id, heads, rows) => h("div", { class: "table" }, h("table", { id }, h("thead", {}, h("tr", {}, heads.map((head) => h("th", {}, head)))), h("tbody", {}, rows.map((row) => h("tr", {}, row.map((cell) => h("td", {}, cell)))))));

    return panel(
        "Players' games",
        h(
            "p",
            { class: "muted small", "data-clients-on": String(clients.on) },
            clients.on
                ? `A player's game tells this server once a minute how it's running: ${clients.beacons.toLocaleString()} beacons since the server started. They're counted together; nothing is kept of who sent one, and a game with Send crash reports turned off sends none.`
                : "Off. Turn on “Take a beacon a minute from players' games” in Settings to see how the game runs for players: frame times, memory, round trip and errors, counted together with nothing kept of who sent one.",
        ),
        ...(clients.devices.length
            ? [
                  table(
                      "client-devices",
                      ["Device", "Beacons", "Frame time (typical)", "Its slowest 5%", "Its slowest 1%", "Under 20 frames a second", "Round trip"],
                      clients.devices.map((one) => [DEVICE_WORDS[one.device] ?? one.device, one.beacons.toLocaleString(), ms(one.frame.p50), ms(one.frame.p95), ms(one.frame.p99), one.slow === null ? "—" : `${Math.round(one.slow * 100)}% of games`, ms(one.rtt)]),
                  ),
                  h("p", { class: "muted small" }, "Each time is the one half of games did as well as or better. “Under 20 frames a second” is the share of games whose slowest 5% of frames took over 50 ms."),
                  table("client-memory", ["The page's memory", "Beacons"], clients.memory.map((one) => [MEMORY_WORDS[one.bucket] ?? one.bucket, one.beacons.toLocaleString()])),
                  table("client-errors", ["Build", "Beacons", "Errors caught"], clients.errors.map((one) => [one.build, one.beacons.toLocaleString(), one.errors.toLocaleString()])),
              ]
            : []),
    );
}

// Every world's crash reports together, counted by the build that fell over (each world's own are under its Crash reports)
function crashesPanel(clients) {
    if (!clients) {
        return "";
    }

    const { crashes } = clients;
    const when = (at) => (at ? new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");

    return panel(
        "Crash reports, all worlds",
        crashes.count
            ? h(
                  "div",
                  { class: "table" },
                  h(
                      "table",
                      { id: "crash-builds" },
                      h("thead", {}, h("tr", {}, ["Build", "Reports", "Worlds", "Latest"].map((head) => h("th", {}, head)))),
                      h("tbody", {}, crashes.builds.map((one) => h("tr", {}, h("td", {}, one.build), h("td", {}, String(one.count)), h("td", {}, String(one.worlds)), h("td", {}, when(one.latest))))),
                  ),
              )
            : h("p", { class: "muted", id: "crash-builds-none" }, "None: no game has fallen over in a world here and sent one."),
        crashes.count ? h("p", { class: "muted small" }, `The latest: ${crashes.latest.slice(0, 5).map((one) => `${one.worldName} (${when(one.received)})`).join(", ")}. Each world keeps its own under Crash reports.`) : "",
    );
}

// ---- How it's been keeping up: the last day or week, charted

/** The charts: which span's shown, when it was last asked for (they're asked for again every `every` ms, not with the rest of Health), and where they're drawn. */
const CHARTS = { span: "day", every: 60000, asked: 0, node: null };

const SVG = "http://www.w3.org/2000/svg";

function svg(tag, attributes = {}, ...children) {
    const node = document.createElementNS(SVG, tag);

    for (const [key, value] of Object.entries(attributes)) {
        node.setAttribute(key, String(value));
    }

    node.append(...children);

    return node;
}

// A charted value in words, by its unit
function measured(unit, value) {
    if (value === null || value === undefined) {
        return "—";
    }

    return unit === "ms" ? `${value < 10 ? value.toFixed(1) : Math.round(value)} ms` : unit === "bytes" ? bytes(Math.round(value)) : unit === "share" ? `${Math.round(value * 100)}%` : String(Math.round(value));
}

// The top of a chart's scale: a round number at or over the most it shows (a share's is the whole)
function scaleOf(unit, most) {
    if (unit === "share") {
        return 1;
    }

    const size = 10 ** Math.floor(Math.log10(Math.max(most, 1e-9)));

    return [1, 2, 5, 10].map((times) => times * size).find((top) => top >= most) ?? most;
}

/**
 * One thing over the span, drawn: its line (broken where nothing was measured), the line it's
 * judged against if it has one, what it is now and the most it's been; under the pointer, what
 * it was then.
 */
function chart(one, { step, end }) {
    const W = 320;
    const H = 80;
    const { values, unit, limit } = one;
    const known = values.filter((value) => value !== null);
    const latest = values.at(-1);
    const most = Math.max(...known);
    const top = scaleOf(unit, Math.max(most, limit ?? 0));
    const x = (k) => ((k + 0.5) / values.length) * W;
    const y = (value) => H - 1 - (Math.min(value, top) / top) * (H - 6);
    let path = "";
    let drawing = false;

    values.forEach((value, k) => {
        if (value === null) {
            drawing = false;

            return;
        }

        // (A point with a gap either side is drawn as a short stroke, so it's seen)
        const alone = !drawing && (values[k + 1] ?? null) === null;

        path += alone ? `M${(x(k) - 0.6).toFixed(1)} ${y(value).toFixed(1)}h1.2` : `${drawing ? "L" : "M"}${x(k).toFixed(1)} ${y(value).toFixed(1)}`;
        drawing = true;
    });

    const timeOf = (k) => new Date(end - (values.length - k) * step).toLocaleString(undefined, step >= 600000 ? { weekday: "short", hour: "2-digit", minute: "2-digit" } : { hour: "2-digit", minute: "2-digit" });
    const summary = `now ${measured(unit, latest)}, at most ${measured(unit, most)}`;
    const now = h("span", { class: "chart-now" }, measured(unit, latest));
    const hair = h("div", { class: "chart-hair", hidden: true });
    const plot = h(
        "div",
        { class: "chart-plot" },
        svg(
            "svg",
            { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true" },
            svg("line", { class: "chart-base", x1: 0, x2: W, y1: H - 0.5, y2: H - 0.5 }),
            ...(limit ? [svg("line", { class: "chart-limit", x1: 0, x2: W, y1: y(limit), y2: y(limit) })] : []),
            svg("path", { class: "chart-line", d: path }),
        ),
        hair,
    );

    // (Under the pointer or a finger: when, and what it was then; the nearest measured point within a few)
    const point = (event) => {
        const box = plot.getBoundingClientRect();
        const at = Math.max(0, Math.min(values.length - 1, Math.floor(((event.clientX - box.left) / box.width) * values.length)));
        const near = [0, -1, 1, -2, 2].map((by) => at + by).find((k) => (values[k] ?? null) !== null) ?? at;

        hair.hidden = false;
        hair.style.left = `${((near + 0.5) / values.length) * 100}%`;
        now.textContent = `${timeOf(near)}: ${measured(unit, values[near])}`;
    };
    const leave = () => {
        hair.hidden = true;
        now.textContent = measured(unit, latest);
    };

    plot.addEventListener("pointermove", point);
    plot.addEventListener("pointerdown", point);
    plot.addEventListener("pointerleave", leave);

    return h(
        "figure",
        { class: "chart", role: "group", "aria-label": `${one.title}${one.name ? `, ${one.name}` : ""}: ${summary}` },
        h("figcaption", {}, h("span", {}, one.title), now),
        plot,
        h("p", { class: "chart-foot muted" }, h("span", {}, `Up to ${measured(unit, top)}${limit ? `; the dashed line is ${measured(unit, limit)}` : ""}`), h("span", {}, `At most ${measured(unit, most)}`)),
    );
}

// The charts drawn again from what the server keeps: the server's own, then each world's
async function drawCharts() {
    const history = await call("GET", `/server/history/${CHARTS.span}`);
    const worlds = [...new Map(history.series.filter((one) => one.world).map((one) => [one.world, one.name])).entries()];
    const group = (title, series) => h("div", { class: "chart-group" }, h("h3", {}, title), h("div", { class: "charts" }, series.map((one) => chart(one, history))));
    const choose = (span, label) =>
        h(
            "button",
            {
                type: "button",
                class: "quiet",
                "aria-pressed": String(CHARTS.span === span),
                onClick: () => {
                    CHARTS.span = span;
                    doing(drawCharts);
                },
            },
            label,
        );

    CHARTS.asked = Date.now();
    CHARTS.node.replaceChildren(
        h("h2", {}, CHARTS.span === "week" ? "The last week" : "The last day"),
        h("div", { class: "row" }, choose("day", "Day"), choose("week", "Week")),
        h("p", { class: "muted small" }, `A point every ${Math.round(history.step / 60000)} minutes: the worst of them for what's judged by its worst (the slowest steps, memory), the mean for the rest. A gap is when nothing was measured: the server stopped, or a world set aside. Kept on the server across restarts.`),
        history.series.length
            ? h("div", {}, group("The server", history.series.filter((one) => !one.world)), worlds.map(([id, name]) => group(name, history.series.filter((one) => one.world === id))))
            : h("p", { class: "muted" }, "Nothing's been measured yet: the first points come ten seconds after the server starts."),
    );
}

// The charts under Health: kept as they are while Health's shown again, and drawn again every so often
function charts() {
    CHARTS.node ??= h("section", { class: "panel" });

    if (Date.now() - CHARTS.asked >= CHARTS.every) {
        CHARTS.asked = Date.now();
        drawCharts().catch((error) => say(error.message, { bad: true }));
    }

    return CHARTS.node;
}

// ---- The sections

const RENDER = { overview: renderOverview, worlds: renderWorlds, new: async () => {}, settings: renderSettings, moderation: renderModeration, activity: renderActivity, health: renderHealth, tests: renderTests, servertests: renderServerTests, performance: renderPerformance };

// (Shown again every so often, while they're on screen: not the forms)
const LIVE = new Set(["overview", "worlds", "health"]);

async function show(tab) {
    state.tab = tab;

    for (const item of document.querySelectorAll("[data-tab]")) {
        item.setAttribute("aria-current", item.dataset.tab === tab ? "page" : "false");
    }

    for (const section of document.querySelectorAll("main > .tab")) {
        section.hidden = section.id !== tab;
    }

    await doing(() => RENDER[tab]());
}

function refresh() {
    clearInterval(state.timer);
    state.timer = setInterval(() => {
        // (Nor while a form on it's open: what's been typed or chosen there kept)
        if (document.hidden || $("#world").open || $("#confirm").open || $("#shown").open || !LIVE.has(state.tab) || document.querySelector(`#${state.tab} details[open]`)) {
            return;
        }

        RENDER[state.tab]().catch((error) => say(error.message, { bad: true }));
    }, REFRESH);
}

// From the Wi-Fi: the admin key asked for, and traded for a session
function signIn(why = "") {
    $("#tabs").hidden = true;

    for (const section of document.querySelectorAll("main > .tab")) {
        section.hidden = true;
    }

    $("#signin").hidden = false;
    $("#signinstatus").textContent = why;
    $("#who").textContent = "From the Wi-Fi";
    $("#signinkey").focus();
}

async function open() {
    try {
        state.server = await call("GET", "/server");
    } catch (error) {
        if (error.error === "csrf") {
            say("The server's been started again since this page was opened: reload it.", { bad: true });

            return;
        }

        if ([401, 403].includes(error.status)) {
            state.session = null;
            sessions.set(null);
            signIn(error.error === "home" ? error.message : "");

            return;
        }

        say(error.message, { bad: true });

        return;
    }

    const { overview } = state.server;

    $("#signin").hidden = true;
    $("#tabs").hidden = false;
    showWho(overview);
    say("");
    setUpNewWorld();

    // (Following an update when it loaded again: on the page it was on)
    const update = followed.get();

    await show(update && Date.now() < update.until ? update.tab : state.tab);
    refresh();
    await followOn();
}

// Who's being managed, at the top: the server's name (as it is now), its version, and from where
function showWho(overview) {
    $("#who").textContent = `${overview.name} · version ${overview.version} · ${overview.mac ? "on this computer" : "from the Wi-Fi"}`;
}

function start() {
    for (const tab of document.querySelectorAll("[data-tab]")) {
        tab.addEventListener("click", () => show(tab.dataset.tab));
    }

    for (const tab of document.querySelectorAll("[data-world-tab]")) {
        tab.addEventListener("click", () => {
            state.worldTab = tab.dataset.worldTab;
            renderWorld();
        });
    }

    $("#worldclose").addEventListener("click", () => {
        $("#world").close();
        renderWorlds().catch(() => {});
    });
    $("#shownclose").addEventListener("click", () => $("#shown").close());

    $("#signin").addEventListener("submit", async (event) => {
        event.preventDefault();

        const key = $("#signinkey").value.trim().toUpperCase();
        const answer = await doing(() => call("POST", "/server/session", {}, { key }), { status: $("#signinstatus") });

        if (answer?.session) {
            state.session = answer.session;
            sessions.set(answer.session);
            $("#signinkey").value = "";
            await open();
        }
    });

    // (A copy of the page somewhere else, GitHub Pages say, is no server's)
    if (location.hostname.endsWith("github.io")) {
        say("This page is a world server's own: open it from the server, at localhost:8481 on its computer, or /admin at its address on the Wi-Fi.", { bad: true });

        return;
    }

    state.session = sessions.get();
    open();
}

start();

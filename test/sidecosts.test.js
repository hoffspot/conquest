// A crowd's side-costs (generated/multiplayer_scaling_plan.md 5-9; docs/GAME.md *A crowd's
// side-costs*): the effects and sounds of players in crowds who are no one to the player thinned
// by how far off they are, no more effects at once than the quality has (client/js/app/
// sidecosts.js); the ground darkened under the nearest, past the room there is (world/
// contacts.js: test/land.test.js too); and how the game keeps whoever's someone to the player in
// full (app/game.js). The last voices kept for them: test/audio.test.js
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import * as THREE from "three";
import { SIDE, SideCosts, sideKept, sideShare } from "../client/js/app/sidecosts.js";
import { VOICES } from "../client/js/audio/sound.js";
import { CONTACT, ContactShadows } from "../client/js/world/contacts.js";
import { QUALITY } from "../client/js/world/view.js";

const game = readFileSync(new URL("../client/js/app/game.js", import.meta.url), "utf8");

describe("the share kept by distance (sidecosts.js sideShare, sideKept)", () => {
    it("is all of them near, none far, and evenly fewer between", () => {
        assert.equal(sideShare(0), 1);
        assert.equal(sideShare(SIDE.near), 1);
        assert.equal(sideShare(SIDE.far), 0);
        assert.equal(sideShare(500), 0);
        assert.equal(sideShare((SIDE.near + SIDE.far) / 2), 0.5);

        for (let away = 0; away < 60; away++) {
            assert.ok(sideShare(away + 1) <= sideShare(away), `${away} m`);
        }

        assert.ok(SIDE.near >= 8 && SIDE.far > SIDE.near * 2);
    });

    it("keeps that share of the turns, spread evenly and the same every time: never by chance", () => {
        const kept = (away, turns = 100) => Array.from({ length: turns }, (_, turn) => sideKept(away, turn)).filter(Boolean).length;

        assert.equal(kept(5), 100);
        assert.equal(kept(SIDE.far + 1), 0);

        for (const share of [0.25, 0.5, 0.75]) {
            const away = SIDE.near + (1 - share) * (SIDE.far - SIDE.near);

            assert.ok(Math.abs(kept(away) - share * 100) <= 2, `${kept(away)} of 100 at ${share}`);
            // (Of any ten in a row, about the share: no long runs kept or left out)
            for (let from = 0; from < 90; from++) {
                const ten = Array.from({ length: 10 }, (_, k) => sideKept(away, from + k)).filter(Boolean).length;

                assert.ok(Math.abs(ten - share * 10) <= 2, `${ten} of ten from ${from} at ${share}`);
            }

            assert.equal(kept(away), kept(away));
        }
    });
});

describe("the effects and sounds of players in crowds counted (sidecosts.js SideCosts)", () => {
    it("shows no more effects at once than the most, each for as long as it lasts and its landing", () => {
        const costs = new SideCosts();
        let shown = 0;

        // (A hundred casting at once beside the player: the most, and no more)
        for (let k = 0; k < 100; k++) {
            shown += costs.shown(1000, 3, 6, 2000) ? 1 : 0;
        }

        assert.equal(shown, 6);
        assert.equal(costs.live(1000), 6);
        assert.deepEqual(costs.told, { shown: 6, thinned: 94, heard: 0, hushed: 0 });

        // (Still showing till they've landed; then room again)
        assert.equal(costs.shown(1000 + 2000 + SIDE.lingers - 1, 3, 6, 2000), false);
        assert.equal(costs.live(1000 + 2000 + SIDE.lingers), 0);
        assert.equal(costs.shown(1000 + 2000 + SIDE.lingers, 3, 6, 2000), true);
        assert.equal(SIDE.most, 8);
    });

    it("thins them by distance too, with room: none far off, a share between", () => {
        const costs = new SideCosts();
        const far = Array.from({ length: 50 }, () => costs.shown(0, SIDE.far + 5, 1000)).filter(Boolean).length;
        const mid = Array.from({ length: 100 }, () => costs.shown(0, (SIDE.near + SIDE.far) / 2, 1000)).filter(Boolean).length;
        const near = Array.from({ length: 50 }, () => costs.shown(0, 2, 1000)).filter(Boolean).length;

        assert.equal(far, 0);
        assert.ok(Math.abs(mid - 50) <= 2, `${mid} of 100 halfway`);
        assert.equal(near, 50);
    });

    it("hushes their sounds the same by distance, counted apart from the effects", () => {
        const costs = new SideCosts();

        assert.equal(Array.from({ length: 20 }, () => costs.heard(4)).filter(Boolean).length, 20);
        assert.equal(Array.from({ length: 20 }, () => costs.heard(SIDE.far)).filter(Boolean).length, 0);
        assert.deepEqual(costs.told, { shown: 0, thinned: 0, heard: 20, hushed: 20 });
        // (A third of the voices kept from them, for the player's own, their party's and their target's)
        assert.equal(SIDE.voices, 8);
        assert.ok(SIDE.voices < VOICES && SIDE.voices >= VOICES / 4);
    });
});

describe("the quality's caps (world/view.js QUALITY)", () => {
    it("are fewer effects and fewer shadowed on Low: a hundred casters' effects within 40 draw calls", () => {
        assert.deepEqual([QUALITY.low.crowdEffects, QUALITY.medium.crowdEffects, QUALITY.high.crowdEffects], [6, 8, 12]);
        assert.deepEqual([QUALITY.low.contacts, QUALITY.medium.contacts, QUALITY.high.contacts], [48, 96, CONTACT.most]);
        // (A cast's effects are six meshes at the most as it's cast and lands, world/spellfx.js,
        // and all their sparks two draws: Low's six casts under 40)
        assert.ok(QUALITY.low.crowdEffects * 6 + 2 <= 40);
    });
});

describe("the ground darkened under the nearest, past the room (world/contacts.js)", () => {
    const places = (mesh) => Array.from({ length: mesh.count }, (_, k) => {
        const matrix = new THREE.Matrix4();

        mesh.getMatrixAt(k, matrix);

        return new THREE.Vector3().setFromMatrixPosition(matrix).x;
    });

    it("keeps the nearest to the player with more listed than the quality has, whoever was listed first", () => {
        const contacts = new ContactShadows();

        contacts.begin({ x: 100, z: 0 }, 48);

        // (Two hundred in a row, the player at its hundredth: listed from the far end)
        for (let k = 0; k < 200; k++) {
            contacts.add(k, 0, 0, 1.8);
        }

        contacts.end();
        assert.equal(contacts.mesh.count, 48);

        const xs = places(contacts.mesh);

        assert.ok(xs.every((x) => Math.abs(x - 100) <= 24), `${Math.min(...xs)} to ${Math.max(...xs)}`);
        assert.ok(xs.includes(100) && xs.includes(77) && xs.includes(123));

        // (Never more than it has room for, whatever's asked: 128)
        contacts.begin({ x: 0, z: 0 }, 5000);

        for (let k = 0; k < 300; k++) {
            contacts.add(k, 0, 0, 1.8);
        }

        contacts.end();
        assert.equal(contacts.mesh.count, CONTACT.most);
        assert.equal(Math.max(...places(contacts.mesh)), CONTACT.most - 1);
        contacts.dispose();
    });

    it("with room for all, lists them as they came; with no one to be near, the first listed", () => {
        const contacts = new ContactShadows();

        contacts.begin({ x: 50, z: 0 }, 48);
        [9, 3, 70].forEach((x) => contacts.add(x, 0, 0, 1.8));
        contacts.end();
        assert.deepEqual(places(contacts.mesh), [9, 3, 70]);

        contacts.begin(null, 2);
        [9, 3, 70].forEach((x) => contacts.add(x, 0, 0, 1.8));
        contacts.end();
        assert.deepEqual(places(contacts.mesh), [9, 3]);

        // (One hardly seen is not listed at all: it takes no one's place)
        contacts.begin({ x: 0, z: 0 }, 2);
        contacts.add(0, 0, 0, 1.8, 0.001);
        contacts.add(5, 0, 0, 1.8);
        contacts.add(6, 0, 0, 1.8);
        contacts.end();
        assert.deepEqual(places(contacts.mesh), [5, 6]);
        contacts.dispose();
    });
});

describe("how the game keeps whoever's someone to the player in full (app/game.js)", () => {
    const body = (name) => {
        const from = game.indexOf(`\n    ${name}(`);

        assert.ok(from > 0, name);

        return game.slice(from, game.indexOf("\n    }\n", from));
    };

    it("thins only another player drawn in a crowd who's no one to the player, acting on no one who is", () => {
        const aside = body("#aside");

        assert.match(aside, /actor\.kind !== "player" \|\| id === this\.me \|\| !\(this\.avatars\.get\(id\) instanceof CrowdAvatar\)/);
        assert.match(aside, /each\.id === this\.me \|\| standingOf\(this\.viewer, each\) < STANDING\.rest/);
        assert.match(aside, /someone\(actor\) \|\| someone\(other === null \? null : this\.battle\.actor\(other\)\) \? null : Math\.hypot/);
        // (Anyone else: shown, and heard, as ever)
        assert.match(body("#sideShown"), /return away === null \|\| this\.sideCosts\.shown\(performance\.now\(\), away, this\.view\.quality\.crowdEffects \?\? SIDE\.most, lasts\)/);
        assert.match(body("#sideHeard"), /if \(away === null\) \{\n\s+return play\(\);/);
        assert.match(body("#sideHeard"), /this\.sideCosts\.heard\(away\) \? this\.sound\.sparing\(SIDE\.voices, play\) : null/);
    });

    it("thins a cast's effects and its sounds together, its landing as its casting was; a heal's and a swing's too", () => {
        const cast = body("#castSeen");
        const landed = body("#spellLanded");

        assert.match(cast, /const aside = this\.#aside\(event\.id, event\.target\);\n\s+const shown = this\.#sideShown\(aside, event\.castTime\);/);
        assert.match(cast, /if \(shown && battle\.actor\(event\.id\)\?\.map === this\.mapId\) \{/);
        assert.match(cast, /this\.#sideHeard\(aside, \(\) => this\.sound\?\.cast\(/);
        assert.match(landed, /this\.#sideHeard\(aside, \(\) => this\.sound\?\.landed\(event\.spell, target\.object\.position\)\)/);
        assert.match(landed, /if \(aside !== null && cast === false\) \{\n\s+this\.spellFx\.stop\(event\.id\);\n\n\s+return;/);
        assert.match(game, /if \(this\.#sideShown\(this\.#aside\(event\.id\)\)\) \{\n\s+effects\.heal\(/);
        assert.match(game, /this\.#sideHeard\(this\.#aside\(event\.id, event\.target \?\? null\), \(\) => this\.sound\?\.attack\(/);
    });

    it("darkens the ground under the nearest the player, players in their crowds among them", () => {
        assert.match(game, /this\.contacts\?\.begin\(this\.avatars\.get\(this\.me\)\?\.object\.position \?\? null, this\.view\.quality\.contacts \?\? CONTACT\.most\);/);
        assert.match(body("#grounded"), /avatar instanceof CrowdAvatar && actor\.kind === "player" && avatar\.object\.visible && this\.crowds\?\.made\(avatar\.key\)/);
    });
});

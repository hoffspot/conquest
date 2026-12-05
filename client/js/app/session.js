// Everything the game needs that the loading screen waits for: the 3D view, the character kit,
// and a way to start a game in a world. (This module brings in Three.js, so main.js imports it
// only once the loader has downloaded everything.)

import { Sound } from "../audio/sound.js";
import { loadCharacterKit } from "../characters/kit.js";
import { Host, OWN } from "../core/host.js";
import { buildWorld } from "../core/overworld.js";
import { asRemote } from "../core/remote.js";
import { t } from "../core/words.js";
import { readKtx2With } from "../world/art/engine/models.js";
import { View } from "../world/view.js";
import { ASSETS } from "./assets.js";
import { filesOf } from "./catalog.js";
import { Game } from "./game.js";
import { Plans } from "./plans.js";

export { fetchModelsWith } from "../beasts/model.js";
export { readModelsFrom } from "../world/art/engine/models.js";
export { detectQuality, QUALITY } from "../world/view.js";

// The catalog's entry for the Basis Universal transcoder, which models' KTX2 textures are read with
// (client/models/assets.json)
const TRANSCODER = "basis-transcoder";

/**
 * Set up the view, the sound (on or off: `sound`, with `volumes` { effects, environment, music })
 * and load the character kit. `fetch` fetches files (the loader's copies); `onProgress(label, long)`
 * hears each step (`long`: one that takes most of the wait).
 */
export async function createSession({ canvas, quality, sound = true, volumes, fetch = globalThis.fetch.bind(globalThis), onProgress = () => {} }) {
    onProgress(t`Starting the 3D view`);

    const view = new View(canvas, { quality, far: true });

    // (Each model's, scene's and kit's pictures let go of off the page once the graphics card has
    // them: world/release.js releaseCompressed)
    readKtx2With(view.renderer, filesOf(ASSETS, TRANSCODER, document.baseURI), { release: true });

    onProgress(t`Unpacking the body and mapping its skin`, true);

    // (Its skin atlas worked out, and the skins of those built a step at a time painted, off the
    // page's thread: characters/skins.js. The title needn't wait for it: making a character or
    // playing does, `kit.ready`)
    const kit = await loadCharacterKit({ textureSize: view.quality.skin, fetch, elsewhere: true });

    const audio = new Sound({ enabled: sound, volumes });

    // The music and sounds are made while the game loads (and after: nothing waits for them).
    // With Sound off, nothing's made or downloaded till it's turned on (Sound.prepare)
    audio.prepare();

    return { view, kit, sound: audio };
}

// The worlds' plans: each laid out off the page's thread, and kept between visits (app/plans.js)
const plans = new Plans();

/**
 * Start getting the plan of the world of `seed` ready, as soon as the seed's known: laid out in a
 * worker (or read back from an earlier visit) while the page does what else it has to. createGame
 * and createJoinedGame wait for it, asked for ahead or not.
 */
export function planAhead(seed = 1) {
    plans.of(seed).catch(() => {});
}

/**
 * A new game in the world of `seed` (the whole world, laid out from its plan, with the town set
 * in where one of the hero's people starts), for a hero: { name, shape, look, weapon, race } (and what's kept of it: its
 * talks and what it's found, and what it's grown into and carries, and who hears of them; the
 * world's war and legends as they were kept, and who hears of them; who opens the world map,
 * and who's told when the party shows them somewhere on it; where they've pinned on it and the markers they've put
 * on it, and who hears of those; where they were and how, when the game last stopped; the last
 * messages they were told, and who hears of them; and what they've been told once and needn't
 * be again, and who hears of that). Resolves with the game, once the world's plan is ready: laid
 * out off the page's thread (app/plans.js), so the page isn't held still for it, the rest of the
 * world built here.
 */
export async function createGame({ view, kit, sound, hud, hero, seed = 1, talks, onTalk, explored, onExplore, onWorldMap, onPing, war, onWar, legends = null, progress, onProgress, standing, onStanding, followers, roll = [], onFollowers, wheels, onWheels, pin, onPin, markers = [], onMarkers = () => {}, place = null, vitals = null, messages = [], onMessages = () => {}, told = [], onTold = () => {} }) {
    const world = buildWorld({ seed, race: hero.race ?? "human", plan: await plans.of(seed) });

    return new Game({ view, kit, sound, world, hero, hud, talks, onTalk, explored, onExplore, onWorldMap, onPing, war, onWar, legends, progress, onProgress, standing, onStanding, followers, roll, onFollowers, wheels, onWheels, pin, onPin, markers, onMarkers, place, vitals, messages, onMessages, told, onTold });
}

/**
 * A game joined to a world someone else hosts (docs/WAR.md M11), from their welcome (core/netplay.js
 * Joining's: the world's seed and whose people's town it's set in, and a snapshot of it): the world
 * made again from its seed, the host's copy of it restored, and played on as `joining` hears the
 * host play it. The rest as createGame (what's kept of the character, and who hears of it; its
 * plan laid out off the page's thread: what the host says meanwhile waits in `joining`, as it
 * does while the world's built).
 */
export async function createJoinedGame({ view, kit, sound, hud, hero, welcome, joining, talks, onTalk, onWorldMap, onPing, progress, onProgress, standing, onStanding, followers, onFollowers, wheels, onWheels = () => {}, messages = [], onMessages = () => {}, told = [], onTold = () => {}, kept = false }) {
    const { seed = 1, race } = welcome;
    const world = buildWorld({ seed, race, plan: await plans.of(seed) });
    // (A replicated world's welcome has no world in it (`mode`: "view", core/viewing.js; the
    // scaling plan's 3-21): its link's given a Host that plays nothing, which it keeps as the
    // world's frames say, and the game's made once its hero's in it)
    const viewed = welcome.mode === "view";
    const host = viewed ? new Host(world, { populate: false }) : Host.restore(world, welcome.snapshot);

    if (viewed) {
        joining.attach(host, welcome);
        await joining.started;
    } else {
        joining.attach(host);
    }

    const own = host.players.get(welcome.id)?.own ?? {};

    // What's their own of their hero, not the world's (core/host.js OWN), that the world keeps with
    // them, as it last kept them, and told it as it changes: their pin and markers on its map; and
    // if their hero's the world's (`kept`: a world server's that keeps its heroes), their wheels,
    // Action Bar, messages and what they've been told once too (never kept there yet: as this
    // device had them). Else those are a character of this device's, as the device has them
    const keeps = kept ? OWN.keys : ["pin", "markers"];
    const mine = (key, device) => (keeps.includes(key) ? (own[key] ?? device) : device);
    const tell = (key, then = () => {}) => (value) => {
        if (keeps.includes(key)) {
            joining.own({ [key]: value });
        }

        then(value);
    };

    if (kept && own.wheels === undefined && wheels) {
        joining.own({ wheels });
    }

    // (Their hero as the world has them: in a world server's world that keeps heroes, the world's,
    // not the device's. The game's link to the world is `joining`, through the link seam alone:
    // core/remote.js)
    return new Game({ view, kit, sound, world, hero: host.players.get(welcome.id)?.hero ?? hero, hud, host, me: welcome.id, viewed, remote: asRemote(joining), talks, onTalk, onWorldMap, onPing, progress, onProgress, standing, onStanding, followers, onFollowers, wheels: mine("wheels", wheels), onWheels: tell("wheels", onWheels), pin: mine("pin", null), onPin: tell("pin"), markers: mine("markers", []), onMarkers: tell("markers"), messages: mine("messages", messages), onMessages: tell("messages", onMessages), told: mine("told", told), onTold: tell("told", onTold) });
}

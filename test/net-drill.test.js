// The network drill (scripts/net-drill.js): players on the game's own netcode, coming in as the
// game does, over links that do what a phone's do. Its link's faults tried by themselves here, how
// a game's link is found to be dead, and the two scenarios that would have caught what reached a
// player's phone on 1 January 2027; every scenario, each way a world's played, is CI's (the
// net-drill jobs: .github/workflows/ci.yml).
import assert from "node:assert/strict";
import net from "node:net";
import { describe, it } from "node:test";
import { RelayLink } from "../client/js/app/together.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { NETCODES, netDrill, putBack, randomOf, SCENARIOS, Wire } from "../scripts/net-drill.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A server that says back what it's told, a Wire to it, and something on the far end of that
async function echoed(options) {
    const ends = new Map();
    const server = net.createServer((socket) => {
        ends.set(socket.remotePort, socket);
        socket.on("data", (chunk) => socket.write(chunk));
        socket.on("error", () => {});
    });

    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

    const wire = new Wire(server.address().port, { ...options, random: randomOf(1), socketOf: (port) => ends.get(port) });

    await wire.open();

    const far = net.connect(wire.port, "127.0.0.1");
    const heard = { text: "", closed: false };

    far.on("data", (chunk) => (heard.text += chunk));
    far.on("close", () => (heard.closed = true));
    far.on("error", () => {});

    return {
        wire,
        far,
        heard,
        ends,
        async close() {
            far.destroy();
            await wire.close();
            await new Promise((resolve) => server.close(resolve));
        },
    };
}

describe("a player's own way to the server, and what can befall it (scripts/net-drill.js Wire)", () => {
    it("keeps what goes through it back, each way, in its order", async () => {
        const { far, heard, close } = await echoed({ delay: 60, jitter: 40 });
        const began = performance.now();

        for (let k = 0; k < 20; k++) {
            far.write(`${k},`);
        }

        while (heard.text.length < 50) {
            await wait(5);
        }

        assert.equal(heard.text, Array.from({ length: 20 }, (_, k) => `${k},`).join(""));
        assert.ok(performance.now() - began > 40, "not at once");
        await close();
    });

    it("held, has what the server writes wait in the server's own socket, however little; let go, it all comes", async () => {
        const { wire, far, heard, ends, close } = await echoed({ delay: 5, jitter: 0 });

        far.write("a");
        await wait(100);
        wire.hold();
        [...ends.values()][0].write("bc");
        await wait(100);
        assert.equal(heard.text, "a");
        assert.equal([...ends.values()][0].writableLength, 2, "waiting, far short of what a socket's own word of it takes");
        wire.hold(false);
        await wait(100);
        assert.equal(heard.text, "abc");
        await close();
    });

    it("dead, carries nothing and tells neither end; cut, tells both", async () => {
        const dead = await echoed({ delay: 1, jitter: 0 });

        dead.far.write("a");
        await wait(80);
        dead.wire.deaden();
        dead.far.write("b");
        await wait(150);
        assert.deepEqual([dead.heard.text, dead.heard.closed], ["a", false]);
        await dead.close();

        const cut = await echoed({ delay: 1, jitter: 0 });

        cut.far.write("a");
        await wait(80);
        cut.wire.cut();
        await wait(80);
        assert.equal(cut.heard.closed, true);
        await cut.close();
    });
});

describe("a game's link that dies without a word (app/together.js RelayLink)", () => {
    // A socket that takes what it's given and never says anything
    const silent = () => Object.assign(new EventTarget(), { readyState: WebSocket.OPEN, sent: [], send(text) { this.sent.push(text); }, close() {} });
    const timing = { ping: 20, patience: 60, woken: 30, first: 5000, most: 5000, jitter: 0, within: 45000 };
    const hear = ({ socket }, text) => socket.dispatchEvent(Object.assign(new Event("message"), { data: text }));
    const linked = (protocol) => {
        const socket = silent();
        const link = new RelayLink(socket, "ws://127.0.0.1:9/play", timing, protocol);
        const lost = [];

        link.onLost = () => lost.push(true);

        return { socket, link, lost };
    };

    it("to a world server is found dead though it died before it had answered a thing; an older relay's, that answers nothing, isn't judged", async () => {
        const [server, relay] = [linked(["pellagos.play"]), linked(undefined)];
        const given = [server.link.enter("world", "session"), relay.link.join("ABCD")];

        // (Each given its place, which is when a link begins to be asked after)
        hear(server, "entered p1 token");
        hear(relay, "joined p1 token");
        await Promise.all(given);
        await wait(300);
        assert.deepEqual([server.lost.length, relay.lost.length], [1, 0]);
        server.link.close();
        relay.link.close();
    });

    it("is asked after at once as its page is shown again, from its first moment", async () => {
        const server = linked(["pellagos.play"]);
        const { socket, link, lost } = server;
        const given = link.enter("world", "session");

        hear(server, "entered p1 token");
        await given;
        link.woke();
        assert.equal(socket.sent.at(-1), "ping");
        await wait(200);
        assert.equal(lost.length, 1);
        link.close();
    });
});

describe("the network drill (scripts/net-drill.js)", () => {
    it("has every scenario say what it's about, and plays each way a world can be", async () => {
        assert.ok(Object.values(SCENARIOS).every(({ about, play }) => about.length > 20 && typeof play === "function"));
        assert.deepEqual(Object.values(NETCODES).map(({ netcode, feedThread }) => [netcode, feedThread]), [["replicated", "own"], ["replicated", "world"], ["lockstep", "own"]]);
        await assert.rejects(netDrill({ only: ["nothing"] }), /nothing/);
    });

    it("passes the two that reached a player's phone: first into a world no one's in, and held up a moment now and then", async () => {
        const report = await netDrill({ only: ["first", "holds"], ways: ["replicated"], log: () => {} });

        assert.deepEqual(report.failures, []);
        assert.equal(report.runs.length, 2);
        assert.ok(report.runs.every(({ players }) => players[0].loads.length === 1 && players[0].answered > 0));
    });
});

describe("who's back where they stood (scripts/net-drill.js putBack)", () => {
    // (A spot by a wall in the drill's own world, its square partly the wall's: CI's run of 1
    // January 2027 stopped there by chance, and its player was rightly put on the clear square by it)
    const world = buildWorld({ seed: 3, race: "human" });
    const wall = [4395.75, 5202.42];
    const open = [4393.8, 5202.7];

    it("is where they stood, or the middle of the clear square by it when that's partly a wall's", () => {
        assert.ok(putBack(world, open, open));
        assert.ok(putBack(world, open, [4393.5, 5202.5]));
        assert.ok(putBack(world, wall, [4394.5, 5201.5]));
    });

    it("is the next clear one when someone else stands there, and nowhere else", () => {
        assert.ok(putBack(world, open, [4392.5, 5201.5], [[4393.6, 5202.6]]));
        assert.ok(!putBack(world, open, [4392.5, 5201.5]), "no one in the way");
        assert.ok(!putBack(world, wall, [4393.5, 5200.5]), "further than the clear square");
        assert.ok(!putBack(world, wall, [4300.5, 5201.5]));
        assert.ok(!putBack(world, wall, null));
    });
});

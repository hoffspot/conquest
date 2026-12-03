// The trading soak (scripts/trade-soak.js; generated/multiplayer_scaling_plan.md 6D-4): players
// who only trade, on a world server whose process is killed dead and started again. Its verdict
// (judgeTrades), its words, its place among the server's tests, and a short one played whole.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { judgeTrades, TRADE_SOAK, tradeSoak, tradeWords } from "../scripts/trade-soak.js";
import { numbersOf, serverTest, SERVER_PACK } from "../server/servertests.js";
import { sqliteAvailable } from "../server/storage/sqlite.js";

describe("a trading soak's verdict (scripts/trade-soak.js judgeTrades)", () => {
    const options = { players: 4, kills: 2, every: 6 };
    const well = { options, kills: 2, trades: 40, undone: 12, asked: 41, lost: [], checks: [{ when: "After kill 1", gold: 40, heroes: 2 }, { when: "After kill 2", gold: 80, heroes: 4 }, { when: "At the end", gold: 80, heroes: 4 }] };

    it("passes one whose kept heroes always had what they were made with between them, all of them there at the end", () => {
        assert.deepEqual(TRADE_SOAK, { players: 4, kills: 6, every: 20, start: 20, welcome: 30000, had: 5000, back: 90000, up: 60000, ping: 1000 });
        assert.deepEqual(judgeTrades(well), []);
        assert.match(tradeWords({ ...well, failures: [] }), /4 players traded .* killed 2 times: 41 trades made, 40 of them in the ledger at the end, 12 put back[\s\S]*80 gold, 4 heroes[\s\S]*Passed: nothing had twice, nothing lost, everyone back every time\./);
    });

    it("fails gold had twice, gold lost, a hero too many or too few, a player who couldn't come back, and a soak that traded nothing", () => {
        const with_ = (changes) => judgeTrades({ ...well, ...changes });
        const end = (gold, heroes) => [...well.checks.slice(0, 2), { when: "At the end", gold, heroes }];

        assert.match(with_({ checks: [{ when: "After kill 1", gold: 81, heroes: 4 }, ...well.checks.slice(1)] })[0], /^After kill 1: 4 heroes had 81 gold between them, not 80\.$/);
        assert.match(with_({ checks: end(79, 4) }).join("\n"), /At the end: 4 heroes had 79 gold between them, not 80\.\nAt the end 4 heroes had 79 gold: 4 should have 80\./);
        assert.match(with_({ checks: end(160, 8) }).join("\n"), /At the end: 8 heroes kept, of 4 players\.\nAt the end 8 heroes had 160 gold: 4 should have 80\./);
        assert.deepEqual(with_({ checks: end(60, 3) }), ["At the end 3 heroes had 60 gold: 4 should have 80."]);
        assert.deepEqual(with_({ checks: [] }), ["At the end 0 heroes had 0 gold: 4 should have 80."]);
        assert.deepEqual(with_({ trades: 2 }), ["Only 2 trades were kept: too few to have tried anything."]);
        assert.deepEqual(with_({ lost: ["Trader B couldn't come back after kill 2."] }), ["Trader B couldn't come back after kill 2."]);
        assert.match(tradeWords({ ...well, failures: ["Trader B couldn't come back after kill 2."] }), /FAILED:\n {2}Trader B couldn't come back after kill 2\./);
    });

    it("is one of the server's tests, played by itself, its numbers read from its report", () => {
        const test = serverTest("trade-soak");

        assert.deepEqual([test.group, test.judged, test.runs[0].script, test.runs[0].kind, test.runs[0].args], ["Restart", true, "trade-soak.js", "trade", ["--players", 4, "--kills", 6, "--every", 20]]);
        assert.ok(!SERVER_PACK.includes("trade-soak"), "(it kills a server of its own: asked for by name)");
        assert.deepEqual(numbersOf("trade", { ...well, failures: [] }), [
            ["Players", "4"],
            ["The server killed", "2 times"],
            ["Trades made", "41"],
            ["Trades in the ledger at the end", "40"],
            ["Put back with the world, as it was opened from a save", "12"],
            ["Gold kept at the end", "80 between 4 heroes"],
            ["Failures", "0"],
        ]);
        assert.deepEqual(numbersOf("trade", { options: null }).map(([, said]) => said).filter((said) => said.includes("?")).length, 7);
    });
});

describe("the trading soak, small (scripts/trade-soak.js; the plan's 6D-4)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    it("trades through two kills of the server's process: everyone back each time, trades kept and some put back, and the gold exact every time it was dead and at the end", { timeout: 240000 }, async () => {
        const said = [];
        const report = await tradeSoak({ players: 4, kills: 2, every: 6, log: (line) => said.push(line) });

        assert.deepEqual(report.failures, [], said.join("\n"));
        assert.equal(report.ok, true);
        assert.deepEqual(report.checks.map(({ when }) => when), ["After kill 1", "After kill 2", "At the end"]);
        assert.deepEqual(report.checks.at(-1), { when: "At the end", gold: 80, heroes: 4 });
        assert.ok(report.checks.every(({ gold, heroes }) => gold === heroes * TRADE_SOAK.start));
        assert.ok(report.trades >= 3 && report.asked >= report.trades / 2, JSON.stringify([report.trades, report.asked]));
        // (Killed before any save of the world: all it had kept of the trades went back with it)
        assert.ok(report.undone > 0, "what was kept ahead of the world's save was put back as it opened");
        // (And nothing of a key in what it said)
        assert.ok(!/[0-9A-Z]{5}(-[0-9A-Z]{5}){3,}/.test(said.join("\n")));
    });
});

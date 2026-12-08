// A replicated world's link (test/viewing.test.js), every test of it played again with the
// world's frames made from a copy of it, as a feed on a thread of its own makes them
// (core/feedtap.js, core/feedcopy.js; the scaling plan's 4-12): a change to how frames reach a
// game is tested both ways
process.env.FEED_APART = "1";

await import("./viewing.test.js");

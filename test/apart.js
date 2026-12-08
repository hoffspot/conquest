// The view feed on a thread of its own, without the thread (core/feedtap.js and
// core/feedcopy.js; the scaling plan's 4-12): the tap and the copy joined in one thread, each
// word between them copied as a thread's port would copy it, so the tests can play a world
// whose frames are made from the copy and hold them to the world.
import { FeedCopy } from "../client/js/core/feedcopy.js";
import { FeedTap } from "../client/js/core/feedtap.js";

/**
 * A tap on a hosting and the copy it says each step to: { tap, copy, said (how many words went
 * across) }. `send`: where the copy's frames go (a hosting's `sendBinary`).
 */
export function apart(hosting, { send = null } = {}) {
    const told = { tap: null, copy: null, said: 0, bytes: 0 };

    told.copy = new FeedCopy({ send, back: (message) => told.tap.take(structuredClone(message)) });
    told.tap = new FeedTap(hosting, (message, transfer = []) => {
        told.said++;
        told.copy.take(structuredClone(message, { transfer }));
    });

    return told;
}

// A row that runs past the edge of its box and is dragged along (the title's flags:
// app/language.js). A finger drags it as the browser scrolls anything (client/styles.css
// .title-language: touch-action), a keyboard's or a controller's focus brings what it reaches
// into view, and here a mouse drags it too, and each edge with more beyond it is marked, so the
// style sheet can fade it. And a row with more beyond an edge shows there is, a moment after it's
// first seen: it slides a little that way and bounces back (NUDGE), till it's been touched.

/** How far a mouse moves (px) before it's dragging the row, not pressing what's in it. */
export const DRAG_FROM = 5;

/**
 * How a row shows there's more of it to drag along to: how far it slides (px: over half a flag),
 * how long it's at it (ms), and how long after it's seen it does so, then again (ms): so often and
 * no more, however often it's come back to.
 */
export const NUDGE = Object.freeze({ by: 26, time: 1100, after: Object.freeze([1200, 5000]) });

/** Which way a row slides to show there's more: to what's after it, else what's before; 0 with neither. */
export const nudgeOf = ({ before, after }) => (after ? -NUDGE.by : before ? NUDGE.by : 0);

// (Without motion, if the player's asked for less of it)
const still = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Whether there's more of a row past each edge: { before, after } (a pixel's rounding is no more). */
export const beyond = ({ scrollLeft, scrollWidth, clientWidth }) => ({ before: scrollLeft > 1, after: scrollLeft + clientWidth < scrollWidth - 1 });

/**
 * Make a row draggable by a mouse, mark its edges (classes "more-before" and "more-after"), and
 * have it show there's more past them (NUDGE).
 * Returns `reveal(item)`: brings one of its things into view, wholly, with a bit of the next.
 */
export function carousel(row) {
    let held = null;
    let dragged = false;

    const mark = () => {
        const { before, after } = beyond(row);

        row.classList.toggle("more-before", before);
        row.classList.toggle("more-after", after);
    };
    const letGo = () => {
        held = null;
        row.classList.remove("dragging");
    };

    // The row nudged (what's in it, not its scrolling, so where it stands is as it was), if it's
    // still seen, with more to it than fits; then again a while after
    let nudged = 0;
    let waiting = null;
    let moving = [];

    const nudge = () => {
        const by = nudgeOf(beyond(row));

        waiting = null;

        if (by !== 0 && !still()) {
            nudged += 1;
            moving = [...row.children].map((each) =>
                each.animate(
                    [
                        { transform: "none", easing: "ease-in-out" },
                        { transform: `translateX(${by}px)`, easing: "ease-in", offset: 0.35 },
                        { transform: "none", easing: "ease-out", offset: 0.6 },
                        { transform: `translateX(${by * 0.3}px)`, easing: "ease-in", offset: 0.78 },
                        { transform: "none" },
                    ],
                    NUDGE.time,
                ),
            );
            nudgeLater();
        }
    };
    const nudgeLater = () => {
        if (waiting === null && nudged < NUDGE.after.length && row.clientWidth > 0) {
            waiting = setTimeout(nudge, NUDGE.after[nudged]);
        }
    };
    // (Touched, it's known: no more of it. What's under a finger is held still till it's lifted)
    const known = () => {
        clearTimeout(waiting);
        waiting = null;
        nudged = NUDGE.after.length;
    };

    for (const kind of ["pointerdown", "wheel", "focusin"]) {
        row.addEventListener(kind, known, { passive: true });
    }

    row.addEventListener("pointerdown", () => moving.filter((each) => each.playState === "running").forEach((each) => each.pause()));

    for (const kind of ["pointerup", "pointercancel", "pointerleave"]) {
        row.addEventListener(kind, () => moving.filter((each) => each.playState === "paused").forEach((each) => each.play()));
    }

    row.addEventListener("scroll", mark, { passive: true });
    // (Shown, it has a size where it had none)
    new ResizeObserver(() => {
        mark();
        nudgeLater();
    }).observe(row);

    row.addEventListener("pointerdown", (event) => {
        dragged = false;

        if (event.pointerType === "mouse" && event.button === 0 && row.scrollWidth > row.clientWidth) {
            held = { id: event.pointerId, x: event.clientX, from: row.scrollLeft };
        }
    });
    row.addEventListener("pointermove", (event) => {
        if (held?.id !== event.pointerId) {
            return;
        }

        const by = event.clientX - held.x;

        if (!dragged && Math.abs(by) >= DRAG_FROM) {
            dragged = true;
            // (Held on to past the row's edges; not till it's a drag, or a press would be the row's)
            row.setPointerCapture(event.pointerId);
            row.classList.add("dragging");
        }

        if (dragged) {
            row.scrollLeft = held.from - by;
        }
    });
    row.addEventListener("pointerup", letGo);
    row.addEventListener("pointercancel", letGo);
    row.addEventListener("pointerleave", () => {
        if (!dragged) {
            letGo();
        }
    });

    // What a drag ends on isn't pressed
    row.addEventListener("click", (event) => {
        if (dragged && event.detail !== 0) {
            event.preventDefault();
            event.stopPropagation();
        }

        dragged = false;
    }, true);

    mark();

    return (item) => {
        if (item && row.scrollWidth > row.clientWidth) {
            const [box, its] = [row.getBoundingClientRect(), item.getBoundingClientRect()];
            const next = its.width / 2;

            if (its.left - next < box.left) {
                row.scrollLeft -= box.left - its.left + next;
            } else if (its.right + next > box.right) {
                row.scrollLeft += its.right + next - box.right;
            }
        }

        mark();
    };
}

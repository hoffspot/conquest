// A row that runs past the edge of its box and is dragged along (the title's flags:
// app/language.js). A finger drags it as the browser scrolls anything (client/styles.css
// .title-language: touch-action), a keyboard's or a controller's focus brings what it reaches
// into view, and here a mouse drags it too, and each edge with more beyond it is marked, so the
// style sheet can fade it.

/** How far a mouse moves (px) before it's dragging the row, not pressing what's in it. */
export const DRAG_FROM = 5;

/** Whether there's more of a row past each edge: { before, after } (a pixel's rounding is no more). */
export const beyond = ({ scrollLeft, scrollWidth, clientWidth }) => ({ before: scrollLeft > 1, after: scrollLeft + clientWidth < scrollWidth - 1 });

/**
 * Make a row draggable by a mouse, and mark its edges (classes "more-before" and "more-after").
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

    row.addEventListener("scroll", mark, { passive: true });
    new ResizeObserver(mark).observe(row);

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

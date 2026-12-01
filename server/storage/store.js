// What a world keeps past its process, behind one interface (generated/multiplayer_scaling_plan.md
// 6D-1): its players' characters, the world itself, and a ledger of what changes hands. Today
// that is files (FileStore, over heroes.js and worlds.js as they are: nothing about how anything
// is kept changes here). The plan's 6D-2 puts a second store beside it, in SQLite, and the two are
// compared read by read before anything moves; so everything the server reads or writes of these
// three goes through a store's methods, and through nothing else.
//
//   store.kind                        which store it is (STORE_KINDS)
//   store.characters                  the heroes a world keeps for its players (heroes.js KeptHeroes):
//       slotsOf(player)               which of their slots are taken
//       list(player)                  theirs, each { slot, name, savedAt, ... }
//       origins()                     who made each, for a world's first-hero rule
//       lastPlaces(options)           where each was last, for the map
//       get(player, slot)             one, as the world takes it in
//       keep(player, character, options)   one kept (its slot given back)
//       forget(player, slot)          one let go of
//   store.world                       the world's own state (worlds.js StoredWorld):
//       load(options)                 its latest snapshot that reads
//       save(snapshot, options)       a snapshot kept
//       saveText(text, about, options)     the same, of one written out already
//       newest(test)                  the newest of its saves that passes a test
//   store.ledger                      what's changed hands between players, a row a trade:
//       kept                          whether this store keeps one
//       append(row)                   a row kept (null where none's kept)
//       since(seq)                    the rows after one
//
// Files keep no ledger: a trade is whole in memory and written with the world's next save, which
// is the window the plan's 6D-3 closes. FileStore says so (`ledger.kept` false) and keeps nothing.

/** The stores there are. */
export const STORE_KINDS = Object.freeze(["files"]);

/** What every store answers to: its parts, and each part's methods. */
export const STORE = Object.freeze({
    characters: Object.freeze(["slotsOf", "list", "origins", "lastPlaces", "get", "keep", "forget"]),
    world: Object.freeze(["load", "save", "saveText", "newest"]),
    ledger: Object.freeze(["append", "since"]),
});

/**
 * `store`, if it's whole: of a kind there is, with every part and every method of STORE, and a
 * ledger that says whether it's kept. Throws a TypeError naming the first thing missing.
 */
export function checkStore(store) {
    if (store === null || typeof store !== "object") {
        throw new TypeError("A store is an object with its characters, its world and its ledger.");
    }

    if (!STORE_KINDS.includes(store.kind)) {
        throw new TypeError(`There's no store of the kind ${JSON.stringify(store.kind)}: ${STORE_KINDS.join(", ")}.`);
    }

    for (const [part, methods] of Object.entries(STORE)) {
        if (store[part] === null || typeof store[part] !== "object") {
            throw new TypeError(`A store has ${part}: this one hasn't.`);
        }

        for (const method of methods) {
            if (typeof store[part][method] !== "function") {
                throw new TypeError(`A store's ${part} can ${method}: this one's can't.`);
            }
        }
    }

    if (typeof store.ledger.kept !== "boolean") {
        throw new TypeError("A store's ledger says whether it's kept (kept: true or false).");
    }

    return store;
}

/** Today's store: a world's files as they are. */
export class FileStore {
    /**
     * @param {{ characters: object, world: object }} parts - The world's kept heroes (heroes.js
     *   KeptHeroes) and the world itself (worlds.js StoredWorld), whose own methods do the keeping.
     */
    constructor({ characters, world }) {
        this.kind = "files";

        /** The heroes the world keeps: the KeptHeroes itself, so one kept by either name is the same one. */
        this.characters = characters;

        /** The world's own state: its StoredWorld's saving and loading, and nothing else of it. */
        this.world = Object.freeze({
            load: (options) => world.load(options),
            save: (snapshot, options) => world.save(snapshot, options),
            saveText: (text, about, options) => world.saveText(text, about, options),
            newest: (test) => world.newest(test),
        });

        /** No ledger's kept in files: nothing's written at a trade (the plan's 6D-3 keeps one). */
        this.ledger = Object.freeze({ kept: false, append: async () => null, since: async () => [] });

        checkStore(this);
    }
}

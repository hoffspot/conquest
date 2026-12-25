// Icons for the buildings the player has gone into, on the minimap and the world map: a round
// badge, rimmed in the colour of what the building is, with its sign in it: a foaming tankard
// for a tavern, an anvil for a smithy, a temple's columns under its pediment for a temple,
// crossed swords behind a shield for an adventurers' guild, crossed keys for a town hall, a
// crown for a keep, and a crested helm for a barracks; the shops' (a swordsmith's sword, an
// armorer's breastplate...; the crafters' a bow, a stretched hide, shears and a ring). And the
// places worth finding out in the world (core/places.js; the terrain plan's M7.5): a castle, a
// manor, an abbey, a windmill, a
// watchtower, a people's hall, a holy spring, a great rock, a totem, ruins, a ruined castle, a
// cave, the dragon's lair, the Tower of Sar Mordal (a broken tower, the rift's green tear by it), a shrine, standing stones, a graveyard and a camp, each rimmed in the
// colour of who holds it (PLACE_RIMS); a dungeon's way in (an arch over steps going down, grey
// while it's cleared); an adventurers' cache once it's been seen (a chest); a rare encounter out,
// once it's been seen (an eye opened wide in a star: core/rare.js), and where one of the world's
// threads leads next (a scroll, its seal sea-green); and each people's
// works, a lumber mill (a log and an axe), a mine (a pick over its ore) and a quarry (a squared
// block), rimmed in their holder's colour; and their fortifications, a guard tower (a
// battlemented tower) and a forward garrison (a curtain wall between two turrets, its gate in
// it), rimmed as the works are. Drawn on a canvas, from paths on a grid 24 across, centred on
// 0, 0.

import { t } from "../core/words.js";

// Each kind's look: its rim's colour, and its sign's parts ([path, fill, stroke, width])
const LOOKS = {
    tavern: {
        rim: "#e8a93a",
        parts: [
            // The tankard's body, its handle and its hoops, and the foam heaped over its rim
            ["M-7,-3 h10 v10.5 a1.5,1.5 0 0 1 -1.5,1.5 h-7 a1.5,1.5 0 0 1 -1.5,-1.5 z", "#c98a3a", "#3a2110", 1],
            ["M3,-0.5 h2.8 a2.4,2.4 0 0 1 2.4,2.4 v3 a2.4,2.4 0 0 1 -2.4,2.4 h-2.8", null, "#3a2110", 3.2],
            ["M3,-0.5 h2.8 a2.4,2.4 0 0 1 2.4,2.4 v3 a2.4,2.4 0 0 1 -2.4,2.4 h-2.8", null, "#c98a3a", 1.6],
            ["M-7,1.5 h10 M-7,5.5 h10", null, "#6b4520", 1],
            ["M-8,-2.5 a2.6,2.6 0 0 1 2.2,-3.8 a3.2,3.2 0 0 1 5.4,-1.2 a2.8,2.8 0 0 1 4.4,1.6 a2.2,2.2 0 0 1 0,3.6 z", "#fff6dc", "#3a2110", 1],
        ],
    },
    blacksmith: {
        rim: "#b8c2cc",
        parts: [
            // The anvil: its face and horn, its waist and foot; a spark off it
            ["M-9,-4.5 h13 c2.5,0 4.5,-0.6 6,-1.8 c-0.4,2.8 -2.6,4.8 -6,5.2 h-1.5 v2.6 l3.2,4.5 h-12.4 l3.2,-4.5 v-2.6 h-2 c-2,0 -3.5,-1.4 -3.5,-3.4 z", "#9aa4ae", "#1e2328", 1],
            ["M-8.2,-3.7 h12", null, "#dde3e8", 0.9],
            ["M2,-10 l1,2.4 l2.4,1 l-2.4,1 l-1,2.4 l-1,-2.4 l-2.4,-1 l2.4,-1 z", "#ffb13a", null, 0],
        ],
    },
    church: {
        rim: "#f2e6c4",
        parts: [
            // A temple's front: the pediment, the beam under it, four columns, and the steps
            ["M-9.5,-3.5 L0,-9.5 L9.5,-3.5 Z", "#f4efe2", "#3b3326", 1],
            ["M-9,-3.5 h18 v2.2 h-18 z", "#e6dcc4", "#3b3326", 0.9],
            ["M-7.6,-1 h2.4 v7 h-2.4 z M-3.2,-1 h2.4 v7 h-2.4 z M0.8,-1 h2.4 v7 h-2.4 z M5.2,-1 h2.4 v7 h-2.4 z", "#f4efe2", "#3b3326", 0.8],
            ["M-10,6 h20 v2.6 h-20 z", "#e6dcc4", "#3b3326", 0.9],
            ["M0,-6.8 a1.3,1.3 0 1 1 0.01,0 z", "#d9a93a", null, 0],
        ],
    },
    guild: {
        rim: "#d6b35a",
        parts: [
            // Two swords crossed behind a blue shield with a gold chevron
            ["M-9,-9 L8,8 M9,-9 L-8,8", null, "#1c1c22", 3.4],
            ["M-9,-9 L8,8 M9,-9 L-8,8", null, "#dfe4ea", 1.8],
            ["M5.5,9.5 l4,-4 M-5.5,9.5 l-4,-4", null, "#6b4520", 2.4],
            ["M-5.5,-5 h11 v4.5 c0,4.8 -2.8,7.6 -5.5,9 c-2.7,-1.4 -5.5,-4.2 -5.5,-9 z", "#2f5da8", "#14213d", 1.1],
            ["M-3.5,1.5 l3.5,-3 l3.5,3", null, "#e8c35a", 1.6],
        ],
    },
    hall: {
        rim: "#b8463c",
        parts: [
            // Two keys crossed, the town's: their bows, shafts and bits
            ["M-8,8 L6,-6 M8,8 L-6,-6", null, "#2a1a0e", 3.4],
            ["M-8,8 L6,-6 M8,8 L-6,-6", null, "#e2b54a", 1.8],
            ["M-9.4,5.6 a2.6,2.6 0 1 0 3.8,3.8 a2.6,2.6 0 1 0 -3.8,-3.8 z M9.4,5.6 a2.6,2.6 0 1 1 -3.8,3.8 a2.6,2.6 0 1 1 3.8,-3.8 z", "#e2b54a", "#2a1a0e", 1],
            ["M4,-4 l2.4,2.4 M2,-2 l2.4,2.4 M-4,-4 l-2.4,2.4 M-2,-2 l-2.4,2.4", null, "#2a1a0e", 1.2],
        ],
    },
    keep: {
        rim: "#8f6ad6",
        parts: [
            // A crown: its band and five points, a jewel on each
            ["M-9,6 h18 v3 h-18 z", "#e2b54a", "#2a1a0e", 1],
            ["M-9,6 L-9,-5 L-4.5,0 L0,-8 L4.5,0 L9,-5 L9,6 z", "#e2b54a", "#2a1a0e", 1.1],
            ["M-9,-5.5 a1.4,1.4 0 1 1 0.01,0 z M0,-8.5 a1.4,1.4 0 1 1 0.01,0 z M9,-5.5 a1.4,1.4 0 1 1 0.01,0 z", "#d0413a", "#2a1a0e", 0.8],
            ["M-4,3 h8", null, "#8f6ad6", 2],
        ],
    },
    barracks: {
        rim: "#6f8fb3",
        parts: [
            // A soldier's helm: its crest, its dome and brim, and the guard down over the nose
            ["M0,-5.2 c1.6,-3.2 4.8,-5.2 8.5,-5.2 c-1.4,2.8 -4.6,4.8 -8.5,5.2 z", "#c0392b", "#2a1a0e", 0.9],
            ["M-7.2,3 a7.2,8 0 0 1 14.4,0 z", "#aeb6bf", "#1e2328", 1.1],
            ["M-8.4,3 h16.8 v2.8 h-16.8 z", "#7d868f", "#1e2328", 1],
            ["M-1.3,5.8 h2.6 v4.6 l-1.3,1.4 l-1.3,-1.4 z", "#aeb6bf", "#1e2328", 0.9],
            ["M-4.2,-1.5 a4.5,5 0 0 1 3,-3.6", null, "#e6ebf0", 1.1],
        ],
    },
    // The specialists' and the masters' shops (docs/WAR.md *Shops*)
    swordsmith: {
        rim: "#c9d1d9",
        parts: [
            // A sword, point up: its blade, cross guard, grip and pommel
            ["M-1.3,4 v-11 l1.3,-2.8 l1.3,2.8 v11 z", "#dfe4ea", "#1e2328", 1],
            ["M-5,4 h10 v2 h-10 z", "#c9a13b", "#2a1a0e", 0.9],
            ["M-0.9,6 h1.8 v4 h-1.8 z", "#6b4520", "#2a1a0e", 0.8],
            ["M0,10.2 a1.3,1.3 0 1 1 0.01,0 z", "#c9a13b", "#2a1a0e", 0.8],
        ],
    },
    armorer: {
        rim: "#8fa6bd",
        parts: [
            // A breastplate: its shoulders, the ridge down its middle, the fauld below
            ["M-8,-7 c2,-1.6 4.5,-2 6,-0.8 c1,0.8 3,0.8 4,0 c1.5,-1.2 4,-0.8 6,0.8 l-1.4,5 c-0.6,4 -0.6,7 0.4,9 h-13 c1,-2 1,-5 0.4,-9 z", "#aeb6bf", "#1e2328", 1.1],
            ["M0,-6.4 v12", null, "#e6ebf0", 1],
            ["M-6.6,7.2 h13.2 v2.4 h-13.2 z", "#7d868f", "#1e2328", 0.9],
        ],
    },
    scriptorium: {
        rim: "#b8463c",
        parts: [
            // An open book, its pages lined, a quill across it
            ["M-10,-5 c3,-1.6 7,-1.6 10,0.4 c3,-2 7,-2 10,-0.4 v11 c-3,-1.6 -7,-1.6 -10,0.4 c-3,-2 -7,-2 -10,-0.4 z", "#efe4c4", "#3a2110", 1],
            ["M0,-4.6 v11", null, "#3a2110", 0.9],
            ["M-8,-1.5 h6 M-8,1 h6 M-8,3.5 h5 M2,-1.5 h6 M2,1 h6 M2,3.5 h5", null, "#8a6a4a", 0.7],
            ["M4,7 c1.6,-4 4,-9 6.5,-13 c-1,4.4 -2.6,9 -5.6,13.4 z", "#fbf8f0", "#3a2110", 0.7],
        ],
    },
    alchemist: {
        rim: "#4caf6a",
        parts: [
            // A round flask, stoppered, a green draught in it
            ["M-1.6,-9 v4.4 c-5,2 -6.4,6 -6.4,8.6 a8,8 0 0 0 16,0 c0,-2.6 -1.4,-6.6 -6.4,-8.6 v-4.4 z", "#d8ecef", "#1e2a2a", 1],
            ["M-7.4,2 c3,-1.2 11.8,-1.2 14.8,0 a7.4,7.4 0 0 1 -14.8,0 z", "#4caf6a", null, 0],
            ["M-2.2,-10.5 h4.4 v2.2 h-4.4 z", "#7a5230", "#2a1a0e", 0.8],
        ],
    },
    masterSwordsmith: {
        rim: "#e2b54a",
        parts: [
            // Two swords crossed under a crown
            ["M-8,9 L6,-5 M8,9 L-6,-5", null, "#1c1c22", 3.2],
            ["M-8,9 L6,-5 M8,9 L-6,-5", null, "#dfe4ea", 1.6],
            ["M-5.5,-6 L-5.5,-10 L-2.7,-8 L0,-11 L2.7,-8 L5.5,-10 L5.5,-6 z", "#e2b54a", "#2a1a0e", 0.9],
        ],
    },
    masterArmorer: {
        rim: "#e2b54a",
        parts: [
            // A breastplate under a crown
            ["M-7,-3 c1.8,-1.4 4,-1.8 5.4,-0.7 c0.9,0.7 2.7,0.7 3.6,0 c1.4,-1.1 3.6,-0.7 5.4,0.7 l-1.2,4.4 c-0.5,3.4 -0.5,5.6 0.4,7.6 h-11.4 c0.9,-2 0.9,-4.2 0.4,-7.6 z", "#aeb6bf", "#1e2328", 1],
            ["M0,-2.6 v10", null, "#e6ebf0", 0.9],
            ["M-5.5,-5 L-5.5,-9 L-2.7,-7 L0,-10 L2.7,-7 L5.5,-9 L5.5,-5 z", "#e2b54a", "#2a1a0e", 0.9],
        ],
    },
    emporium: {
        rim: "#9a6ae8",
        parts: [
            // A crystal orb glowing on its stand, a star by it
            ["M-5,9.5 l1.6,-4 h6.8 l1.6,4 z", "#6a4a2a", "#2a1a0e", 0.9],
            ["M0,-7.5 a6.4,6.4 0 1 1 -0.01,0 z", "#b48cff", "#2a1440", 1.1],
            ["M-2.4,-3.6 a2.2,2.2 0 1 1 -0.01,0 z", "#f4eaff", null, 0],
            ["M7.6,-9 l0.8,2 l2,0.8 l-2,0.8 l-0.8,2 l-0.8,-2 l-2,-0.8 l2,-0.8 z", "#f4e6a8", null, 0],
        ],
    },
    // The crafters' shops (docs/CRAFTING.md *The crafters*)
    bowyer: {
        rim: "#c08a48",
        parts: [
            // A bow, strung, an arrow nocked across it, fletched red
            ["M-4,-10 C5,-7 5,7 -4,10", null, "#2a1a0e", 3.4],
            ["M-4,-10 C5,-7 5,7 -4,10", null, "#c08a48", 1.9],
            ["M-4,-10 L-4,10", null, "#efe6d0", 0.8],
            ["M-9,0 H8", null, "#3a2a1a", 1.3],
            ["M7.5,-2.2 L11,0 L7.5,2.2 z", "#aeb6bf", "#1e2328", 0.6],
            ["M-8,0 l-2.2,-2.4 M-8,0 l-2.2,2.4 M-6.4,0 l-2.2,-2.4 M-6.4,0 l-2.2,2.4", null, "#d0413a", 1],
        ],
    },
    leatherworker: {
        rim: "#a0683a",
        parts: [
            // A hide stretched out, stitched down its middle, an awl by it
            ["M-7,-9 c2.4,1 4.6,1 7,0 c2.4,1 4.6,1 7,0 c-1,3 0,5 2,6 c-2,2 -2,5 0,7 c-2,1 -3,3 -2,5 c-2.4,-1 -4.6,-1 -7,0 c-2.4,-1 -4.6,-1 -7,0 c1,-2 0,-4 -2,-5 c2,-2 2,-5 0,-7 c2,-1 3,-3 2,-6 z", "#b07a44", "#2a1a0e", 1],
            ["M0,-6.5 v14", null, "#5a3418", 0.9],
            ["M-1.6,-5 h3.2 M-1.6,-1.5 h3.2 M-1.6,2 h3.2 M-1.6,5.5 h3.2", null, "#efe4c4", 0.8],
            ["M5,10.5 l5,-5", null, "#c9d1d9", 1.2],
            ["M8.5,7 l3,-3 l1.4,1.4 l-3,3 z", "#6b4520", "#2a1a0e", 0.7],
        ],
    },
    tailor: {
        rim: "#c84a6a",
        parts: [
            // A pair of shears, open, their bows red
            ["M-6.5,6 L6.5,-9.5 M6.5,6 L-6.5,-9.5", null, "#1e2328", 3],
            ["M-6.5,6 L6.5,-9.5 M6.5,6 L-6.5,-9.5", null, "#dfe4ea", 1.6],
            ["M-6.5,5.6 a2.8,2.8 0 1 0 0.01,0 z M6.5,5.6 a2.8,2.8 0 1 0 0.01,0 z", null, "#2a1a0e", 2.8],
            ["M-6.5,5.6 a2.8,2.8 0 1 0 0.01,0 z M6.5,5.6 a2.8,2.8 0 1 0 0.01,0 z", null, "#c84a6a", 1.5],
            ["M0,-1.6 a1,1 0 1 1 -0.01,0 z", "#c9a13b", "#2a1a0e", 0.5],
        ],
    },
    jeweller: {
        rim: "#7ac8e8",
        parts: [
            // A gold ring, a cut stone set in it, catching the light
            ["M0,-2.5 a6.2,6.2 0 1 1 -0.01,0 z", null, "#2a1a0e", 3.6],
            ["M0,-2.5 a6.2,6.2 0 1 1 -0.01,0 z", null, "#e2b54a", 2],
            ["M-4,-6 l2,-3.2 h4 l2,3.2 l-4,4.2 z", "#8ad0f0", "#1e2a3a", 0.9],
            ["M-4,-6 h8 M-2,-9.2 l2,7.4 l2,-7.4", null, "#e8f6ff", 0.5],
            ["M7.6,-9.5 l0.8,2 l2,0.8 l-2,0.8 l-0.8,2 l-0.8,-2 l-2,-0.8 l2,-0.8 z", "#f4e6a8", null, 0],
        ],
    },
    // The places worth finding
    castle: {
        rim: "#c9a24a",
        parts: [
            // A tower with its battlements, its door, and a flag over it
            ["M0,-6 v-5.5", null, "#2a241c", 1.2],
            ["M0,-11.5 l6.5,1.8 l-6.5,1.8 z", "#d0413a", "#2a241c", 0.8],
            ["M-6,-2.5 h12 v11.5 h-12 z", "#bdb5a5", "#2a241c", 1],
            ["M-7.5,-6.5 h3 v4 h-3 z M-1.5,-6.5 h3 v4 h-3 z M4.5,-6.5 h3 v4 h-3 z M-7.5,-3 h15 v1.5 h-15 z", "#bdb5a5", "#2a241c", 0.9],
            ["M-2.2,9 v-4.2 a2.2,2.2 0 0 1 4.4,0 v4.2 z", "#3a2a1a", null, 0],
        ],
    },
    manor: {
        rim: "#c9a24a",
        parts: [
            // A house's front: its walls and roof, lit windows and a door
            ["M-8,-0.5 h16 v9.5 h-16 z", "#e2d6b8", "#2a241c", 1],
            ["M-9.5,-0.5 L0,-8.5 L9.5,-0.5 z", "#8a4f34", "#2a241c", 1],
            ["M-6.2,2 h3 v3 h-3 z M3.2,2 h3 v3 h-3 z", "#f2c66a", "#2a241c", 0.7],
            ["M-1.6,9 v-5 h3.2 v5 z", "#4a3020", null, 0],
        ],
    },
    abbey: {
        rim: "#f2e6c4",
        parts: [
            // A church: its nave, its tower with a cross, and a round window
            ["M-9.5,1.5 L-3.2,-4 L3.2,1.5 z", "#7c6a58", "#2a241c", 0.9],
            ["M-9,1.5 h12 v7.5 h-12 z", "#e8dfcb", "#2a241c", 1],
            ["M3,-5 h6 v14 h-6 z", "#e8dfcb", "#2a241c", 1],
            ["M2.4,-5 L6,-9 L9.6,-5 z", "#7c6a58", "#2a241c", 0.9],
            ["M6,-11.6 v2.6 M4.8,-10.6 h2.4", null, "#d9a93a", 1.2],
            ["M-3,4.5 a1.6,1.6 0 1 1 0.01,0 z", "#f2c66a", "#2a241c", 0.6],
        ],
    },
    windmill: {
        rim: "#c9a24a",
        parts: [
            // Its tower and cap, and its four sails
            ["M-3,-1.5 L3,-1.5 L4.2,9 L-4.2,9 z", "#e2d6b8", "#2a241c", 1],
            ["M-3.4,-1.5 a3.4,3 0 0 1 6.8,0 z", "#8a4f34", "#2a241c", 0.9],
            ["M0,-3.5 L-6.8,-9.6 M0,-3.5 L6.8,-9.6 M0,-3.5 L-7.2,3.6 M0,-3.5 L7.2,3.6", null, "#2a241c", 3],
            ["M0,-3.5 L-6.8,-9.6 M0,-3.5 L6.8,-9.6 M0,-3.5 L-7.2,3.6 M0,-3.5 L7.2,3.6", null, "#e6d8b6", 1.5],
        ],
    },
    watchtower: {
        rim: "#c9a24a",
        parts: [
            // A tall slender tower under a pointed roof, a slit in it
            ["M-3.6,-4 h7.2 v13 h-7.2 z", "#bdb5a5", "#2a241c", 1],
            ["M-5.2,-4 L0,-11 L5.2,-4 z", "#5d4a3a", "#2a241c", 1],
            ["M-0.7,-1 h1.4 v3.4 h-1.4 z M-0.7,4 h1.4 v2.4 h-1.4 z", "#1a1410", null, 0],
        ],
    },
    greatHall: {
        rim: "#c9a24a",
        parts: [
            // A people's great hall: long walls under a long roof, its door
            ["M-9,0 h18 v8.5 h-18 z", "#cdb48c", "#2a241c", 1],
            ["M-10.5,0 L-6,-7 L6,-7 L10.5,0 z", "#6b4a2e", "#2a241c", 1],
            ["M-1.8,8.5 v-4.5 a1.8,1.8 0 0 1 3.6,0 v4.5 z", "#2a1a10", null, 0],
        ],
    },
    spring: {
        rim: "#8fd0ff",
        parts: [
            // A holy pool, ringed in stones, a glint of light over it
            ["M-8.5,3.5 a8.5,4.2 0 1 0 17,0 a8.5,4.2 0 1 0 -17,0 z", "#9a9488", "#2a241c", 1],
            ["M-6.5,3.5 a6.5,2.8 0 1 0 13,0 a6.5,2.8 0 1 0 -13,0 z", "#3c7fb8", null, 0],
            ["M0,-10 l1,2.4 l2.4,1 l-2.4,1 l-1,2.4 l-1,-2.4 l-2.4,-1 l2.4,-1 z", "#dff3ff", null, 0],
        ],
    },
    rock: {
        rim: "#c9a24a",
        parts: [
            // A great rock jutting out over the land, the sun over it
            ["M5,-7 a3,3 0 1 1 0.01,0 z", "#f2c66a", null, 0],
            ["M-9.5,8.5 L-6.5,1 L-1,-2.5 L9.5,-4.5 L8,-1.5 L3,0.5 L5,8.5 z", "#b08a5a", "#2a241c", 1],
        ],
    },
    totem: {
        rim: "#c9a24a",
        parts: [
            // A carved pole crowned with horns
            ["M-2.2,-7 h4.4 v16 h-4.4 z", "#8a5a34", "#2a241c", 1],
            ["M-2,-6.5 C-5.4,-6.8 -7,-8.4 -6.6,-10.2 M2,-6.5 C5.4,-6.8 7,-8.4 6.6,-10.2", null, "#efe6d0", 1.8],
            ["M-1.1,-3.6 h0.9 v1 h-0.9 z M0.2,-3.6 h0.9 v1 h-0.9 z M-2.2,1 h4.4 M-2.2,4.5 h4.4", "#1a1410", "#1a1410", 0.8],
        ],
    },
    ruins: {
        rim: "#9fb4a8",
        parts: [
            // Broken columns of an old hall, the spring of an arch, rubble
            ["M-8,9 v-13 h3.6 v13 z M4.4,9 v-7.5 h3.6 v7.5 z", "#8f9888", "#1e2420", 1],
            ["M-4.4,-4 c2,-2 4.4,-2.6 6.8,-2.2 l-0.6,2.2 c-2,-0.2 -4,0.4 -6.2,2.4 z", "#8f9888", "#1e2420", 0.9],
            ["M-2.5,9 l1,-2.4 h3.4 l1.2,2.4 z", "#6f7868", "#1e2420", 0.8],
        ],
    },
    ruinedCastle: {
        rim: "#9fb4a8",
        parts: [
            // A tower broken off jagged at the top, its window dark
            ["M-6.5,9 v-12 l2,-2.5 l1.8,2.5 l2.2,-4 l2,3 l2,-1.5 l2.5,2.5 v12 z", "#7d8a78", "#1e2420", 1],
            ["M-1.5,3 v-3 a1.5,1.5 0 0 1 3,0 v3 z", "#141814", null, 0],
            ["M3,-1 l-1.4,3 l1.2,1.6", null, "#1e2420", 0.8],
        ],
    },
    riftTower: {
        rim: "#40ff90",
        parts: [
            // The Tower of Sar Mordal: a tall tower broken off jagged at the top, its window dark,
            // and the rift's green tear in the air beside it
            ["M-8,9 v-14 l1.6,-2 l1.4,1.6 l1.8,-3.6 l1.4,2.4 l1.4,-1 v16.6 z", "#6a7268", "#141a14", 1],
            ["M-5.6,1 v-2.6 a1.2,1.2 0 0 1 2.4,0 v2.6 z", "#0c100c", null, 0],
            ["M6,-9 C3.4,-4 8.4,-1 5.4,3 C3.8,5.4 6.6,7 6,9 C8.8,6.4 7.2,4 8.6,1.4 C10.2,-1.8 6,-4.4 6,-9 z", "#40ff90", "#0a3a1e", 0.8],
            ["M6.4,-5 C5.4,-2 7.6,0 6.2,3", null, "#e0ffe8", 0.9],
        ],
    },
    cave: {
        rim: "#b8a07a",
        parts: [
            // A mound of rock, its dark mouth
            ["M-10.5,8.5 Q-9,-7.5 0,-9 Q9,-7.5 10.5,8.5 z", "#8a8172", "#1e1a14", 1],
            ["M-4.6,8.5 v-3.6 a4.6,4.6 0 0 1 9.2,0 v3.6 z", "#120e0a", null, 0],
        ],
    },
    lair: {
        rim: "#ff7a1a",
        parts: [
            // A dragon's claw marks, raked across
            ["M-6,-8.5 q3.2,8 -1,17 M0,-9.5 q3.2,8.4 -1,18 M6,-8.5 q3.2,8 -1,17", null, "#1a0c06", 3.6],
            ["M-6,-8.5 q3.2,8 -1,17 M0,-9.5 q3.2,8.4 -1,18 M6,-8.5 q3.2,8 -1,17", null, "#e0502a", 1.9],
        ],
    },
    shrine: {
        rim: "#f2e6c4",
        parts: [
            // A stone altar, a flame burning on it
            ["M0,1 c-3.4,-3 -1.4,-6.4 0,-9.6 c1.4,3.2 3.4,6.6 0,9.6 z", "#ffb13a", "#7a3a10", 0.7],
            ["M-7.5,1.5 h15 v2 h-15 z", "#c8c0b0", "#2a241c", 0.9],
            ["M-5.5,3.5 h11 v5.5 h-11 z", "#b0a898", "#2a241c", 0.9],
        ],
    },
    stones: {
        rim: "#b8b8a8",
        parts: [
            // Two standing stones, a lintel across them
            ["M-8,9 l0.6,-12 h3.8 l0.4,12 z M3.6,9 l0.4,-12 h3.8 l0.6,12 z", "#a8a89a", "#1e1e1a", 1],
            ["M-9.2,-6.2 h18.4 v3.2 h-18.4 z", "#a8a89a", "#1e1e1a", 1],
        ],
    },
    graveyard: {
        rim: "#9fb4a8",
        parts: [
            // Two headstones, round-headed, and a cross between them, on a mound
            ["M-10,9 q10,-4.6 20,0 z", "#6f7a5e", "#1e2420", 0.9],
            ["M-9,7.4 v-6.4 a2.6,2.6 0 0 1 5.2,0 v5.6 z M3.8,6.6 v-5.6 a2.6,2.6 0 0 1 5.2,0 v6.4 z", "#b0ab9c", "#1e2420", 1],
            ["M-1.1,6 v-10.5 h2.2 v10.5 z M-3.6,-1.6 h7.2 v2.2 h-7.2 z", "#c4bfb0", "#1e2420", 1],
        ],
    },
    // (A dungeon's way in, out in the wilds: core/dungeons)
    dungeon: {
        rim: "#c46a3a",
        parts: [
            // An arch of old stone over a dark way in, steps going down into it
            ["M-10,9 v-9 a10,9.5 0 0 1 20,0 v9 z", "#857c70", "#1e1a14", 1],
            ["M-5.6,9 v-8 a5.6,5.6 0 0 1 11.2,0 v8 z", "#0d0a08", null, 0],
            ["M-4.6,4.2 h9.2 M-4,6.7 h8", null, "#5a5248", 1.1],
            ["M0,-9.5 v3.2", null, "#1e1a14", 1],
        ],
    },
    // (An adventurers' cache out in the wilds, once seen: core/caches.js)
    cache: {
        rim: "#e8c35a",
        parts: [
            // A chest: its rounded lid and its body, the iron bands over both, and its lock
            ["M-8.5,-1 v-3 a8.5,5 0 0 1 17,0 v3 z", "#8a5a2e", "#2a1608", 1],
            ["M-8.5,-1 h17 v9 h-17 z", "#a06a36", "#2a1608", 1],
            ["M-5,-8.4 v16.4 M5,-8.4 v16.4", null, "#d9b04a", 1.4],
            ["M-8.5,-1 h17", null, "#2a1608", 1.2],
            ["M-1.8,-2.6 h3.6 v4.8 h-3.6 z", "#e8c35a", "#2a1608", 0.8],
        ],
    },
    // (The wilds director's peaceful finds, once seen: core/director.js FINDS. A fallen
    // adventurer's remains, a skull; an old campsite, its ring of stones round its ashes and logs)
    remains: {
        rim: "#d6cdb8",
        parts: [
            ["M0,-9 a7.5,7.5 0 0 1 7.5,7.5 v3 h-3 v4.5 h-9 v-4.5 h-3 v-3 a7.5,7.5 0 0 1 7.5,-7.5 z", "#e8e0cc", "#2a1a10", 1],
            ["M-3,-2 m-2,0 a2,2 0 1 0 4,0 a2,2 0 1 0 -4,0 M3,-2 m-2,0 a2,2 0 1 0 4,0 a2,2 0 1 0 -4,0", "#2a1a10", null, 0],
            ["M-1.5,6 v2 M1.5,6 v2", null, "#2a1a10", 1],
        ],
    },
    // (A rare encounter out, once it's been seen: core/rare.js. An eye opened wide in a star of
    // eight points, the sea-green of the uniques it's for)
    legend: {
        rim: "#3fe0c0",
        parts: [
            ["M0,-10.5 L2.4,-5.8 L7.4,-7.4 L5.8,-2.4 L10.5,0 L5.8,2.4 L7.4,7.4 L2.4,5.8 L0,10.5 L-2.4,5.8 L-7.4,7.4 L-5.8,2.4 L-10.5,0 L-5.8,-2.4 L-7.4,-7.4 L-2.4,-5.8 z", "#1d5a52", "#0a2420", 0.9],
            ["M-7,0 q7,-6.4 14,0 q-7,6.4 -14,0 z", "#e8fff8", "#0a2420", 1],
            ["M0,0 m-2.8,0 a2.8,2.8 0 1 0 5.6,0 a2.8,2.8 0 1 0 -5.6,0", "#3fe0c0", "#0a2420", 0.8],
            ["M0,0 m-1.2,0 a1.2,1.2 0 1 0 2.4,0 a1.2,1.2 0 1 0 -2.4,0", "#0a2420", null, 0],
        ],
    },
    // (Where one of the world's threads leads next: core/rare.js `place` steps. A scroll unrolled,
    // its seal the uniques' sea-green)
    thread: {
        rim: "#3fe0c0",
        parts: [
            ["M-8,-7 h14 a2,2 0 0 1 0,4 h-1 v11 a2,2 0 0 1 -2,2 h-13 a2,2 0 0 1 0,-4 h1 v-11 a2,2 0 0 1 1,-2 z", "#efe2c0", "#3a2a12", 1],
            ["M-5,-2 h8 M-5,1 h8 M-5,4 h5", null, "#8a6a3a", 0.9],
            ["M5,6 m-3,0 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0", "#3fe0c0", "#0a2420", 0.8],
        ],
    },
    campsite: {
        rim: "#c98a4a",
        parts: [
            ["M-8,4 a8,3.4 0 1 0 16,0 a8,3.4 0 1 0 -16,0", "#6a6460", "#2a1a10", 1],
            ["M-5.5,3 L5.5,-1 M-5.5,-1 L5.5,3", null, "#2a1608", 2.4],
            ["M0,-9 q4,4 1.5,8 q-4,-1 -3,-4 q-1,2 -2,3 q-1,-4 3.5,-7 z", "#e8903f", "#7a3a10", 0.8],
        ],
    },
    // (Each people's works: docs/WAR.md *The works*; rimmed in the colour of who holds it)
    mill: {
        rim: "#c9a46a",
        parts: [
            // A log lying, its sawn end ringed; an axe standing over it
            ["M-9,1.5 h11 a3.5,3.5 0 0 1 0,7 h-11 a3.5,3.5 0 0 1 0,-7 z", "#8a5a2e", "#2a1608", 1],
            ["M2,5 m-3.5,0 a3.5,3.5 0 1 0 7,0 a3.5,3.5 0 1 0 -7,0", "#e2c28a", "#2a1608", 1],
            ["M2,5 m-1.5,0 a1.5,1.5 0 1 0 3,0 a1.5,1.5 0 1 0 -3,0", null, "#9a6a3a", 0.8],
            ["M-4,-9.5 L-1,1", null, "#2a1608", 2.6],
            ["M-4,-9.5 L-1,1", null, "#b07a42", 1.4],
            ["M-7.6,-9.6 q3.4,-2 6.6,-1.6 l0.8,3.6 q-3.6,0.2 -6.4,2.2 z", "#c8d0d8", "#1e2328", 1],
        ],
    },
    mine: {
        rim: "#c9a46a",
        parts: [
            // A pick laid over a heap of ore
            ["M-10,9 q4,-7.5 10,-7.5 q6,0 10,7.5 z", "#9a4a2a", "#2a1608", 1],
            ["M-5,5.5 l2,-1.6 l1.8,1.4 z M2,4.6 l2.2,-1.4 l1.6,1.6 z M-1.4,1.6 l1.6,-1 l1.4,1 z", "#d4744a", null, 0],
            ["M-6.5,4 L6,-8.5", null, "#2a1608", 2.6],
            ["M-6.5,4 L6,-8.5", null, "#b07a42", 1.4],
            ["M-0.6,-11 q8,0.4 10.4,7.2 q-4.4,-3.4 -8.6,-3.2 q2.6,-2.8 -1.8,-4 z", "#c8d0d8", "#1e2328", 1],
        ],
    },
    quarry: {
        rim: "#c9a46a",
        parts: [
            // A squared block of stone, its top and side, a wedge in its split
            ["M-8,-2 l6,-4.5 h10 l-6,4.5 z", "#d6d0c2", "#1e1e1a", 1],
            ["M-8,-2 h10 v10 h-10 z", "#b0aa9c", "#1e1e1a", 1],
            ["M2,-2 l6,-4.5 v10 l-6,4.5 z", "#8c877a", "#1e1e1a", 1],
            ["M-3,-2 v10", null, "#3a362e", 0.9],
            ["M-4.4,-6.2 l1.4,-4 l1.4,4 z", "#9aa4ae", "#1e2328", 0.8],
        ],
    },
    // (Each people's fortifications: docs/WAR.md *Fortifications*; rimmed as the works are)
    guardTower: {
        rim: "#c9a24a",
        parts: [
            // A stout square tower, battlemented, two loops in it and its door
            ["M-4.5,-4.5 h9 v13 h-9 z", "#bdb5a5", "#1e1e1a", 1],
            ["M-5.5,-4.5 v-4.1 h2.2 v2 h2.2 v-2 h2.2 v2 h2.2 v-2 h2.2 v4.1 z", "#a8a092", "#1e1e1a", 1],
            ["M-0.6,-2.6 h1.2 v3 h-1.2 z", "#1a1410", null, 0],
            ["M-1.8,8.5 v-3.6 a1.8,1.8 0 0 1 3.6,0 v3.6 z", "#2a1a10", null, 0],
        ],
    },
    garrison: {
        rim: "#c9a24a",
        parts: [
            // A curtain wall, battlemented, its gate in it, a turret at each end
            ["M-7.8,-0.5 h15.6 v7 h-15.6 z", "#bdb5a5", "#1e1e1a", 1],
            ["M-3.6,-0.5 v-1.8 h1.8 v1.8 z M-0.9,-0.5 v-1.8 h1.8 v1.8 z M1.8,-0.5 v-1.8 h1.8 v1.8 z", "#bdb5a5", "#1e1e1a", 0.8],
            ["M-7.8,-3.5 h3.2 v10 h-3.2 z M4.6,-3.5 h3.2 v10 h-3.2 z", "#a8a092", "#1e1e1a", 1],
            ["M-8.1,-3.5 v-2.5 h1.27 v1.2 h1.26 v-1.2 h1.27 v2.5 z M4.3,-3.5 v-2.5 h1.27 v1.2 h1.26 v-1.2 h1.27 v2.5 z", "#a8a092", "#1e1e1a", 1],
            ["M-6.6,0 h0.8 v2.6 h-0.8 z M5.8,0 h0.8 v2.6 h-0.8 z", "#1a1410", null, 0],
            ["M-2.2,6.5 v-3.9 a2.2,2.2 0 0 1 4.4,0 v3.9 z", "#2a1a10", null, 0],
        ],
    },
    camp: {
        rim: "#d0413a",
        parts: [
            // A tent, its door open, its poles crossed over the top
            ["M-9.5,8.5 L0,-7.5 L9.5,8.5 z", "#c9a46a", "#2a1a0e", 1],
            ["M0,-7.5 L-3,8.5 L3,8.5 z", "#3a2410", null, 0],
            ["M-2,-10.5 L2,-5 M2,-10.5 L-2,-5", null, "#2a1a0e", 1.2],
        ],
    },
};

/**
 * The rim a place's icon has for who holds it (core/places.js HOLDERS): its people's gold, the
 * outlaws' red, the dead's pale green, a great beast's fiery orange; grey once cleared, until it's
 * held again.
 */
export const PLACE_RIMS = Object.freeze({ friendly: "#e2c25a", bandits: "#d0413a", dead: "#7fe0b8", beast: "#ff7a1a", cleared: "#8a8a8a" });

/**
 * The rim a people's works' icon has (docs/WAR.md *The works*), by who holds it and how they
 * stand with the player's people: theirs or an ally's gold, a people at war with them a burnt
 * orange, anyone else's pale; brigands' the outlaws' red.
 */
export const WORKS_RIMS = Object.freeze({ own: "#e2c25a", enemy: "#e07a2a", other: "#a8b8c8", held: "#d0413a" });

/** Each kind of works' icon (LOOKS). */
export const WORKS_ICONS = Object.freeze({ "lumber mill": "mill", mine: "mine", quarry: "quarry" });

/** Each kind of fortification's icon (LOOKS), rimmed as a works' is, by its people (WORKS_RIMS). */
export const FORT_ICONS = Object.freeze({ tower: "guardTower", garrison: "garrison" });

/**
 * The colours a treasure's circle to search is drawn in (core/treasure.js), by its map's make, as
 * the make's own (styles.css .rarity-*): a common map's parchment, a fine one's blue, a
 * masterwork's gold, a rare one's violet, a very rare one's rose, a legendary one's orange.
 */
export const SEARCH_COLOURS = Object.freeze({ common: "236, 220, 186", fine: "106, 166, 255", masterwork: "232, 195, 90", rare: "176, 124, 255", veryRare: "255, 106, 168", legendary: "240, 138, 58" });

/**
 * A treasure's circle to search, drawn on a map (`x`, `y` its middle and `r` its radius, pixels;
 * `grade` its map's make): faintly filled, a dashed ring round it in its make's colour (SEARCH_
 * COLOURS), an X at its middle `cross` pixels across, its own map's (`own`) bolder.
 */
export function drawSearch(context, x, y, r, grade, { cross = 10, own = true } = {}) {
    const colour = SEARCH_COLOURS[grade] ?? SEARCH_COLOURS.common;

    context.save();
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fillStyle = `rgba(${colour}, ${own ? 0.14 : 0.08})`;
    context.fill();
    context.setLineDash([7, 4]);
    context.lineWidth = own ? 2.4 : 1.6;
    context.strokeStyle = `rgba(${colour}, 0.95)`;
    context.stroke();
    context.setLineDash([]);

    // (The X, over a dark stroke so it reads on any ground)
    const half = cross / 2;

    context.beginPath();
    context.moveTo(x - half, y - half);
    context.lineTo(x + half, y + half);
    context.moveTo(x + half, y - half);
    context.lineTo(x - half, y + half);
    context.lineCap = "round";
    context.lineWidth = 4;
    context.strokeStyle = "rgba(30, 18, 8, 0.85)";
    context.stroke();
    context.lineWidth = 2.2;
    context.strokeStyle = `rgb(${colour})`;
    context.stroke();
    context.restore();
}

/**
 * Pings from the player's party (core/host.js, a "party" command's "ping"): how long one's shown
 * (`lasts`, seconds), how soon after one a player may make another (`every`, seconds), how many
 * are shown at once (`most`: the newest), how often its rings swell out (`pulse`, seconds), and
 * its colour (red, green, blue: the party's green, as the minimap has them).
 */
export const PING = Object.freeze({ lasts: 30, every: 1.5, most: 4, pulse: 1.4, colour: "88, 210, 110" });

/**
 * A ping, drawn on a map (`x`, `y` where it is, pixels): a green dot, ringed in the dark so it
 * reads on any ground, and rings swelling out from it to `size` pixels over and over; fainter as
 * it gets older (`age`, seconds, of PING.lasts).
 */
/**
 * Where a war mission takes the player (core/missions.js): a ring with a star in it, in the war's
 * red, `size` its ring's radius (pixels): on the world map and the minimap alike.
 */
export function drawMissionMark(context, x, y, { size = 9 } = {}) {
    context.save();
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fillStyle = "rgba(30, 12, 8, 0.8)";
    context.fill();
    context.lineWidth = Math.max(1.6, size * 0.27);
    context.strokeStyle = "#e86a4f";
    context.stroke();
    context.beginPath();

    for (let k = 0; k < 10; k++) {
        const [r, angle] = [k % 2 ? size * 0.27 : size * 0.67, -Math.PI / 2 + (k * Math.PI) / 5];

        context.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
    }

    context.closePath();
    context.fillStyle = "#e86a4f";
    context.fill();
    context.restore();
}

export function drawPing(context, x, y, { size = 22, age = 0 } = {}) {
    const fade = 1 - 0.6 * Math.min(1, Math.max(0, age / PING.lasts));

    context.save();
    context.lineWidth = 2.5;

    for (const offset of [0, 0.5]) {
        const t = (age / PING.pulse + offset) % 1;

        context.beginPath();
        context.arc(x, y, size * (0.2 + 0.8 * t), 0, Math.PI * 2);
        context.strokeStyle = `rgba(${PING.colour}, ${((1 - t) * 0.95 * fade).toFixed(3)})`;
        context.stroke();
    }

    context.beginPath();
    context.arc(x, y, 4.5, 0, Math.PI * 2);
    context.fillStyle = `rgba(${PING.colour}, ${fade.toFixed(3)})`;
    context.fill();
    context.lineWidth = 1.5;
    context.strokeStyle = "rgba(20, 8, 4, 0.9)";
    context.stroke();
    context.restore();
}

/**
 * Each player in a party's own colour, on the maps and on their icon (core/host.js PARTY: four
 * at most), by their place in it (its `members`, in the order they joined: the same for each of
 * them): violet, orange, pink and lime. None of them the green of the player's allies, the light
 * blue of everyone else, the red of their enemies or the gold of an elite's star.
 */
export const PARTY_COLOURS = Object.freeze(["#b48cff", "#ff9f43", "#ff79c6", "#d6f25a"]);

/** The colour of an ally on the maps: a player of another party of the player's squad (core/host.js SQUAD), none of the party's own. */
export const SQUAD_COLOUR = "#7fd6e8";

/** One of a party's colour (PARTY_COLOURS) by their place in its `members` (ids). */
export function partyColour(members, id) {
    const k = members.indexOf(id);

    return PARTY_COLOURS[Math.max(0, k) % PARTY_COLOURS.length];
}

/**
 * Another of the player's party on the minimap (`x`, `y`, pixels), in their colour: a dot rimmed
 * dark, a little bigger than anyone else's; or, further than shown, at the edge (`toward`: the
 * way they are, radians, clockwise from the map's right), a badge with their initial on it and
 * an arrow's point out of it the way they are.
 */
export function drawPartyMember(context, x, y, colour, { toward = null, initial = "" } = {}) {
    context.save();
    context.translate(x, y);
    context.lineWidth = 1.3;
    context.strokeStyle = "rgba(20, 8, 4, 0.9)";
    context.fillStyle = colour;

    if (toward !== null) {
        context.save();
        context.rotate(toward);
        context.beginPath();
        context.moveTo(12.5, 0);
        context.lineTo(4.5, -5.5);
        context.lineTo(4.5, 5.5);
        context.closePath();
        context.fill();
        context.stroke();
        context.restore();
    }

    context.beginPath();
    context.arc(0, 0, toward === null ? 4.4 : 7, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    if (toward !== null && initial) {
        context.fillStyle = "#1a120a";
        context.font = "700 9.5px system-ui, sans-serif";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(initial, 0, 0.5);
    }

    context.restore();
}

/**
 * A body of a battle on the move on the minimap (core/engagement.js: charging, wheeling round a
 * flank, sent in, sent to try the enemy's line): an arrow from where it is (`from`: [x, y],
 * pixels) to where it's going (`to`), the red of the player's enemies or the green of their allies
 * (`hostile`), rimmed dark; none for so short a way it'd hide what it's over.
 */
export function drawBattleArrow(context, [x0, y0], [x1, y1], { hostile = true } = {}) {
    const length = Math.hypot(x1 - x0, y1 - y0);

    if (length < 6) {
        return;
    }

    const colour = hostile ? "#ff4a2e" : "#58d26e";

    context.save();
    context.translate(x0, y0);
    context.rotate(Math.atan2(y1 - y0, x1 - x0));
    context.lineCap = "round";
    context.lineJoin = "round";

    for (const [style, width] of [
        ["rgba(20, 8, 4, 0.85)", 4.4],
        [colour, 2.2],
    ]) {
        context.strokeStyle = style;
        context.lineWidth = width;
        context.beginPath();
        context.moveTo(0, 0);
        context.lineTo(length - 2, 0);
        context.moveTo(length - 6.5, -4.5);
        context.lineTo(length, 0);
        context.lineTo(length - 6.5, 4.5);
        context.stroke();
    }

    context.restore();
}

/**
 * A battle's commander on the minimap (core/engagement.js: a band's, a town's captain of the
 * guard, an army's general, a seat's ruler at their last stand), where they are (`x`, `y`,
 * pixels): a crown of gold `size` pixels across on a disc of the red of the player's enemies or
 * the green of their allies (`hostile`), rimmed dark.
 */
export function drawCommander(context, x, y, { hostile = true, size = 13 } = {}) {
    const r = size / 2;

    context.save();
    context.translate(x, y);
    context.lineWidth = 1.2;
    context.strokeStyle = "rgba(20, 8, 4, 0.9)";
    context.fillStyle = hostile ? "#ff4a2e" : "#58d26e";
    context.beginPath();
    context.arc(0, 0, r, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = "#ffd76a";
    context.beginPath();
    context.moveTo(-r * 0.62, r * 0.38);
    context.lineTo(-r * 0.62, -r * 0.42);
    context.lineTo(-r * 0.3, -r * 0.06);
    context.lineTo(0, -r * 0.55);
    context.lineTo(r * 0.3, -r * 0.06);
    context.lineTo(r * 0.62, -r * 0.42);
    context.lineTo(r * 0.62, r * 0.38);
    context.closePath();
    context.fill();
    context.lineWidth = 0.8;
    context.stroke();
    context.restore();
}

/**
 * Another of the player's party on the world map, where they are (`x`, `y`, pixels: its point): a
 * pin in their colour, its head `size` pixels across, rimmed dark, a pale dot in it.
 */
export function drawPartyPin(context, x, y, colour, { size = 18 } = {}) {
    const r = size / 2;

    context.save();
    context.beginPath();
    context.moveTo(x, y);
    context.bezierCurveTo(x - r * 0.35, y - r * 0.9, x - r, y - r * 1.25, x - r, y - r * 2);
    context.arc(x, y - r * 2, r, Math.PI, 0);
    context.bezierCurveTo(x + r, y - r * 1.25, x + r * 0.35, y - r * 0.9, x, y);
    context.closePath();
    context.fillStyle = colour;
    context.fill();
    context.lineWidth = 1.6;
    context.strokeStyle = "rgba(20, 8, 4, 0.9)";
    context.stroke();
    context.beginPath();
    context.arc(x, y - r * 2, r * 0.38, 0, Math.PI * 2);
    context.fillStyle = "rgba(255, 248, 230, 0.95)";
    context.fill();
    context.restore();
}

/**
 * Each marker's colour (core/markers.js MARKER_ICONS): its rim and its sign. A flag red, a star
 * gold, danger a bone white, loot gold-brown, a camp's tent orange, something to see blue, herbs
 * green, a mystery violet.
 */
export const MARKER_COLOURS = Object.freeze({ flag: "#e8604e", star: "#f0c96a", danger: "#ece4cf", loot: "#d9a24a", camp: "#e8903f", sight: "#7cbcff", herbs: "#72d276", mystery: "#c8a6ff" });

// Each marker's sign, on a grid 24 across centred on 0, 0 ([path, fill, stroke, width]; a mystery's
// is a question mark, written)
const MARKER_SIGNS = {
    flag: [
        ["M-5,9 V-9", null, "sign", 2.4],
        ["M-5,-9 L8,-5 L-5,-1 Z", "sign", null, 0],
    ],
    star: [["M0,-9 L2.6,-3.2 L8.6,-2.8 L4,1.2 L5.4,7.4 L0,4.2 L-5.4,7.4 L-4,1.2 L-8.6,-2.8 L-2.6,-3.2 Z", "sign", null, 0]],
    danger: [
        ["M0,-9 a7.5,7.5 0 0 1 7.5,7.5 v3 h-3 v4.5 h-9 v-4.5 h-3 v-3 a7.5,7.5 0 0 1 7.5,-7.5 z", "sign", null, 0],
        ["M-3,-2 m-2,0 a2,2 0 1 0 4,0 a2,2 0 1 0 -4,0 M3,-2 m-2,0 a2,2 0 1 0 4,0 a2,2 0 1 0 -4,0", "#2a1a10", null, 0],
    ],
    loot: [
        ["M-8.5,-1.5 h17 v9 h-17 z", "sign", null, 0],
        ["M-8.5,-2.5 v-2.5 a3,3 0 0 1 3,-3 h11 a3,3 0 0 1 3,3 v2.5 z", "sign", null, 0],
        ["M-1.6,-1.5 h3.2 v4 h-3.2 z", "#2a1a10", null, 0],
    ],
    camp: [
        ["M-9.5,8 L0,-9 L9.5,8 Z", "sign", null, 0],
        ["M0,8 L-3.2,8 L0,1.5 L3.2,8 Z", "#2a1a10", null, 0],
    ],
    sight: [
        ["M-10,0 Q0,-9 10,0 Q0,9 -10,0 Z", "sign", null, 0],
        ["M-3.4,0 a3.4,3.4 0 1 0 6.8,0 a3.4,3.4 0 1 0 -6.8,0", "#2a1a10", null, 0],
    ],
    herbs: [
        ["M0,9 V-3", null, "sign", 2],
        ["M0,3 q-9,-1 -8,-10 q7,1 8,10 z M0,0 q9,-1 8,-10 q-7,1 -8,10 z", "sign", null, 0],
    ],
    mystery: [],
};

let markerPaths = null;

/**
 * One of the player's markers, drawn on a map (core/markers.js): a pin of its colour (MARKER_
 * COLOURS), its point at `x`, `y` (pixels) and its head `size` pixels across over it, dark, with
 * its sign in it.
 */
export function drawMarker(context, x, y, icon, { size = 22 } = {}) {
    const colour = MARKER_COLOURS[icon] ?? MARKER_COLOURS.flag;
    const r = size / 2;

    markerPaths ??= Object.fromEntries(Object.entries(MARKER_SIGNS).map(([id, parts]) => [id, parts.map(([d]) => new Path2D(d))]));
    context.save();
    context.translate(x, y - r * 1.9);

    // (The pin: its head round, narrowing to its point)
    context.beginPath();
    context.moveTo(0, r * 1.9);
    context.arc(0, 0, r, Math.PI * 0.75, Math.PI * 0.25);
    context.closePath();
    context.fillStyle = "rgba(26, 18, 10, 0.92)";
    context.fill();
    context.lineWidth = 2.2;
    context.lineJoin = "round";
    context.strokeStyle = colour;
    context.stroke();

    // (Its sign, in its head)
    if (icon === "mystery") {
        context.font = `bold ${Math.round(r * 1.35)}px Georgia, "Times New Roman", serif`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillStyle = colour;
        context.fillText("?", 0, r * 0.08);
    } else {
        const scale = (r * 1.2) / 20;

        context.scale(scale, scale);
        (MARKER_SIGNS[icon] ?? []).forEach(([, fill, stroke, width], k) => {
            const path = markerPaths[icon][k];

            if (fill) {
                context.fillStyle = fill === "sign" ? colour : fill;
                context.fill(path);
            }

            if (stroke) {
                context.lineWidth = width;
                context.lineCap = "round";
                context.strokeStyle = stroke === "sign" ? colour : stroke;
                context.stroke(path);
            }
        });
    }

    context.restore();
}

/**
 * The mark of a camp or lair tracked home by its trails' signs (core/tracks.js), drawn at the
 * lower right of its icon (centred at x, y, `size` pixels across): a pale paw on a dark disc.
 */
export function drawTracked(context, x, y, size) {
    const r = size * 0.24;
    const [cx, cy] = [x + size * 0.42, y + size * 0.42];
    const dot = (dx, dy, rx, ry) => {
        context.beginPath();
        context.ellipse(cx + dx * r, cy + dy * r, rx * r, ry * r, 0, 0, Math.PI * 2);
        context.fill();
    };

    context.save();
    context.beginPath();
    context.arc(cx, cy, r * 1.25, 0, Math.PI * 2);
    context.fillStyle = "rgba(30, 20, 10, 0.9)";
    context.fill();
    context.lineWidth = 1.2;
    context.strokeStyle = "#d8f0c0";
    context.stroke();
    context.fillStyle = "#d8f0c0";
    dot(0, 0.3, 0.42, 0.34);

    for (const [dx, dy] of [[-0.55, -0.2], [-0.2, -0.55], [0.2, -0.55], [0.55, -0.2]]) {
        dot(dx, dy, 0.16, 0.2);
    }

    context.restore();
}

// The paths, made once (Path2D: only in the browser)
let paths = null;

function pathsOf(kind) {
    paths ??= Object.fromEntries(Object.entries(LOOKS).map(([id, { parts }]) => [id, parts.map(([d]) => new Path2D(d))]));

    return paths[kind];
}

/** The kinds of building that have an icon. */
export const ICON_KINDS = Object.freeze(Object.keys(LOOKS));

/**
 * What each icon is, in words: the map's key (main.js keyOf), and what's said by one on the world
 * map with the mouse over it or a tap on it (app/worldmap.js), unless the game says more of it
 * (its `about`). A shop named for who keeps it is said as its sign says it: some languages say the
 * shop otherwise than its keeper.
 */
export const ICON_NAMES = Object.freeze({
    tavern: t`Tavern`,
    blacksmith: t`Smithy`,
    church: t`Temple`,
    guild: t`Adventurers' guild`,
    hall: t`Town hall`,
    keep: t`Keep##a ruler's`,
    barracks: t`Barracks`,
    swordsmith: t`Swordsmith##on a sign`,
    armorer: t`Armorer##on a sign`,
    scriptorium: t`Occult scriptorium`,
    alchemist: t`Alchemist##on a sign`,
    masterSwordsmith: t`Master Swordsmith##on a sign`,
    masterArmorer: t`Master Armorer##on a sign`,
    emporium: t`Mystic Emporium`,
    bowyer: t`Bowyer##on a sign`,
    leatherworker: t`Leatherworker##on a sign`,
    tailor: t`Tailor##on a sign`,
    jeweller: t`Jeweller##on a sign`,
    castle: t`Castle`,
    manor: t`Manor`,
    abbey: t`Abbey`,
    windmill: t`Windmill`,
    watchtower: t`Watchtower`,
    greatHall: t`Great hall`,
    spring: t`Sacred spring`,
    rock: t`Sacred rock`,
    totem: t`Totem`,
    ruins: t`Ruins`,
    ruinedCastle: t`Ruined castle`,
    riftTower: t`Rift tower`,
    cave: t`Cave`,
    lair: t`Beast's den`,
    shrine: t`Shrine`,
    stones: t`Standing stones`,
    graveyard: t`Graveyard`,
    dungeon: t`Dungeon`,
    cache: t`Adventurer's cache`,
    remains: t`Fallen adventurer's remains`,
    campsite: t`Old campsite`,
    legend: t`Something rare, seen here`,
    thread: t`Where a thread leads`,
    mill: t`Lumber mill`,
    mine: t`Mine`,
    quarry: t`Quarry`,
    guardTower: t`Guard tower`,
    garrison: t`Garrison`,
    camp: t`Camp`,
});

/**
 * Draw the icon of a building of `kind` (tavern, blacksmith, church, guild, hall, keep), or of a
 * place (castle, cave and the rest), on a canvas's context, centred at x, y, `size` pixels across,
 * rimmed in its own colour or `rim`'s.
 */
export function drawBuildingIcon(context, kind, x, y, size, rim = null) {
    const look = LOOKS[kind];

    if (!look) {
        return;
    }

    const scale = size / 26;

    context.save();
    context.translate(x, y);
    context.scale(scale, scale);

    // The badge: dark, rimmed in its colour, with a shadow under it
    context.beginPath();
    context.arc(0, 0.8, 12.6, 0, 2 * Math.PI);
    context.fillStyle = "rgba(0, 0, 0, 0.45)";
    context.fill();
    context.beginPath();
    context.arc(0, 0, 12, 0, 2 * Math.PI);
    context.fillStyle = "#231a14";
    context.fill();
    context.lineWidth = 1.8;
    context.strokeStyle = rim ?? look.rim;
    context.stroke();

    context.lineCap = context.lineJoin = "round";

    pathsOf(kind).forEach((path, k) => {
        const [, fill, stroke, width] = look.parts[k];

        if (fill) {
            context.fillStyle = fill;
            context.fill(path);
        }

        if (stroke && width) {
            context.strokeStyle = stroke;
            context.lineWidth = width;
            context.stroke(path);
        }
    });

    context.restore();
}

/** The kinds of the war's marks on the war table's map (drawWarMark). */
export const WAR_MARKS = Object.freeze(["army", "reserve", "reinforcement", "supply", "convoy", "envoy", "expedition", "camp", "depot"]);

/**
 * Draw one of the war's marks on the war table's map (app/battlemap.js; docs/WAR.md *The war
 * table*) on a canvas's context, centred at x, y, `size` pixels across, in its people's `colour`:
 * an army a shield, a reserve a banner, reinforcements a dot, a supply wagon or a convoy a wagon,
 * an envoy a scroll, an expedition a small shield, a camp a tent, a depot a crate. `going` (a camp
 * or depot going up): drawn faint, dashed.
 */
export function drawWarMark(context, kind, x, y, size, colour, { going = false } = {}) {
    const s = size;

    context.save();
    context.translate(x, y);
    context.lineJoin = context.lineCap = "round";
    context.lineWidth = Math.max(1.2, s / 12);
    context.strokeStyle = "#140e08";
    context.fillStyle = colour;
    context.beginPath();

    if (going) {
        context.globalAlpha = 0.65;
        context.setLineDash([3, 2]);
    }

    if (kind === "army" || kind === "expedition") {
        const k = kind === "army" ? 1 : 0.7;

        context.moveTo(-s * 0.42 * k, -s * 0.45 * k);
        context.lineTo(s * 0.42 * k, -s * 0.45 * k);
        context.lineTo(s * 0.42 * k, s * 0.02 * k);
        context.quadraticCurveTo(s * 0.4 * k, s * 0.38 * k, 0, s * 0.55 * k);
        context.quadraticCurveTo(-s * 0.4 * k, s * 0.38 * k, -s * 0.42 * k, s * 0.02 * k);
        context.closePath();
        context.fill();
        context.stroke();

        // (Its boss)
        context.beginPath();
        context.arc(0, -s * 0.05 * k, s * 0.1 * k, 0, Math.PI * 2);
        context.fillStyle = "#140e08";
        context.fill();
    } else if (kind === "reserve") {
        context.moveTo(-s * 0.36, -s * 0.5);
        context.lineTo(s * 0.44, -s * 0.5);
        context.lineTo(s * 0.26, -s * 0.24);
        context.lineTo(s * 0.44, s * 0.02);
        context.lineTo(-s * 0.36, s * 0.02);
        context.closePath();
        context.fill();
        context.stroke();
        context.beginPath();
        context.moveTo(-s * 0.36, -s * 0.56);
        context.lineTo(-s * 0.36, s * 0.55);
        context.lineWidth = Math.max(1.6, s / 9);
        context.stroke();
    } else if (kind === "reinforcement") {
        for (const [dx, dy, r] of [[-s * 0.2, s * 0.08, 0.15], [s * 0.2, s * 0.08, 0.15], [0, -s * 0.2, 0.17]]) {
            context.moveTo(dx + s * r, dy);
            context.arc(dx, dy, s * r, 0, Math.PI * 2);
        }

        context.fill();
        context.stroke();
    } else if (kind === "supply" || kind === "convoy") {
        const k = kind === "convoy" ? 1 : 0.8;

        context.rect(-s * 0.45 * k, -s * 0.3 * k, s * 0.9 * k, s * 0.38 * k);
        context.fill();
        context.stroke();

        for (const dx of [-0.25, 0.25]) {
            context.beginPath();
            context.arc(dx * s * k, s * 0.17 * k, s * 0.13 * k, 0, Math.PI * 2);
            context.fillStyle = "#2a1c10";
            context.fill();
            context.stroke();
        }
    } else if (kind === "envoy") {
        context.rect(-s * 0.3, -s * 0.38, s * 0.6, s * 0.76);
        context.fill();
        context.stroke();

        for (const dy of [-0.38, 0.38]) {
            context.beginPath();
            context.moveTo(-s * 0.4, dy * s);
            context.lineTo(s * 0.4, dy * s);
            context.lineWidth = Math.max(2, s / 7);
            context.stroke();
        }
    } else if (kind === "camp") {
        context.moveTo(0, -s * 0.5);
        context.lineTo(s * 0.52, s * 0.4);
        context.lineTo(-s * 0.52, s * 0.4);
        context.closePath();
        context.fill();
        context.stroke();
        context.beginPath();
        context.moveTo(0, -s * 0.05);
        context.lineTo(0, s * 0.4);
        context.stroke();
    } else if (kind === "depot") {
        context.rect(-s * 0.4, -s * 0.4, s * 0.8, s * 0.8);
        context.fill();
        context.stroke();
        context.beginPath();
        context.moveTo(-s * 0.4, -s * 0.4);
        context.lineTo(s * 0.4, s * 0.4);
        context.moveTo(s * 0.4, -s * 0.4);
        context.lineTo(-s * 0.4, s * 0.4);
        context.stroke();
    }

    context.restore();
}

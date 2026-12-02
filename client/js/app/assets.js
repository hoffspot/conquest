// Made by scripts/build-manifest.js (npm run build:manifest) from client/models/assets.json,
// don't edit: the models the game downloads only as they're wanted (not before it starts: that's
// manifest.js), each file with its size in bytes and a hash of its bytes, fetched as path?h=hash.
// `release` names this release's set of kept files (these and the manifest's data), which the
// page tells the service worker (client/sw.js), so it can let go of what no release in use lists.
// test/manifest.test.js checks it's up to date; generated/asset_streaming_plan.md, section 2,
// says what each field is for.

export const ASSETS = Object.freeze({
    release: "4c004bcce3",
    models: {
        "dungeon-rock-cave": {
            "tier": "demand",
            "label": "A cave's rock (ambientCG Rock028, CC0)",
            "files": [
                {
                    "path": "textures/dungeons/rock-cave-colour.ktx2",
                    "hash": "e40e48d9ba",
                    "bytes": 73932
                },
                {
                    "path": "textures/dungeons/rock-cave-normal.ktx2",
                    "hash": "bd0c2e356e",
                    "bytes": 341588
                }
            ]
        },
        "dungeon-ground-cave": {
            "tier": "demand",
            "label": "A cave's floor (ambientCG Ground022, CC0)",
            "files": [
                {
                    "path": "textures/dungeons/ground-cave-colour.ktx2",
                    "hash": "a8bcf0ec18",
                    "bytes": 77853
                },
                {
                    "path": "textures/dungeons/ground-cave-normal.ktx2",
                    "hash": "c076b4faf1",
                    "bytes": 337974
                }
            ]
        },
        "dungeon-ground-dug": {
            "tier": "demand",
            "label": "An outlaws' hideout's trodden earth (ambientCG Ground048, CC0)",
            "files": [
                {
                    "path": "textures/dungeons/ground-dug-colour.ktx2",
                    "hash": "148ac69cef",
                    "bytes": 75189
                },
                {
                    "path": "textures/dungeons/ground-dug-normal.ktx2",
                    "hash": "9cfc0fdf84",
                    "bytes": 330692
                }
            ]
        },
        "dungeon-rock-dug": {
            "tier": "demand",
            "label": "An outlaws' hideout's rock, dug out (Poly Haven quarry_wall, CC0)",
            "files": [
                {
                    "path": "textures/dungeons/rock-dug-colour.ktx2",
                    "hash": "d855a98de4",
                    "bytes": 70235
                },
                {
                    "path": "textures/dungeons/rock-dug-normal.ktx2",
                    "hash": "b2cf005f01",
                    "bytes": 330119
                }
            ]
        },
        "dungeon-timber": {
            "tier": "demand",
            "label": "Rough timber, its posts and beams (Poly Haven rough_wood, CC0)",
            "files": [
                {
                    "path": "textures/dungeons/timber-colour.ktx2",
                    "hash": "43c19d50a3",
                    "bytes": 70776
                },
                {
                    "path": "textures/dungeons/timber-normal.ktx2",
                    "hash": "dfc1005f28",
                    "bytes": 292993
                }
            ]
        },
        "dungeon-stone-temple": {
            "tier": "demand",
            "label": "An ancient temple's dressed stone (Poly Haven stone_brick_wall_001, CC0)",
            "files": [
                {
                    "path": "textures/dungeons/stone-temple-colour.ktx2",
                    "hash": "d2f5b31d4f",
                    "bytes": 71067
                },
                {
                    "path": "textures/dungeons/stone-temple-normal.ktx2",
                    "hash": "a8113370f4",
                    "bytes": 331851
                }
            ]
        },
        "dungeon-floor-temple": {
            "tier": "demand",
            "label": "An ancient temple's flagstones (Poly Haven large_grey_tiles, CC0)",
            "files": [
                {
                    "path": "textures/dungeons/floor-temple-colour.ktx2",
                    "hash": "fc8f0a3df1",
                    "bytes": 68164
                },
                {
                    "path": "textures/dungeons/floor-temple-normal.ktx2",
                    "hash": "f54249fcd4",
                    "bytes": 164892
                }
            ]
        },
        "dungeon-prop-barrel": {
            "tier": "demand",
            "label": "A barrel (Poly Haven wine_barrel_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/barrel.glb",
                    "hash": "7f31f6850e",
                    "bytes": 336240
                }
            ]
        },
        "dungeon-prop-crate": {
            "tier": "demand",
            "label": "A crate (Poly Haven wooden_crate_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/crate.glb",
                    "hash": "64859d5ea0",
                    "bytes": 171856
                }
            ]
        },
        "dungeon-prop-table": {
            "tier": "demand",
            "label": "A rough table (Poly Haven wooden_table_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/table.glb",
                    "hash": "ef90ea52e4",
                    "bytes": 88372
                }
            ]
        },
        "dungeon-prop-fire-pit": {
            "tier": "demand",
            "label": "A fire pit ringed with stones (Poly Haven stone_fire_pit, CC0)",
            "files": [
                {
                    "path": "models/dungeons/fire-pit.glb",
                    "hash": "c4bf5d7e55",
                    "bytes": 181832
                }
            ]
        },
        "dungeon-prop-boulder": {
            "tier": "demand",
            "label": "A fallen rock (Poly Haven moon_rock_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/boulder.glb",
                    "hash": "cd4ce0964a",
                    "bytes": 125108
                }
            ]
        },
        "dungeon-prop-bust": {
            "tier": "demand",
            "label": "A marble bust on its plinth (Poly Haven marble_bust_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bust.glb",
                    "hash": "6e26603511",
                    "bytes": 196328
                }
            ]
        },
        "dungeon-prop-axe": {
            "tier": "demand",
            "label": "A woodsman's axe (Poly Haven wooden_axe, CC0)",
            "files": [
                {
                    "path": "models/dungeons/axe.glb",
                    "hash": "ec9bf30477",
                    "bytes": 63124
                }
            ]
        },
        "dungeon-prop-vase": {
            "tier": "demand",
            "label": "A brass vase, an altar's (Poly Haven brass_vase_04, CC0)",
            "files": [
                {
                    "path": "models/dungeons/vase.glb",
                    "hash": "9624444604",
                    "bytes": 60480
                }
            ]
        },
        "dungeon-prop-table-plank": {
            "tier": "demand",
            "label": "A plank table (Poly Haven WoodenTable_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/table-plank.glb",
                    "hash": "31779a2ce4",
                    "bytes": 126824
                }
            ]
        },
        "dungeon-prop-table-low": {
            "tier": "demand",
            "label": "A low table (Poly Haven small_wooden_table_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/table-low.glb",
                    "hash": "9463e4796f",
                    "bytes": 60932
                }
            ]
        },
        "dungeon-prop-stool": {
            "tier": "demand",
            "label": "A stool (Poly Haven wooden_stool_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/stool.glb",
                    "hash": "835d17ca86",
                    "bytes": 71400
                }
            ]
        },
        "dungeon-prop-stool-low": {
            "tier": "demand",
            "label": "A low stool (Poly Haven wooden_stool_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/stool-low.glb",
                    "hash": "8efd52b629",
                    "bytes": 66772
                }
            ]
        },
        "dungeon-prop-stool-folding": {
            "tier": "demand",
            "label": "A folding stool (Poly Haven folding_wooden_stool, CC0)",
            "files": [
                {
                    "path": "models/dungeons/stool-folding.glb",
                    "hash": "f094aaa4a0",
                    "bytes": 86720
                }
            ]
        },
        "dungeon-prop-bench": {
            "tier": "demand",
            "label": "A settle (Poly Haven painted_wooden_bench, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bench.glb",
                    "hash": "c35507a598",
                    "bytes": 53576
                }
            ]
        },
        "dungeon-prop-chair-gothic": {
            "tier": "demand",
            "label": "A tall carved chair (Poly Haven WoodenChair_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/chair-gothic.glb",
                    "hash": "7e9f008967",
                    "bytes": 240728
                }
            ]
        },
        "dungeon-prop-bookshelf": {
            "tier": "demand",
            "label": "Shelves (Poly Haven wooden_bookshelf_worn, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bookshelf.glb",
                    "hash": "071e350762",
                    "bytes": 210464
                }
            ]
        },
        "dungeon-prop-shelf": {
            "tier": "demand",
            "label": "A narrow shelf (Poly Haven Shelf_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/shelf.glb",
                    "hash": "63dcf334eb",
                    "bytes": 40340
                }
            ]
        },
        "dungeon-prop-cabinet-gothic": {
            "tier": "demand",
            "label": "A carved cabinet (Poly Haven GothicCabinet_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/cabinet-gothic.glb",
                    "hash": "9ca3da8a12",
                    "bytes": 337880
                }
            ]
        },
        "dungeon-prop-ladder": {
            "tier": "demand",
            "label": "A step ladder (Poly Haven wooden_ladder_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/ladder.glb",
                    "hash": "e6cc098fc4",
                    "bytes": 89968
                }
            ]
        },
        "dungeon-prop-barrels": {
            "tier": "demand",
            "label": "Old barrels and a broken one's staves (Poly Haven wooden_barrels_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/barrels.glb",
                    "hash": "dc0fe4dabd",
                    "bytes": 426784
                }
            ],
            "pieces": {
                "barrel-old": [
                    "wooden_barrels_01_barrel01"
                ],
                "barrel-worn": [
                    "wooden_barrels_01_barrel02"
                ],
                "staves": [
                    "wooden_barrels_01_piece01",
                    "wooden_barrels_01_piece02",
                    "wooden_barrels_01_piece03",
                    "wooden_barrels_01_piece04",
                    "wooden_barrels_01_piece05",
                    "wooden_barrels_01_piece06",
                    "wooden_barrels_01_piece07",
                    "wooden_barrels_01_piece08",
                    "wooden_barrels_01_piece09",
                    "wooden_barrels_01_piece10",
                    "wooden_barrels_01_piece11",
                    "wooden_barrels_01_piece12",
                    "wooden_barrels_01_piece13",
                    "wooden_barrels_01_piece14",
                    "wooden_barrels_01_piece15",
                    "wooden_barrels_01_piece16",
                    "wooden_barrels_01_piece17"
                ]
            }
        },
        "dungeon-prop-crate-long": {
            "tier": "demand",
            "label": "A long crate with rope handles (Poly Haven wooden_crate_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/crate-long.glb",
                    "hash": "42f564dbfd",
                    "bytes": 177448
                }
            ]
        },
        "dungeon-prop-crate-big": {
            "tier": "demand",
            "label": "An iron-bound chest (Poly Haven wooden_military_crate, CC0)",
            "files": [
                {
                    "path": "models/dungeons/crate-big.glb",
                    "hash": "86b05942c7",
                    "bytes": 239848
                }
            ]
        },
        "dungeon-prop-bucket": {
            "tier": "demand",
            "label": "A bucket (Poly Haven wooden_bucket_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bucket.glb",
                    "hash": "f1ac46bcc0",
                    "bytes": 103080
                }
            ]
        },
        "dungeon-prop-bucket-wide": {
            "tier": "demand",
            "label": "A tub (Poly Haven wooden_bucket_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bucket-wide.glb",
                    "hash": "191e44f12c",
                    "bytes": 143608
                }
            ]
        },
        "dungeon-prop-basket": {
            "tier": "demand",
            "label": "A flat basket (Poly Haven wicker_basket_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/basket.glb",
                    "hash": "0bfac29109",
                    "bytes": 116156
                }
            ]
        },
        "dungeon-prop-basket-lidded": {
            "tier": "demand",
            "label": "A lidded basket (Poly Haven wicker_basket_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/basket-lidded.glb",
                    "hash": "de6c3618e4",
                    "bytes": 103856
                }
            ]
        },
        "dungeon-prop-goblets": {
            "tier": "demand",
            "label": "Brass goblets (Poly Haven brass_goblets, CC0)",
            "files": [
                {
                    "path": "models/dungeons/goblets.glb",
                    "hash": "9076db45fd",
                    "bytes": 147632
                }
            ],
            "pieces": {
                "goblet-a": [
                    "brass_goblet_01"
                ],
                "goblet-b": [
                    "brass_goblet_02"
                ],
                "goblet-c": [
                    "brass_goblet_03"
                ]
            }
        },
        "dungeon-prop-bowl": {
            "tier": "demand",
            "label": "A carved bowl (Poly Haven wooden_bowl_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bowl.glb",
                    "hash": "465513df9e",
                    "bytes": 46464
                }
            ]
        },
        "dungeon-prop-bowl-small": {
            "tier": "demand",
            "label": "A small bowl (Poly Haven wooden_bowl_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bowl-small.glb",
                    "hash": "d11248f810",
                    "bytes": 37912
                }
            ]
        },
        "dungeon-prop-spoon": {
            "tier": "demand",
            "label": "A spoon (Poly Haven wooden_spoon, CC0)",
            "files": [
                {
                    "path": "models/dungeons/spoon.glb",
                    "hash": "38d94fe2f6",
                    "bytes": 14208
                }
            ]
        },
        "dungeon-prop-plate": {
            "tier": "demand",
            "label": "A wooden plate (Poly Haven carved_wooden_plate, CC0)",
            "files": [
                {
                    "path": "models/dungeons/plate.glb",
                    "hash": "843fc9554e",
                    "bytes": 27256
                }
            ]
        },
        "dungeon-prop-board": {
            "tier": "demand",
            "label": "A board (Poly Haven wooden_cutting_board, CC0)",
            "files": [
                {
                    "path": "models/dungeons/board.glb",
                    "hash": "292d2ef07d",
                    "bytes": 31172
                }
            ]
        },
        "dungeon-prop-pot": {
            "tier": "demand",
            "label": "A lidded pot (Poly Haven ceramic_pot, CC0)",
            "files": [
                {
                    "path": "models/dungeons/pot.glb",
                    "hash": "8ecde0854b",
                    "bytes": 65308
                }
            ]
        },
        "dungeon-prop-pot-brass": {
            "tier": "demand",
            "label": "A cooking pot (Poly Haven brass_pot_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/pot-brass.glb",
                    "hash": "d7dc6a6d1f",
                    "bytes": 56796
                }
            ]
        },
        "dungeon-prop-pot-flat": {
            "tier": "demand",
            "label": "A shallow pot (Poly Haven brass_pot_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/pot-flat.glb",
                    "hash": "6401cac5d8",
                    "bytes": 55184
                }
            ]
        },
        "dungeon-prop-pot-clay": {
            "tier": "demand",
            "label": "A clay pot (Poly Haven planter_pot_clay, CC0)",
            "files": [
                {
                    "path": "models/dungeons/pot-clay.glb",
                    "hash": "187a3b2219",
                    "bytes": 52228
                }
            ]
        },
        "dungeon-prop-apple": {
            "tier": "demand",
            "label": "An apple (Poly Haven food_apple_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/apple.glb",
                    "hash": "476bfaf9fc",
                    "bytes": 23452
                }
            ]
        },
        "dungeon-prop-onion": {
            "tier": "demand",
            "label": "An onion (Poly Haven yellow_onion, CC0)",
            "files": [
                {
                    "path": "models/dungeons/onion.glb",
                    "hash": "48cb7ae584",
                    "bytes": 24656
                }
            ]
        },
        "dungeon-prop-sweet-potato": {
            "tier": "demand",
            "label": "A root (Poly Haven sweet_potato, CC0)",
            "files": [
                {
                    "path": "models/dungeons/sweet-potato.glb",
                    "hash": "e673a5ec82",
                    "bytes": 14368
                }
            ]
        },
        "dungeon-prop-pomegranate": {
            "tier": "demand",
            "label": "A pomegranate (Poly Haven food_pomegranate_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/pomegranate.glb",
                    "hash": "8068b71013",
                    "bytes": 23528
                }
            ]
        },
        "dungeon-prop-vase-antique": {
            "tier": "demand",
            "label": "A painted vase (Poly Haven antique_ceramic_vase_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/vase-antique.glb",
                    "hash": "f40d544c0c",
                    "bytes": 67912
                }
            ]
        },
        "dungeon-prop-vase-tall": {
            "tier": "demand",
            "label": "A tall vase (Poly Haven brass_vase_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/vase-tall.glb",
                    "hash": "128e0a3a6d",
                    "bytes": 79504
                }
            ]
        },
        "dungeon-prop-vase-brass": {
            "tier": "demand",
            "label": "A brass ewer (Poly Haven brass_vase_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/vase-brass.glb",
                    "hash": "1d2b8d9a94",
                    "bytes": 67540
                }
            ]
        },
        "dungeon-prop-vase-small": {
            "tier": "demand",
            "label": "A small vase (Poly Haven brass_vase_03, CC0)",
            "files": [
                {
                    "path": "models/dungeons/vase-small.glb",
                    "hash": "0e4e00e2f9",
                    "bytes": 48272
                }
            ]
        },
        "dungeon-prop-candlestick": {
            "tier": "demand",
            "label": "A candlestick (Poly Haven wooden_candlestick, CC0)",
            "files": [
                {
                    "path": "models/dungeons/candlestick.glb",
                    "hash": "86bca99b8a",
                    "bytes": 75796
                }
            ]
        },
        "dungeon-prop-candleholders": {
            "tier": "demand",
            "label": "Brass candleholders (Poly Haven brass_candleholders, CC0)",
            "files": [
                {
                    "path": "models/dungeons/candleholders.glb",
                    "hash": "22d54405b8",
                    "bytes": 257060
                }
            ],
            "pieces": {
                "candleholder-a": [
                    "brass_candleholder_01"
                ],
                "candleholder-b": [
                    "brass_candleholder_02"
                ],
                "candleholder-c": [
                    "brass_candleholder_03"
                ]
            }
        },
        "dungeon-prop-lantern": {
            "tier": "demand",
            "label": "A wooden lantern (Poly Haven wooden_lantern_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/lantern.glb",
                    "hash": "65dfbcc337",
                    "bytes": 113396
                }
            ]
        },
        "dungeon-prop-axe-long": {
            "tier": "demand",
            "label": "A long axe (Poly Haven wooden_axe_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/axe-long.glb",
                    "hash": "1e4605f297",
                    "bytes": 47532
                }
            ]
        },
        "dungeon-prop-axe-old": {
            "tier": "demand",
            "label": "An old axe (Poly Haven wooden_axe_03, CC0)",
            "files": [
                {
                    "path": "models/dungeons/axe-old.glb",
                    "hash": "486ef96324",
                    "bytes": 54652
                }
            ]
        },
        "dungeon-prop-hatchet": {
            "tier": "demand",
            "label": "A hatchet (Poly Haven hatchet, CC0)",
            "files": [
                {
                    "path": "models/dungeons/hatchet.glb",
                    "hash": "49ec39bd1b",
                    "bytes": 65852
                }
            ]
        },
        "dungeon-prop-pickaxe": {
            "tier": "demand",
            "label": "A pickaxe (Poly Haven picke_dirty_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/pickaxe.glb",
                    "hash": "b0c94519d0",
                    "bytes": 56804
                }
            ]
        },
        "dungeon-prop-spade": {
            "tier": "demand",
            "label": "A spade (Poly Haven rusted_spade_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/spade.glb",
                    "hash": "0ec7499fcd",
                    "bytes": 58288
                }
            ]
        },
        "dungeon-prop-hammer": {
            "tier": "demand",
            "label": "A hammer (Poly Haven cross_pein_hammer, CC0)",
            "files": [
                {
                    "path": "models/dungeons/hammer.glb",
                    "hash": "22ed81c31a",
                    "bytes": 26396
                }
            ]
        },
        "dungeon-prop-mallet": {
            "tier": "demand",
            "label": "A mallet (Poly Haven wooden_hammer_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/mallet.glb",
                    "hash": "f86abb3e36",
                    "bytes": 28956
                }
            ]
        },
        "dungeon-prop-saw": {
            "tier": "demand",
            "label": "A saw (Poly Haven handsaw_wood, CC0)",
            "files": [
                {
                    "path": "models/dungeons/saw.glb",
                    "hash": "64e156546f",
                    "bytes": 69140
                }
            ]
        },
        "dungeon-prop-estoc": {
            "tier": "demand",
            "label": "A long sword (Poly Haven antique_estoc, CC0)",
            "files": [
                {
                    "path": "models/dungeons/estoc.glb",
                    "hash": "634cfd0a17",
                    "bytes": 75552
                }
            ]
        },
        "dungeon-prop-dagger": {
            "tier": "demand",
            "label": "A dagger and its sheath (Poly Haven ornate_medieval_dagger, CC0)",
            "files": [
                {
                    "path": "models/dungeons/dagger.glb",
                    "hash": "02e7c2e586",
                    "bytes": 61508
                }
            ]
        },
        "dungeon-prop-mace": {
            "tier": "demand",
            "label": "A mace (Poly Haven ornate_medieval_mace, CC0)",
            "files": [
                {
                    "path": "models/dungeons/mace.glb",
                    "hash": "c736561d52",
                    "bytes": 90988
                }
            ]
        },
        "dungeon-prop-war-hammer": {
            "tier": "demand",
            "label": "A war hammer (Poly Haven ornate_war_hammer, CC0)",
            "files": [
                {
                    "path": "models/dungeons/war-hammer.glb",
                    "hash": "70e9c70a04",
                    "bytes": 68688
                }
            ]
        },
        "dungeon-prop-saber": {
            "tier": "demand",
            "label": "A sabre (Poly Haven wooden_handle_saber, CC0)",
            "files": [
                {
                    "path": "models/dungeons/saber.glb",
                    "hash": "927feb4b5d",
                    "bytes": 49960
                }
            ]
        },
        "dungeon-prop-shield-kite": {
            "tier": "demand",
            "label": "A kite shield (Poly Haven kite_shield, CC0)",
            "files": [
                {
                    "path": "models/dungeons/shield-kite.glb",
                    "hash": "461388a9d8",
                    "bytes": 238800
                }
            ]
        },
        "dungeon-prop-statue-gothic": {
            "tier": "demand",
            "label": "A crowned king's statue (Poly Haven gothic_statue, CC0)",
            "files": [
                {
                    "path": "models/dungeons/statue-gothic.glb",
                    "hash": "f4cb79f4e6",
                    "bytes": 455296
                }
            ]
        },
        "dungeon-prop-lion-head": {
            "tier": "demand",
            "label": "A bronze lion's head (Poly Haven lion_head, CC0)",
            "files": [
                {
                    "path": "models/dungeons/lion-head.glb",
                    "hash": "cc99a30f87",
                    "bytes": 185592
                }
            ]
        },
        "dungeon-prop-bull-head": {
            "tier": "demand",
            "label": "A bronze bull's head (Poly Haven bull_head, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bull-head.glb",
                    "hash": "e586d52d0e",
                    "bytes": 149172
                }
            ]
        },
        "dungeon-prop-horse-head": {
            "tier": "demand",
            "label": "A bronze horse's head (Poly Haven horse_head, CC0)",
            "files": [
                {
                    "path": "models/dungeons/horse-head.glb",
                    "hash": "aa50a9823d",
                    "bytes": 152904
                }
            ]
        },
        "dungeon-prop-cat-statue": {
            "tier": "demand",
            "label": "A stone cat (Poly Haven concrete_cat_statue, CC0)",
            "files": [
                {
                    "path": "models/dungeons/cat-statue.glb",
                    "hash": "5e21b1dff6",
                    "bytes": 90636
                }
            ]
        },
        "dungeon-prop-boulder-02": {
            "tier": "demand",
            "label": "A heap of broken rock (Poly Haven namaqualand_boulder_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/boulder-02.glb",
                    "hash": "95a964d76c",
                    "bytes": 247844
                }
            ]
        },
        "dungeon-prop-boulder-03": {
            "tier": "demand",
            "label": "A squared boulder (Poly Haven namaqualand_boulder_03, CC0)",
            "files": [
                {
                    "path": "models/dungeons/boulder-03.glb",
                    "hash": "698dae56df",
                    "bytes": 180604
                }
            ]
        },
        "dungeon-prop-boulder-04": {
            "tier": "demand",
            "label": "A lichened boulder (Poly Haven namaqualand_boulder_04, CC0)",
            "files": [
                {
                    "path": "models/dungeons/boulder-04.glb",
                    "hash": "2000146953",
                    "bytes": 193496
                }
            ]
        },
        "dungeon-prop-boulder-06": {
            "tier": "demand",
            "label": "A rounded boulder (Poly Haven namaqualand_boulder_06, CC0)",
            "files": [
                {
                    "path": "models/dungeons/boulder-06.glb",
                    "hash": "59c1afb148",
                    "bytes": 216364
                }
            ]
        },
        "dungeon-prop-mossy-rocks": {
            "tier": "demand",
            "label": "Mossy rocks (Poly Haven rock_moss_set_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/mossy-rocks.glb",
                    "hash": "32e919dd65",
                    "bytes": 391952
                }
            ],
            "pieces": {
                "mossrock-a": [
                    "rock_moss_set_01_rock01"
                ],
                "mossrock-b": [
                    "rock_moss_set_01_rock02"
                ],
                "mossrock-c": [
                    "rock_moss_set_01_rock03"
                ],
                "mossrock-d": [
                    "rock_moss_set_01_rock04"
                ],
                "mossrock-e": [
                    "rock_moss_set_01_rock05"
                ],
                "mossrock-f": [
                    "rock_moss_set_01_rock06"
                ]
            }
        },
        "dungeon-prop-mossy-rocks-2": {
            "tier": "demand",
            "label": "Mossy rocks (Poly Haven rock_moss_set_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/mossy-rocks-2.glb",
                    "hash": "0a6ad08773",
                    "bytes": 442212
                }
            ],
            "pieces": {
                "mossrock2-a": [
                    "rock_moss_set_02_rock07"
                ],
                "mossrock2-b": [
                    "rock_moss_set_02_rock08"
                ],
                "mossrock2-c": [
                    "rock_moss_set_02_rock09"
                ],
                "mossrock2-d": [
                    "rock_moss_set_02_rock10"
                ],
                "mossrock2-e": [
                    "rock_moss_set_02_rock11"
                ],
                "mossrock2-f": [
                    "rock_moss_set_02_rock12"
                ],
                "mossrock2-g": [
                    "rock_moss_set_02_rock13"
                ]
            }
        },
        "dungeon-prop-rock-a": {
            "tier": "demand",
            "label": "A rock (Poly Haven moon_rock_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/rock-a.glb",
                    "hash": "51f6caf41a",
                    "bytes": 266804
                }
            ]
        },
        "dungeon-prop-rock-b": {
            "tier": "demand",
            "label": "A rock (Poly Haven moon_rock_03, CC0)",
            "files": [
                {
                    "path": "models/dungeons/rock-b.glb",
                    "hash": "16c4bab31d",
                    "bytes": 48596
                }
            ]
        },
        "dungeon-prop-rock-c": {
            "tier": "demand",
            "label": "A rock (Poly Haven moon_rock_04, CC0)",
            "files": [
                {
                    "path": "models/dungeons/rock-c.glb",
                    "hash": "0d1c4a480f",
                    "bytes": 48508
                }
            ]
        },
        "dungeon-prop-rock-d": {
            "tier": "demand",
            "label": "A rock (Poly Haven moon_rock_05, CC0)",
            "files": [
                {
                    "path": "models/dungeons/rock-d.glb",
                    "hash": "d560896a49",
                    "bytes": 53900
                }
            ]
        },
        "dungeon-prop-rock-e": {
            "tier": "demand",
            "label": "A rock (Poly Haven moon_rock_06, CC0)",
            "files": [
                {
                    "path": "models/dungeons/rock-e.glb",
                    "hash": "557fbe5d49",
                    "bytes": 51576
                }
            ]
        },
        "dungeon-prop-rock-f": {
            "tier": "demand",
            "label": "A rock (Poly Haven moon_rock_07, CC0)",
            "files": [
                {
                    "path": "models/dungeons/rock-f.glb",
                    "hash": "de0b1f668e",
                    "bytes": 49684
                }
            ]
        },
        "dungeon-prop-rock-flat": {
            "tier": "demand",
            "label": "A flat rock (Poly Haven rock_07, CC0)",
            "files": [
                {
                    "path": "models/dungeons/rock-flat.glb",
                    "hash": "0f507e4e0e",
                    "bytes": 71032
                }
            ]
        },
        "dungeon-prop-rock-shard": {
            "tier": "demand",
            "label": "A shard of rock (Poly Haven rock_09, CC0)",
            "files": [
                {
                    "path": "models/dungeons/rock-shard.glb",
                    "hash": "d72afb4587",
                    "bytes": 57832
                }
            ]
        },
        "dungeon-prop-stone": {
            "tier": "demand",
            "label": "A stone (Poly Haven stone_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/stone.glb",
                    "hash": "b44591134d",
                    "bytes": 58004
                }
            ]
        },
        "dungeon-prop-pebbles": {
            "tier": "demand",
            "label": "Pebbles (Poly Haven namaqualand_stones_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/pebbles.glb",
                    "hash": "e699f14738",
                    "bytes": 71320
                }
            ],
            "pieces": {
                "pebble-a": [
                    "namaqualand_stones_01_a"
                ],
                "pebble-b": [
                    "namaqualand_stones_01_b"
                ],
                "pebble-c": [
                    "namaqualand_stones_01_c"
                ],
                "pebble-d": [
                    "namaqualand_stones_01_d"
                ],
                "pebble-e": [
                    "namaqualand_stones_01_e"
                ]
            }
        },
        "dungeon-prop-stones": {
            "tier": "demand",
            "label": "Stones (Poly Haven namaqualand_rocks_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/stones.glb",
                    "hash": "8b9301a211",
                    "bytes": 69112
                }
            ],
            "pieces": {
                "stone-a": [
                    "namaqualand_rocks_02_a"
                ],
                "stone-b": [
                    "namaqualand_rocks_02_b"
                ],
                "stone-c": [
                    "namaqualand_rocks_02_c"
                ],
                "stone-d": [
                    "namaqualand_rocks_02_d"
                ]
            }
        },
        "dungeon-prop-log": {
            "tier": "demand",
            "label": "A dead log (Poly Haven dead_tree_trunk, CC0)",
            "files": [
                {
                    "path": "models/dungeons/log.glb",
                    "hash": "9dc362ad42",
                    "bytes": 189176
                }
            ]
        },
        "dungeon-prop-log-big": {
            "tier": "demand",
            "label": "A fallen trunk (Poly Haven dead_tree_trunk_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/log-big.glb",
                    "hash": "942926a04a",
                    "bytes": 243200
                }
            ]
        },
        "dungeon-prop-root-single": {
            "tier": "demand",
            "label": "An old root (Poly Haven single_root, CC0)",
            "files": [
                {
                    "path": "models/dungeons/root-single.glb",
                    "hash": "87fe94a316",
                    "bytes": 115592
                }
            ]
        },
        "dungeon-prop-stump": {
            "tier": "demand",
            "label": "A stump (Poly Haven tree_stump_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/stump.glb",
                    "hash": "2c8688cc56",
                    "bytes": 213536
                }
            ]
        },
        "dungeon-prop-stump-2": {
            "tier": "demand",
            "label": "A stump (Poly Haven tree_stump_02, CC0)",
            "files": [
                {
                    "path": "models/dungeons/stump-2.glb",
                    "hash": "76492c0130",
                    "bytes": 208392
                }
            ]
        },
        "dungeon-prop-branches": {
            "tier": "demand",
            "label": "Dry branches (Poly Haven dry_branches_medium_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/branches.glb",
                    "hash": "ab6ae458a7",
                    "bytes": 176936
                }
            ],
            "pieces": {
                "branches-a": [
                    "dry_branches_medium_01_a"
                ],
                "branches-b": [
                    "dry_branches_medium_01_b"
                ],
                "branches-c": [
                    "dry_branches_medium_01_c"
                ]
            }
        },
        "dungeon-prop-bark": {
            "tier": "demand",
            "label": "Bark (Poly Haven bark_debris_01, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bark.glb",
                    "hash": "8ffc0ae848",
                    "bytes": 220280
                }
            ],
            "pieces": {
                "bark-a": [
                    "bark_debris_01_a"
                ],
                "bark-b": [
                    "bark_debris_01_b"
                ],
                "bark-c": [
                    "bark_debris_01_c"
                ],
                "bark-d": [
                    "bark_debris_01_d"
                ]
            }
        },
        "dungeon-prop-skull": {
            "tier": "demand",
            "label": "A skull (CDmir on OpenGameArt, CC0)",
            "files": [
                {
                    "path": "models/dungeons/skull.glb",
                    "hash": "e6acd8d4b2",
                    "bytes": 72956
                }
            ]
        },
        "dungeon-prop-bones": {
            "tier": "demand",
            "label": "Skulls and bones (Paul_Wortmann on OpenGameArt, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bones.glb",
                    "hash": "08203b9aa6",
                    "bytes": 176008
                }
            ],
            "pieces": {
                "skull-worn": [
                    "skull-worn"
                ],
                "skull-side": [
                    "skull-side"
                ],
                "skull-crossbones": [
                    "skull-crossbones"
                ],
                "bone-heap": [
                    "bone-heap"
                ],
                "skull-pile": [
                    "skull-pile"
                ],
                "bone": [
                    "bone"
                ]
            }
        },
        "dungeon-prop-rat": {
            "tier": "demand",
            "label": "A rat (Poly Haven street_rat, CC0)",
            "files": [
                {
                    "path": "models/dungeons/rat.glb",
                    "hash": "922a6588c3",
                    "bytes": 69292
                }
            ]
        },
        "dungeon-prop-cart": {
            "tier": "demand",
            "label": "A handcart (\"Wooden Cart\" by filip.hans.nyberg on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/cart.glb",
                    "hash": "5075f6df8d",
                    "bytes": 348000
                }
            ]
        },
        "dungeon-prop-wheelbarrow": {
            "tier": "demand",
            "label": "A wheelbarrow (\"Mining cart medieval\" by tijerin_art on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/wheelbarrow.glb",
                    "hash": "c59b676a15",
                    "bytes": 146804
                }
            ]
        },
        "dungeon-prop-cauldron": {
            "tier": "demand",
            "label": "A bronze cauldron (the Hunt Museum's Ballyscullion Bronze Cauldron, CC0)",
            "files": [
                {
                    "path": "models/dungeons/cauldron.glb",
                    "hash": "db532e3d57",
                    "bytes": 103404
                }
            ]
        },
        "dungeon-prop-chest-old": {
            "tier": "demand",
            "label": "An old chest (\"Old wooden chest\" by Tim0 on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/chest-old.glb",
                    "hash": "4ceadb0870",
                    "bytes": 193152
                }
            ]
        },
        "dungeon-prop-weapon-rack": {
            "tier": "demand",
            "label": "A weapon rack (\"Medieval weapon rack\" by JosueBorghi on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/weapon-rack.glb",
                    "hash": "a4c795b183",
                    "bytes": 55744
                }
            ]
        },
        "dungeon-prop-sword": {
            "tier": "demand",
            "label": "A sword (\"Sæbø / Thurmuth sword\" by JohnyNawalony on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/sword.glb",
                    "hash": "b9fab965ba",
                    "bytes": 63800
                }
            ]
        },
        "dungeon-prop-pelt": {
            "tier": "demand",
            "label": "A sheepskin (the Hunt Museum's Sheep Skin, CC0)",
            "files": [
                {
                    "path": "models/dungeons/pelt.glb",
                    "hash": "b1b288d862",
                    "bytes": 72528
                }
            ]
        },
        "dungeon-prop-sarcophagus-stone": {
            "tier": "demand",
            "label": "A stone sarcophagus (Minneapolis Institute of Art's Sarcophagus of Prince Yuan Mi, CC0)",
            "files": [
                {
                    "path": "models/dungeons/sarcophagus-stone.glb",
                    "hash": "ad34edf877",
                    "bytes": 273172
                }
            ]
        },
        "dungeon-prop-sarcophagus-painted": {
            "tier": "demand",
            "label": "A painted coffin (\"Sarcophagus of Hunefer\" by The Fitzwilliam Museum on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/sarcophagus-painted.glb",
                    "hash": "a0eab7c00a",
                    "bytes": 217476
                }
            ]
        },
        "dungeon-prop-guardian": {
            "tier": "demand",
            "label": "A winged guardian (the Smithsonian's Kneeling Winged Monster, CC0)",
            "files": [
                {
                    "path": "models/dungeons/guardian.glb",
                    "hash": "a51fbe1d5d",
                    "bytes": 260288
                }
            ]
        },
        "dungeon-prop-urn-face": {
            "tier": "demand",
            "label": "An urn (the Archaeological Museum in Kraków's Face urn (Virtual Małopolska), CC0)",
            "files": [
                {
                    "path": "models/dungeons/urn-face.glb",
                    "hash": "a00ff74bb0",
                    "bytes": 224628
                }
            ]
        },
        "dungeon-prop-urn-carved": {
            "tier": "demand",
            "label": "A carved urn (\"Urn (cinerarium)\" by The Fitzwilliam Museum on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/urn-carved.glb",
                    "hash": "9bba57731c",
                    "bytes": 77300
                }
            ]
        },
        "dungeon-prop-bronze-vessel": {
            "tier": "demand",
            "label": "A bronze vessel (the Smithsonian's Square lidded ritual wine container (fangyi), CC0)",
            "files": [
                {
                    "path": "models/dungeons/bronze-vessel.glb",
                    "hash": "cd0b858f83",
                    "bytes": 166532
                }
            ]
        },
        "dungeon-prop-basin": {
            "tier": "demand",
            "label": "A clay basin (\"Etruscan brazier\" by GlobalDigitalHeritage on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/basin.glb",
                    "hash": "8ffaa3fe4e",
                    "bytes": 168440
                }
            ]
        },
        "dungeon-prop-mushrooms": {
            "tier": "demand",
            "label": "Mushrooms (\"Leponogi Goban Boletus calopus\" by Prirodoslovni_muzej_Slovenije on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/mushrooms.glb",
                    "hash": "cb758f07c0",
                    "bytes": 229612
                }
            ]
        },
        "dungeon-prop-fungus": {
            "tier": "demand",
            "label": "Bracket fungus on a branch (\"Some kind of Fungus\" by nebulousflynn on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/fungus.glb",
                    "hash": "62ce8c1a58",
                    "bytes": 78548
                }
            ]
        },
        "dungeon-prop-wolf-skull": {
            "tier": "demand",
            "label": "A wolf's skull (the Virtual Museums of Małopolska's wolf skull, CC0)",
            "files": [
                {
                    "path": "models/dungeons/wolf-skull.glb",
                    "hash": "26a8003ad8",
                    "bytes": 252788
                }
            ]
        },
        "dungeon-prop-bear-skull": {
            "tier": "demand",
            "label": "A cave bear's skull (\"Vertebrate: Ursus spelaeus (PRI 50009)\" by Digital Atlas of Ancient Life on Sketchfab, CC0)",
            "files": [
                {
                    "path": "models/dungeons/bear-skull.glb",
                    "hash": "c48a45cd6d",
                    "bytes": 149968
                }
            ]
        },
        "dungeon-prop-cow-skull": {
            "tier": "demand",
            "label": "A cow's skull (\"Cow Skull\" by IsraelK on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/cow-skull.glb",
                    "hash": "7d3667b6e8",
                    "bytes": 130004
                }
            ]
        },
        "dungeon-prop-stag-skull": {
            "tier": "demand",
            "label": "A stag's skull (\"Deer Skull - Photoscan\" by Dmitry Schnein on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/stag-skull.glb",
                    "hash": "55dbb5a11f",
                    "bytes": 136772
                }
            ]
        },
        "dungeon-prop-sheep-skull": {
            "tier": "demand",
            "label": "A ram's skull (\"sheep skull 3D scan\" by Model Thomas (daaanin) on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/sheep-skull.glb",
                    "hash": "d644ee69bd",
                    "bytes": 267388
                }
            ]
        },
        "dungeon-prop-ribcage": {
            "tier": "demand",
            "label": "A ribcage (\"Rib Cage_Human Skeleton\" (3DPX-016836) by My Segmenter on NIH 3D, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/ribcage.glb",
                    "hash": "74ccc89661",
                    "bytes": 49484
                }
            ]
        },
        "dungeon-prop-pelvis": {
            "tier": "demand",
            "label": "A pelvis (the Human Reference Atlas's male pelvis (v1.3), CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/pelvis.glb",
                    "hash": "98edeec2e7",
                    "bytes": 65008
                }
            ]
        },
        "dungeon-prop-sword-arming": {
            "tier": "demand",
            "label": "An arming sword (\"Arming Sword\" by FlukierJupiter on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/sword-arming.glb",
                    "hash": "0e69768d29",
                    "bytes": 74488
                }
            ]
        },
        "dungeon-prop-sword-long": {
            "tier": "demand",
            "label": "A long sword (\"Long Sword\" by FlukierJupiter on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/sword-long.glb",
                    "hash": "e8cce20d4d",
                    "bytes": 55916
                }
            ]
        },
        "dungeon-prop-claymore": {
            "tier": "demand",
            "label": "A claymore (\"Claymore\" by FlukierJupiter on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/claymore.glb",
                    "hash": "12e5427bdf",
                    "bytes": 102132
                }
            ]
        },
        "dungeon-prop-zweihander": {
            "tier": "demand",
            "label": "A two-handed sword (\"Zweihänder\" by FlukierJupiter on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/zweihander.glb",
                    "hash": "ea8e247f2e",
                    "bytes": 96840
                }
            ]
        },
        "dungeon-prop-sword-chevalier": {
            "tier": "demand",
            "label": "A knight's sword (\"Chevalier Sword\" by rubenve on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/sword-chevalier.glb",
                    "hash": "0eb1c0b6df",
                    "bytes": 153200
                }
            ]
        },
        "dungeon-prop-sword-rack": {
            "tier": "demand",
            "label": "A rack of long swords (\"Long Sword Rack\" by Multipainkiller Studio on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/sword-rack.glb",
                    "hash": "bf260dd4e8",
                    "bytes": 147384
                }
            ]
        },
        "dungeon-prop-grindstone": {
            "tier": "demand",
            "label": "A grindstone (\"Asset03 Medieval Grindstone\" by Margot D. on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/grindstone.glb",
                    "hash": "a0040c7c88",
                    "bytes": 119516
                }
            ]
        },
        "dungeon-prop-barbuta": {
            "tier": "demand",
            "label": "A barbute (\"Barbuta Helmet\" by Multipainkiller Studio on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/barbuta.glb",
                    "hash": "1745fe6fd4",
                    "bytes": 76572
                }
            ]
        },
        "dungeon-prop-barbuta-visored": {
            "tier": "demand",
            "label": "A visored barbute (\"Visored Barbuta Helmet\" by Multipainkiller Studio on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/barbuta-visored.glb",
                    "hash": "4da3f04b82",
                    "bytes": 109492
                }
            ]
        },
        "dungeon-prop-great-helm": {
            "tier": "demand",
            "label": "A great helm (\"Great Helm\" by Ole Gunnar Isager on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/great-helm.glb",
                    "hash": "40ae866129",
                    "bytes": 125092
                }
            ]
        },
        "dungeon-prop-shield-heater": {
            "tier": "demand",
            "label": "A heater shield (\"Heater Shield\" by FlukierJupiter on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/shield-heater.glb",
                    "hash": "89c7e432b8",
                    "bytes": 69824
                }
            ]
        },
        "dungeon-prop-book-open": {
            "tier": "demand",
            "label": "An open book (\"Medieval Open Book 1\" by J0Y on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/book-open.glb",
                    "hash": "1aff107711",
                    "bytes": 68992
                }
            ]
        },
        "dungeon-prop-books": {
            "tier": "demand",
            "label": "A stack of books (\"Medieval Book Stack\" by GetDeadEntertainment on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/books.glb",
                    "hash": "bea8eeca08",
                    "bytes": 212236
                }
            ]
        },
        "dungeon-prop-quill": {
            "tier": "demand",
            "label": "A quill and inkpot (\"Quill\" by FlukierJupiter on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/quill.glb",
                    "hash": "e262cc528b",
                    "bytes": 42568
                }
            ]
        },
        "dungeon-prop-scroll": {
            "tier": "demand",
            "label": "A scroll (\"Scroll\" by FlukierJupiter on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/scroll.glb",
                    "hash": "369b8cbf60",
                    "bytes": 54408
                }
            ]
        },
        "dungeon-prop-hourglass": {
            "tier": "demand",
            "label": "An hourglass (\"Hour Glass\" by FlukierJupiter on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/hourglass.glb",
                    "hash": "9727003f35",
                    "bytes": 110216
                }
            ]
        },
        "dungeon-prop-crystal-ball": {
            "tier": "demand",
            "label": "A crystal ball on its stand (\"Magic crystal ball\" by terpsichore on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/crystal-ball.glb",
                    "hash": "da238e588a",
                    "bytes": 87800
                }
            ]
        },
        "dungeon-prop-globe-celestial": {
            "tier": "demand",
            "label": "A celestial globe (the Virtual Museums of Małopolska's celestial globe, CC0)",
            "files": [
                {
                    "path": "models/dungeons/globe-celestial.glb",
                    "hash": "d5658cec1d",
                    "bytes": 294592
                }
            ]
        },
        "dungeon-prop-alembic": {
            "tier": "demand",
            "label": "An alembic (\"Alembic\" by FlukierJupiter on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/alembic.glb",
                    "hash": "2108da29bb",
                    "bytes": 113628
                }
            ]
        },
        "dungeon-prop-bottle-magic": {
            "tier": "demand",
            "label": "A stoppered flask (\"Magic Bottle 01\" by Multipainkiller Studio on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/bottle-magic.glb",
                    "hash": "71736fe871",
                    "bytes": 101916
                }
            ]
        },
        "dungeon-prop-bottle-magic-2": {
            "tier": "demand",
            "label": "A round flask (\"Magic Bottle 02\" by Multipainkiller Studio on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/bottle-magic-2.glb",
                    "hash": "1dfbf2f726",
                    "bytes": 101552
                }
            ]
        },
        "dungeon-prop-mortar": {
            "tier": "demand",
            "label": "A bronze mortar (the Virtual Museums of Małopolska's pharmaceutical mortar (Wawel Royal Castle), CC0)",
            "files": [
                {
                    "path": "models/dungeons/mortar.glb",
                    "hash": "2a7ad80053",
                    "bytes": 60020
                }
            ]
        },
        "dungeon-prop-albarello": {
            "tier": "demand",
            "label": "An apothecary's jar (the Virtual Museums of Małopolska's apothecary albarello (the Museum of Pharmacy, Kraków), CC0)",
            "files": [
                {
                    "path": "models/dungeons/albarello.glb",
                    "hash": "cc22332d0e",
                    "bytes": 52844
                }
            ]
        },
        "dungeon-prop-hauberk": {
            "tier": "demand",
            "label": "A mail shirt (\"Hauberk\" by askei on Sketchfab, CC BY 4.0)",
            "files": [
                {
                    "path": "models/dungeons/hauberk.glb",
                    "hash": "c76c60fdd1",
                    "bytes": 58576
                }
            ]
        },
        "chest": {
            "tier": "near",
            "label": "A treasure chest, thrown open on a place's spoils (the JMI 3D Toolkit's, MIT)",
            "files": [
                {
                    "path": "models/jmi/chest.glb",
                    "hash": "7bdf812b68",
                    "bytes": 178404
                }
            ]
        },
        "siege-catapult": {
            "tier": "demand",
            "label": "A town's catapult, rolled out against the Behemoth (Kenney's Castle Kit, CC0)",
            "files": [
                {
                    "path": "models/kenney/siege-catapult.glb",
                    "hash": "cc2bc65ade",
                    "bytes": 93716
                }
            ]
        },
        "siege-catapult-wrecked": {
            "tier": "demand",
            "label": "A catapult wrecked (Kenney's Castle Kit, CC0)",
            "files": [
                {
                    "path": "models/kenney/siege-catapult-demolished.glb",
                    "hash": "3da1c1b282",
                    "bytes": 78836
                }
            ]
        },
        "siege-ballista": {
            "tier": "demand",
            "label": "A town's ballista, rolled out against the Behemoth (Kenney's Castle Kit, CC0)",
            "files": [
                {
                    "path": "models/kenney/siege-ballista.glb",
                    "hash": "d3b3c9d481",
                    "bytes": 72164
                }
            ]
        },
        "siege-ballista-wrecked": {
            "tier": "demand",
            "label": "A ballista wrecked (Kenney's Castle Kit, CC0)",
            "files": [
                {
                    "path": "models/kenney/siege-ballista-demolished.glb",
                    "hash": "d7a4ff61b0",
                    "bytes": 62160
                }
            ]
        },
        "basis-transcoder": {
            "tier": "demand",
            "label": "The Basis Universal transcoder, which models' KTX2 textures are read with (Binomial, Apache 2.0)",
            "files": [
                {
                    "path": "vendor/three-r186/addons/libs/basis/basis_transcoder.js",
                    "hash": "8478b5b6d6",
                    "bytes": 57529
                },
                {
                    "path": "vendor/three-r186/addons/libs/basis/basis_transcoder.wasm",
                    "hash": "6cf17dc889",
                    "bytes": 527333
                }
            ]
        },
        "beast-dreadthorn": {
            "tier": "demand",
            "label": "The Dreadthorn (HuyKhoi2407's Dreadthorn Dragon, from Superhive: used with permission; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/dreadthorn.bin",
                    "hash": "84f164271a",
                    "bytes": 5064728
                }
            ]
        },
        "beast-werewolf": {
            "tier": "demand",
            "label": "The werewolf (Werewolf - Mythical Creature, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/werewolf-2.bin",
                    "hash": "22a687b80e",
                    "bytes": 3396100
                }
            ]
        },
        "beast-werewolf-skins": {
            "tier": "demand",
            "label": "The werewolf's other skins: dusk, ash, russet, moonfang and rotten (Werewolf - Mythical Creature, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/werewolf.dusk.bin",
                    "hash": "9a800655fc",
                    "bytes": 222760
                },
                {
                    "path": "models/beasts/werewolf.ash.bin",
                    "hash": "dc97f32a56",
                    "bytes": 253528
                },
                {
                    "path": "models/beasts/werewolf.russet.bin",
                    "hash": "575135eab7",
                    "bytes": 244672
                },
                {
                    "path": "models/beasts/werewolf.moonfang.bin",
                    "hash": "fd74f86d34",
                    "bytes": 380432
                },
                {
                    "path": "models/beasts/werewolf.rotten.bin",
                    "hash": "ce58a9f771",
                    "bytes": 1565632
                }
            ]
        },
        "beast-centipede": {
            "tier": "demand",
            "label": "The centipede (Centipede Monster-V2, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/centipede.bin",
                    "hash": "410241ea10",
                    "bytes": 4492948
                }
            ]
        },
        "beast-ant-monster": {
            "tier": "demand",
            "label": "The Ant Monster (Ant Monster V1b, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/ant-monster.bin",
                    "hash": "2fa9870381",
                    "bytes": 4234780
                }
            ]
        },
        "beast-ant": {
            "tier": "demand",
            "label": "The ant (Ant V2, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/ant.bin",
                    "hash": "39b3992aea",
                    "bytes": 2254056
                }
            ]
        },
        "beast-dungeon-spider": {
            "tier": "demand",
            "label": "The Dungeon Spider (Spider V3, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/dungeon-spider.bin",
                    "hash": "42cdb2e324",
                    "bytes": 3032976
                }
            ]
        },
        "beast-elite-dungeon-spider": {
            "tier": "demand",
            "label": "The Elite Dungeon Spider (Spider V6a, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/elite-dungeon-spider.bin",
                    "hash": "ea51414227",
                    "bytes": 2971936
                }
            ]
        },
        "beast-dungeon-scorpion": {
            "tier": "demand",
            "label": "The Dungeon Scorpion (Scorpion V5d, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/dungeon-scorpion.bin",
                    "hash": "89e5ec6908",
                    "bytes": 3484652
                }
            ]
        },
        "beast-giant-cockroach": {
            "tier": "demand",
            "label": "The Giant Cockroach (Medhue's Cockroach, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/giant-cockroach.bin",
                    "hash": "cf34697680",
                    "bytes": 1659400
                }
            ]
        },
        "beast-dungeon-wasp": {
            "tier": "demand",
            "label": "The Dungeon Wasp (Vespa Titanus Giant Wasp, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/dungeon-wasp.bin",
                    "hash": "800f9e071f",
                    "bytes": 2518248
                }
            ]
        },
        "beast-black-widow": {
            "tier": "demand",
            "label": "The Black Widow (Medhue's Black Widow, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/black-widow.bin",
                    "hash": "061449defd",
                    "bytes": 2743012
                }
            ]
        },
        "beast-greater-demon": {
            "tier": "demand",
            "label": "The Greater Demon (Gloomy Demon, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/greater-demon.bin",
                    "hash": "aeeec643c3",
                    "bytes": 2365312
                }
            ]
        },
        "beast-fiend": {
            "tier": "demand",
            "label": "The Fiend (Monster4, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/fiend.bin",
                    "hash": "a576200042",
                    "bytes": 3821552
                }
            ]
        },
        "beast-fiend-skins": {
            "tier": "demand",
            "label": "The Fiend's other skins: pale and ash (Monster4, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/fiend.pale.bin",
                    "hash": "0355d9921b",
                    "bytes": 175724
                },
                {
                    "path": "models/beasts/fiend.ash.bin",
                    "hash": "25f4cc4790",
                    "bytes": 174108
                }
            ]
        },
        "beast-flayling": {
            "tier": "demand",
            "label": "The Flayling (Monster1, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/flayling.bin",
                    "hash": "28d7bef4d5",
                    "bytes": 1407500
                }
            ]
        },
        "beast-cinder-husk": {
            "tier": "demand",
            "label": "The Cinder Husk (Monster1, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/cinder-husk.bin",
                    "hash": "fa9aa7b74e",
                    "bytes": 1515380
                }
            ]
        },
        "beast-pyre-acolyte": {
            "tier": "demand",
            "label": "The Pyre Acolyte (Monster1, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/pyre-acolyte.bin",
                    "hash": "e857114009",
                    "bytes": 2612428
                }
            ]
        },
        "beast-ossuary-priest": {
            "tier": "demand",
            "label": "The Ossuary Priest (Monster1, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/ossuary-priest.bin",
                    "hash": "fb6f75d80a",
                    "bytes": 2726372
                }
            ]
        },
        "beast-dirge-warden": {
            "tier": "demand",
            "label": "The Dirge Warden (Monster1, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/dirge-warden.bin",
                    "hash": "bb542886ed",
                    "bytes": 2720960
                }
            ]
        },
        "beast-flayed-hierarch": {
            "tier": "demand",
            "label": "The Flayed Hierarch (Monster1, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/flayed-hierarch.bin",
                    "hash": "0378b4ee40",
                    "bytes": 3003804
                }
            ]
        },
        "beast-slag-gorger": {
            "tier": "demand",
            "label": "The Slag Gorger (Monster2, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/slag-gorger.bin",
                    "hash": "ee6d0886f0",
                    "bytes": 2071096
                }
            ]
        },
        "beast-forge-brute": {
            "tier": "demand",
            "label": "The Forge Brute (Monster2, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/forge-brute.bin",
                    "hash": "1512947d94",
                    "bytes": 2206040
                }
            ]
        },
        "beast-chained-glutton": {
            "tier": "demand",
            "label": "The Chained Glutton (Monster2, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/chained-glutton.bin",
                    "hash": "d77306d751",
                    "bytes": 2501552
                }
            ]
        },
        "beast-bloat-gorger": {
            "tier": "demand",
            "label": "The Bloat Gorger (Monster2, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/bloat-gorger.bin",
                    "hash": "b7dfa9c5de",
                    "bytes": 2072488
                }
            ]
        },
        "beast-pit-ravager": {
            "tier": "demand",
            "label": "The Pit Ravager (Monster2, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/pit-ravager.bin",
                    "hash": "ef5d1e2174",
                    "bytes": 2208240
                }
            ]
        },
        "beast-gorger-warlord": {
            "tier": "demand",
            "label": "The Gorger Warlord (Monster2, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/gorger-warlord.bin",
                    "hash": "b7d4a362fb",
                    "bytes": 2854240
                }
            ]
        },
        "beast-henchman": {
            "tier": "demand",
            "label": "The Pit henchman (Andrew Ermakov's Monster3 \"Villain's Henchman\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/henchman.bin",
                    "hash": "255ebec1ab",
                    "bytes": 1550700
                }
            ]
        },
        "beast-henchman-skins": {
            "tier": "demand",
            "label": "The Pit henchman's other skins: bone, blood and bile (Andrew Ermakov's Monster3 \"Villain's Henchman\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/henchman.bone.bin",
                    "hash": "e24341edfd",
                    "bytes": 161904
                },
                {
                    "path": "models/beasts/henchman.blood.bin",
                    "hash": "ac8bc6453a",
                    "bytes": 158344
                },
                {
                    "path": "models/beasts/henchman.bile.bin",
                    "hash": "56852329b6",
                    "bytes": 161760
                }
            ]
        },
        "beast-hellwalker": {
            "tier": "demand",
            "label": "A hell's walkers (Andrew Ermakov's Monster4 \"Walking Villain\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/hellwalker.bin",
                    "hash": "d3f8197912",
                    "bytes": 1710232
                }
            ]
        },
        "beast-hellwalker-skins": {
            "tier": "demand",
            "label": "A hell's walkers' other skins: ash, bile, brimstone and char (Andrew Ermakov's Monster4 \"Walking Villain\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/hellwalker.ash.bin",
                    "hash": "82f9be1c0e",
                    "bytes": 175976
                },
                {
                    "path": "models/beasts/hellwalker.bile.bin",
                    "hash": "5d7d80e1e2",
                    "bytes": 167616
                },
                {
                    "path": "models/beasts/hellwalker.brimstone.bin",
                    "hash": "c8681d7998",
                    "bytes": 178192
                },
                {
                    "path": "models/beasts/hellwalker.char.bin",
                    "hash": "2596ebc2fb",
                    "bytes": 170464
                }
            ]
        },
        "beast-infernal": {
            "tier": "demand",
            "label": "The Lord of the Pit, the Infernal Demon (Lilpupinduy's \"Infernal Demon RIG\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/infernal.bin",
                    "hash": "478ba02cdb",
                    "bytes": 5190372
                }
            ]
        },
        "beast-infernal-skins": {
            "tier": "demand",
            "label": "The Infernal Demon's other skin: dark, its glow green, kept for something rarer than the Pit's lord (Lilpupinduy's \"Infernal Demon RIG\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/infernal.dark.bin",
                    "hash": "b581b0088b",
                    "bytes": 583128
                }
            ]
        },
        "beast-golem": {
            "tier": "demand",
            "label": "The Stone Golem (Alexander Lenski's \"Armored Stone Golem - Dark Fantasy Boss\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/golem.bin",
                    "hash": "9476898d76",
                    "bytes": 4421184
                }
            ]
        },
        "beast-golem-skins": {
            "tier": "demand",
            "label": "The Stone Golem's other skins: ember, moss and frost (Alexander Lenski's \"Armored Stone Golem - Dark Fantasy Boss\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/golem.ember.bin",
                    "hash": "fcb741aaf1",
                    "bytes": 520180
                },
                {
                    "path": "models/beasts/golem.moss.bin",
                    "hash": "ba756739e4",
                    "bytes": 534492
                },
                {
                    "path": "models/beasts/golem.frost.bin",
                    "hash": "03f9fcadfa",
                    "bytes": 522892
                }
            ]
        },
        "beast-orc-king": {
            "tier": "demand",
            "label": "The Orc King (Snake|3D's modular orc, bought on Fab, its fall Mesh2Motion's (CC0): used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/orc-king-2.bin",
                    "hash": "d49402a199",
                    "bytes": 4888688
                }
            ]
        },
        "beast-orc-king-skins": {
            "tier": "demand",
            "label": "The Orc King's other skins: brown and red (Snake|3D's modular orc, bought on Fab, its fall Mesh2Motion's (CC0): used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/orc-king-2.brown.bin",
                    "hash": "c3113834f0",
                    "bytes": 259648
                },
                {
                    "path": "models/beasts/orc-king-2.red.bin",
                    "hash": "f6a49d61db",
                    "bytes": 257944
                }
            ]
        },
        "beast-orc-warlord": {
            "tier": "demand",
            "label": "The Orc Warlord, a cave's boss (Snake|3D's modular orc, bought on Fab, its fall Mesh2Motion's (CC0): used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/orc-warlord-2.bin",
                    "hash": "7802fbbb8f",
                    "bytes": 3964864
                }
            ]
        },
        "beast-orc-reaver": {
            "tier": "demand",
            "label": "The Orc Reaver, an outlaws' hideout's boss (Snake|3D's modular orc, bought on Fab, its fall Mesh2Motion's (CC0): used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/orc-reaver-2.bin",
                    "hash": "1e33169981",
                    "bytes": 4031556
                }
            ]
        },
        "beast-kaiju": {
            "tier": "demand",
            "label": "The Kaiju (HuyKhoi2407's Kaiju, bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/kaiju.bin",
                    "hash": "d1ca11cfe4",
                    "bytes": 3859268
                }
            ]
        },
        "beast-cerberus": {
            "tier": "demand",
            "label": "The cerberus (Panchenko Lyudmila's \"Cerberus\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/cerberus-2.bin",
                    "hash": "801793dca3",
                    "bytes": 5091316
                }
            ]
        },
        "beast-cerberus-skins": {
            "tier": "demand",
            "label": "The cerberus's other skins: dark and ash (Panchenko Lyudmila's \"Cerberus\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/cerberus.dark.bin",
                    "hash": "a0250dbc3b",
                    "bytes": 1533204
                },
                {
                    "path": "models/beasts/cerberus.ash.bin",
                    "hash": "36a1ac8c7c",
                    "bytes": 1467348
                }
            ]
        },
        "beast-horse": {
            "tier": "demand",
            "label": "The horse players ride, its saddle, bridle and reins and its two manes (Malbers Animations' \"Horse Animset Pro\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/horse-2.bin",
                    "hash": "d5ca52decd",
                    "bytes": 3586152
                }
            ]
        },
        "beast-horse-skins": {
            "tier": "demand",
            "label": "The horse's other coats: grey, dapple grey, palomino and white (Malbers Animations' \"Horse Animset Pro\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/horse.gray.bin",
                    "hash": "828468a6c4",
                    "bytes": 154976
                },
                {
                    "path": "models/beasts/horse.dapple.bin",
                    "hash": "d9a4215a82",
                    "bytes": 156008
                },
                {
                    "path": "models/beasts/horse.palomino.bin",
                    "hash": "3c37f6a08e",
                    "bytes": 119064
                },
                {
                    "path": "models/beasts/horse.white.bin",
                    "hash": "68070e00f1",
                    "bytes": 163680
                }
            ]
        },
        "beast-horse-rider": {
            "tier": "demand",
            "label": "A rider's clips on a horse: mounting, riding each gait, flinching, thrown and getting down (Malbers Animations' \"Horse Animset Pro\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/horse-rider.bin",
                    "hash": "8b5d9e4104",
                    "bytes": 2136720
                }
            ]
        },
        "beast-demon-boss": {
            "tier": "demand",
            "label": "The Demon Boss (Panchenko Lyudmila's \"DemonBoss\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/demon-boss.bin",
                    "hash": "bb671243a0",
                    "bytes": 3072396
                }
            ]
        },
        "beast-demon-boss-skins": {
            "tier": "demand",
            "label": "The Demon Boss's other skins: blue and green (Panchenko Lyudmila's \"DemonBoss\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/demon-boss.blue.bin",
                    "hash": "8033d22266",
                    "bytes": 1430264
                },
                {
                    "path": "models/beasts/demon-boss.green.bin",
                    "hash": "acc0e80318",
                    "bytes": 1423964
                }
            ]
        },
        "beast-order": {
            "tier": "demand",
            "label": "The Order of the Bell: its brothers in white, its armour, helms and arms (Naked Singularity Studio's \"Templar Army\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/order.bin",
                    "hash": "68e39ddf81",
                    "bytes": 7833320
                }
            ]
        },
        "beast-order-skins": {
            "tier": "demand",
            "label": "The Order of the Bell's other liveries: its initiates' olive and the Black Choir's black (Naked Singularity Studio's \"Templar Army\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/order.initiate.bin",
                    "hash": "139c12df12",
                    "bytes": 570740
                },
                {
                    "path": "models/beasts/order.choir.bin",
                    "hash": "db8f2cf245",
                    "bytes": 539936
                }
            ]
        },
        "beast-order-mounted": {
            "tier": "demand",
            "label": "The Order of the Bell's riders: a knight of the Bell on a barded warhorse, rider and horse in one (Naked Singularity Studio's \"Templar Army\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/order-mounted.bin",
                    "hash": "be14aaf6b4",
                    "bytes": 12525104
                }
            ]
        },
        "beast-order-mounted-skins": {
            "tier": "demand",
            "label": "The Order of the Bell's riders' other livery: the Black Choir's black (Naked Singularity Studio's \"Templar Army\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/order-mounted.choir.bin",
                    "hash": "db8f2cf245",
                    "bytes": 539936
                }
            ]
        },
        "beast-prior": {
            "tier": "demand",
            "label": "The Prior of the Bell (Alexander Lenski's \"Cathedral Guardian\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/prior-3.bin",
                    "hash": "49b1147aa9",
                    "bytes": 4620592
                }
            ]
        },
        "beast-prior-skins": {
            "tier": "demand",
            "label": "The Prior of the Bell's other skins: umber, pale and iron (Alexander Lenski's \"Cathedral Guardian\", bought on Fab: used with the permission its Standard License gives; client/models/beasts/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/beasts/prior.umber.bin",
                    "hash": "c7a7bb1d51",
                    "bytes": 509228
                },
                {
                    "path": "models/beasts/prior.pale.bin",
                    "hash": "1f0141b913",
                    "bytes": 485860
                },
                {
                    "path": "models/beasts/prior.iron.bin",
                    "hash": "cc59f66141",
                    "bytes": 475948
                }
            ]
        },
        "dungeon-earth-nest": {
            "tier": "demand",
            "label": "An ants' nest's dug earth, scored by their digging (Poly Haven excavated_soil_wall, CC0)",
            "files": [
                {
                    "path": "textures/dungeons/earth-nest-colour.ktx2",
                    "hash": "453f9e1be4",
                    "bytes": 65912
                },
                {
                    "path": "textures/dungeons/earth-nest-normal.ktx2",
                    "hash": "61cbe1e87d",
                    "bytes": 338556
                }
            ]
        },
        "dungeon-ground-nest": {
            "tier": "demand",
            "label": "An ants' nest's trodden red earth, cracked and stony (Poly Haven red_mud_stones, CC0)",
            "files": [
                {
                    "path": "textures/dungeons/ground-nest-colour.ktx2",
                    "hash": "ea189a1f9e",
                    "bytes": 71155
                },
                {
                    "path": "textures/dungeons/ground-nest-normal.ktx2",
                    "hash": "4a6c49cef2",
                    "bytes": 334198
                }
            ]
        },
        "scenery-bellhaven": {
            "tier": "demand",
            "label": "Bellhaven, the White Castle: its crag, chasm, bridge and castle in cells, for its own map (DmitriyDryzhak's \"White Castle\", bought on Fab: used with the permission its Standard License gives; client/models/scenery/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/scenery/bellhaven-2.bin",
                    "hash": "a856256a69",
                    "bytes": 18500492
                }
            ]
        },
        "scenery-bellhaven-far": {
            "tier": "demand",
            "label": "Bellhaven seen from afar, in one low detail for the world round it, its plain back walls dressed with its own buttresses, lancets and cornices (DmitriyDryzhak's \"White Castle\", bought on Fab: used with the permission its Standard License gives; client/models/scenery/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/scenery/bellhaven-far-3.bin",
                    "hash": "4833b492cd",
                    "bytes": 2333756
                }
            ]
        },
        "scenery-timber-forts": {
            "tier": "demand",
            "label": "The human peoples' timber fortifications: a guard tower, the watchtower on its own, and a forward garrison, a palisade two wall runs a side with its gate, walkways, stair and a watchtower in each corner (Wind Ways' medieval village pack, bought on Fab: used with the permission its Standard License gives; client/models/scenery/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/scenery/timber-forts-2.bin",
                    "hash": "bec36f6b21",
                    "bytes": 1690936
                }
            ]
        },
        "scenery-meshsmith-houses": {
            "tier": "demand",
            "label": "The humans' town houses, built of a kit of half-timbered pieces: frames and braces, the plaster and brick between, windows, doors, corner posts, footings, gables row on row and finials, and its roof tiles laid flat (Meshsmith Foundry's half-timbered building kit, bought on Fab: used with the permission its Standard License gives; client/models/scenery/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/scenery/meshsmith-houses-2.bin",
                    "hash": "ca8b20f38b",
                    "bytes": 1912276
                }
            ],
            "pieces": {
                "WallFrame_2m": [
                    "walls@0,0"
                ],
                "WallFrame_2m_DoorCenter": [
                    "walls@1,0"
                ],
                "WallFrame_2m_DoorLeft": [
                    "walls@2,0"
                ],
                "WallFrame_2m_DoorRight": [
                    "walls@3,0"
                ],
                "WallFrame_1m": [
                    "walls@4,0"
                ],
                "WallFrame_02m": [
                    "walls@5,0"
                ],
                "WallFrame_CornerOuter_01": [
                    "walls@6,0"
                ],
                "WallFrame_CornerOuter_02": [
                    "walls@7,0"
                ],
                "WallFrame_CornerOuter_03": [
                    "walls@8,0"
                ],
                "WallFrame_CornerInner": [
                    "walls@9,0"
                ],
                "WallFrame_2m_RoofL_Lower": [
                    "walls@0,1"
                ],
                "WallFrame_2m_RoofR_Lower": [
                    "walls@1,1"
                ],
                "WallFrame_2m_RoofL_Upper": [
                    "walls@2,1"
                ],
                "WallFrame_2m_RoofR_Upper": [
                    "walls@3,1"
                ],
                "WallFrame_2m_RoofPeak_Lower": [
                    "walls@4,1"
                ],
                "WallFrame_2m_RoofPeak_Upper": [
                    "walls@5,1"
                ],
                "WallFrame_2m_RoofMiddle_Upper": [
                    "walls@6,1"
                ],
                "WallFrame_Roof_PeakFil": [
                    "walls@7,1"
                ],
                "WallFrame_Beams_01_2m": [
                    "walls@8,1"
                ],
                "WallFrame_Beams_01_1m": [
                    "walls@9,1"
                ],
                "WoodBeam_Simple_2m": [
                    "walls@0,2"
                ],
                "WoodBeam_Simple_1m": [
                    "walls@1,2"
                ],
                "WallFill_Stone_2m": [
                    "fills@2,2"
                ],
                "WallFill_Stone_1m": [
                    "fills@3,2"
                ],
                "WallFill_Stone_20cm": [
                    "fills@4,2"
                ],
                "WallFill_Stone_2m_DoorCenter": [
                    "fills@5,2"
                ],
                "WallFill_Stone_2m_DoorLeft": [
                    "fills@6,2"
                ],
                "WallFill_Stone_2m_DoorRight": [
                    "fills@7,2"
                ],
                "WallFill_Stone_2m_RoofL": [
                    "fills@8,2"
                ],
                "WallFill_Stone_2m_RoofR": [
                    "fills@9,2"
                ],
                "WallFill_Stone_2m_RoofPeak": [
                    "fills@0,3"
                ],
                "WallFill_Stone_2m_RoofL_Window_1x2": [
                    "fills@1,3"
                ],
                "WallFill_Stone_2m_RoofR_Window_1x2": [
                    "fills@2,3"
                ],
                "WallFill_Stone_2m_RoofPeak_Window_1x2": [
                    "fills@3,3"
                ],
                "WallFill_Stone_2m_Window_1x3": [
                    "fills@4,3"
                ],
                "WallFill_Stone_2m_Window_2x2": [
                    "fills@5,3"
                ],
                "WallFill_Stone_2m_Window_2x3": [
                    "fills@6,3"
                ],
                "WallFill_Stone_2m_Window_2x4": [
                    "fills@7,3"
                ],
                "WallFill_Stone_2m_Window_1x3_Double": [
                    "fills@8,3"
                ],
                "WallFill_Stone_2m_Window_2x3_Double": [
                    "fills@9,3"
                ],
                "WallFill_Stone_2m_Window_2x4_Double": [
                    "fills@0,4"
                ],
                "WallFill_Stone_2m_Window_2x3_Triple": [
                    "fills@1,4"
                ],
                "WallFill_Stone_1m_Window_1x3": [
                    "fills@2,4"
                ],
                "WallFill_Stone_1m_Window_2x3": [
                    "fills@3,4"
                ],
                "WallFill_Stone_1m_Window_2x4": [
                    "fills@4,4"
                ],
                "WallFill_Stone_2m_DoorLeft_Window_1x2": [
                    "fills@5,4"
                ],
                "WallFill_Stone_2m_DoorRight_Window_1x2": [
                    "fills@6,4"
                ],
                "WallFill_Stone_2m_DoorLeft_Window_1x3": [
                    "fills@7,4"
                ],
                "WallFill_Stone_2m_DoorRight_Window_1x3": [
                    "fills@8,4"
                ],
                "WallFill_Brick_2m": [
                    "fills@9,4"
                ],
                "WallFill_Brick_1m": [
                    "fills@0,5"
                ],
                "WallFill_Brick_20cm": [
                    "fills@1,5"
                ],
                "WallFill_Brick_2m_DoorCenter": [
                    "fills@2,5"
                ],
                "WallFill_Brick_2m_DoorLeft": [
                    "fills@3,5"
                ],
                "WallFill_Brick_2m_DoorRight": [
                    "fills@4,5"
                ],
                "WallFill_Brick_2m_RoofL": [
                    "fills@5,5"
                ],
                "WallFill_Brick_2m_RoofR": [
                    "fills@6,5"
                ],
                "WallFill_Brick_2m_RoofPeak": [
                    "fills@7,5"
                ],
                "WallFill_Brick_2m_RoofL_Window_1x2": [
                    "fills@8,5"
                ],
                "WallFill_Brick_2m_RoofR_Window_1x2": [
                    "fills@9,5"
                ],
                "WallFill_Brick_2m_RoofPeak_Window_1x2": [
                    "fills@0,6"
                ],
                "WallFill_Brick_2m_Window_1x3": [
                    "fills@1,6"
                ],
                "WallFill_Brick_2m_Window_2x2": [
                    "fills@2,6"
                ],
                "WallFill_Brick_2m_Window_2x3": [
                    "fills@3,6"
                ],
                "WallFill_Brick_2m_Window_2x4": [
                    "fills@4,6"
                ],
                "WallFill_Brick_2m_Window_1x3_Double": [
                    "fills@5,6"
                ],
                "WallFill_Brick_2m_Window_2x3_Double": [
                    "fills@6,6"
                ],
                "WallFill_Brick_2m_Window_2x4_Double": [
                    "fills@7,6"
                ],
                "WallFill_Brick_2m_Window_2x3_Triple": [
                    "fills@8,6"
                ],
                "WallFill_Brick_1m_Window_1x3": [
                    "fills@9,6"
                ],
                "WallFill_Brick_1m_Window_2x3": [
                    "fills@0,7"
                ],
                "WallFill_Brick_1m_Window_2x4": [
                    "fills@1,7"
                ],
                "WallFill_Brick_2m_DoorLeft_Window_1x2": [
                    "fills@2,7"
                ],
                "WallFill_Brick_2m_DoorRight_Window_1x2": [
                    "fills@3,7"
                ],
                "WallFill_Brick_2m_DoorLeft_Window_1x3": [
                    "fills@4,7"
                ],
                "WallFill_Brick_2m_DoorRight_Window_1x3": [
                    "fills@5,7"
                ],
                "WallPattern_2m_A": [
                    "walls@6,7"
                ],
                "WallPattern_2m_V": [
                    "walls@7,7"
                ],
                "WallPattern_2m_W": [
                    "walls@8,7"
                ],
                "WallPattern_2m_X": [
                    "walls@9,7"
                ],
                "WallPattern_2m_M": [
                    "walls@0,8"
                ],
                "WallPattern_2m_H": [
                    "walls@1,8"
                ],
                "WallPattern_2m_Plus": [
                    "walls@2,8"
                ],
                "WallPattern_2m_MPlus": [
                    "walls@3,8"
                ],
                "WallPattern_2m_WPlus2": [
                    "walls@4,8"
                ],
                "WallPattern_2m_DiagonalLeftRight": [
                    "walls@5,8"
                ],
                "WallPattern_2m_TTPlus": [
                    "walls@6,8"
                ],
                "WallPattern_2m_OSPlus": [
                    "walls@7,8"
                ],
                "WallPattern_2m_DoorCenter": [
                    "walls@8,8"
                ],
                "WallPattern_2m_DoorLeft": [
                    "walls@9,8"
                ],
                "WallPattern_2m_DoorRight": [
                    "walls@0,9"
                ],
                "WallPattern_2m_Window_H": [
                    "walls@1,9"
                ],
                "WallPattern_2m_Window_Plus": [
                    "walls@2,9"
                ],
                "WallPattern_2m_WindowHorizontal": [
                    "walls@3,9"
                ],
                "WallPattern_1m_DiagonalLeft": [
                    "walls@4,9"
                ],
                "WallPattern_1m_DiagonalRight": [
                    "walls@5,9"
                ],
                "WallPattern_1m_Plus": [
                    "walls@6,9"
                ],
                "WallPattern_1m_T": [
                    "walls@7,9"
                ],
                "WallPattern_1m_V": [
                    "walls@8,9"
                ],
                "WallPattern_1m_XT": [
                    "walls@9,9"
                ],
                "WallPattern_1m_Window": [
                    "walls@0,10"
                ],
                "WallPattern_1m_Window_T": [
                    "walls@1,10"
                ],
                "WallPattern_2m_RoofL_DiagonalLeft": [
                    "walls@2,10"
                ],
                "WallPattern_2m_RoofL_DiagonalRight": [
                    "walls@3,10"
                ],
                "WallPattern_2m_RoofL_TX": [
                    "walls@4,10"
                ],
                "WallPattern_2m_RoofL_TXX": [
                    "walls@5,10"
                ],
                "WallPattern_2m_RoofL_T": [
                    "walls@6,10"
                ],
                "WallPattern_2m_RoofL_SLeft": [
                    "walls@7,10"
                ],
                "WallPattern_2m_RoofL_SRight": [
                    "walls@8,10"
                ],
                "WallPattern_2m_RoofL_Box": [
                    "walls@9,10"
                ],
                "WallPattern_2m_RoofR_DiagonalLeft": [
                    "walls@0,11"
                ],
                "WallPattern_2m_RoofR_DiagonalRight": [
                    "walls@1,11"
                ],
                "WallPattern_2m_RoofR_TX": [
                    "walls@2,11"
                ],
                "WallPattern_2m_RoofR_TXX": [
                    "walls@3,11"
                ],
                "WallPattern_2m_RoofR_T": [
                    "walls@4,11"
                ],
                "WallPattern_2m_RoofR_SLeft": [
                    "walls@5,11"
                ],
                "WallPattern_2m_RoofR_SRight": [
                    "walls@6,11"
                ],
                "WallPattern_2m_RoofR_Box": [
                    "walls@7,11"
                ],
                "WallPattern_2m_RoofPeak_Plus": [
                    "walls@8,11"
                ],
                "WallPattern_2m_RoofPeak_H": [
                    "walls@9,11"
                ],
                "WallPattern_2m_RoofPeak_T": [
                    "walls@0,12"
                ],
                "WallPattern_2m_RoofPeak_W": [
                    "walls@1,12"
                ],
                "WallPattern_2m_RoofPeak_X": [
                    "walls@2,12"
                ],
                "WallPattern_2m_RoofPeak_V": [
                    "walls@3,12"
                ],
                "Window_Opaque_1x3": [
                    "walls@4,12",
                    "glass@4,12"
                ],
                "Window_Opaque_2x2": [
                    "walls@5,12",
                    "glass@5,12"
                ],
                "Window_Opaque_2x3": [
                    "walls@6,12",
                    "glass@6,12"
                ],
                "Window_Opaque_2x4": [
                    "walls@7,12",
                    "glass@7,12"
                ],
                "Door_01": [
                    "walls@8,12"
                ],
                "Door_02": [
                    "walls@9,12"
                ],
                "Door_03": [
                    "walls@0,13"
                ],
                "Door_05": [
                    "walls@1,13"
                ],
                "DoorFrame": [
                    "walls@2,13"
                ],
                "Foundation_Smooth_2x2m": [
                    "walls@3,13"
                ],
                "Foundation_Smooth_2x1m": [
                    "walls@4,13"
                ],
                "Foundation_Smooth_1x2m": [
                    "walls@5,13"
                ],
                "Foundation_Smooth_1x1m": [
                    "walls@6,13"
                ],
                "Foundation_Smooth_Edge_2m": [
                    "walls@7,13"
                ],
                "Foundation_Smooth_Edge_1m": [
                    "walls@8,13"
                ],
                "Foundation_Smooth_CornerOuter": [
                    "walls@9,13"
                ],
                "Foundation_Smooth_CornerInner": [
                    "walls@0,14"
                ],
                "WoodFloor_2x2m": [
                    "walls@1,14"
                ],
                "WoodFloor_2x1m": [
                    "walls@2,14"
                ],
                "WoodFloor_1x2m": [
                    "walls@3,14"
                ],
                "WoodFloor_1x1m": [
                    "walls@4,14"
                ],
                "Roof_Peak_Ornament_01": [
                    "walls@5,14"
                ],
                "Roof_Peak_Ornament_02": [
                    "walls@6,14"
                ],
                "Roof_Peak_Ornament_03": [
                    "walls@7,14"
                ],
                "Roof_Peak_Ornament_04": [
                    "walls@8,14"
                ],
                "Roof_Peak_Ornament_05": [
                    "walls@9,14"
                ],
                "Roof_Peak_Ornament_06": [
                    "walls@0,15"
                ],
                "Roof_Peak_Ornament_07": [
                    "walls@1,15"
                ],
                "Roof_Peak_Ornament_08": [
                    "walls@2,15"
                ],
                "Window_Opaque_1x2": [
                    "walls@3,15",
                    "glass@3,15"
                ],
                "WallFill_Stone_1m_RoofPeak": [
                    "fills@4,15"
                ],
                "WallFill_Brick_1m_RoofPeak": [
                    "fills@5,15"
                ],
                "WallFrame_1m_RoofPeak_Upper_Var1": [
                    "walls@6,15"
                ],
                "WallFrame_1m_RoofPeak_Lower_Var1": [
                    "walls@7,15"
                ],
                "WallFill_Stone_1m_RoofPeak_Window_1x1": [
                    "fills@8,15"
                ],
                "WallFill_Brick_1m_RoofPeak_Window_1x1": [
                    "fills@9,15"
                ],
                "Window_Opaque_1x1": [
                    "walls@0,16",
                    "glass@0,16"
                ],
                "WallFrame_Beams_01_Single": [
                    "walls@1,16"
                ],
                "WallFrame_1m_RoofMiddle_Lower": [
                    "walls@2,16"
                ],
                "WallFill_Stone_1m_Half_Window_2x2": [
                    "fills@3,16"
                ],
                "WallFill_Stone_1m_Half_Window_1x2": [
                    "fills@4,16"
                ],
                "WallFill_Brick_1m_Half_Window_2x2": [
                    "fills@5,16"
                ],
                "WallFill_Brick_1m_Half_Window_1x2": [
                    "fills@6,16"
                ],
                "WallFrame_Beams_01_CornerInner": [
                    "walls@7,16"
                ],
                "RoofTiles_Red": [
                    "RoofTiles_Red@8,16"
                ],
                "RoofTiles_Slate": [
                    "RoofTiles_Slate@9,16"
                ]
            }
        },
        "dungeon-prop-bellhaven-keep": {
            "tier": "demand",
            "label": "Bellhaven's keep's insides: its castle's Gothic column, pilaster, cornice, tracery window and bell, and its wall and floor (DmitriyDryzhak's \"White Castle\", bought on Fab: used with the permission its Standard License gives; client/models/scenery/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/scenery/bellhaven-keep.bin",
                    "hash": "f97c043db4",
                    "bytes": 3218836
                }
            ],
            "pieces": {
                "bellhaven-keep-column": [
                    "column"
                ],
                "bellhaven-keep-pilaster": [
                    "pilaster"
                ],
                "bellhaven-keep-cornice": [
                    "cornice"
                ],
                "bellhaven-keep-window": [
                    "window"
                ],
                "bellhaven-keep-bell": [
                    "bell"
                ],
                "bellhaven-keep-wall": [
                    "wall"
                ],
                "bellhaven-keep-floor": [
                    "floor"
                ]
            }
        },
        "dungeon-prop-medieval-dungeon": {
            "tier": "demand",
            "label": "The outlaws' hideouts', Bellhaven's keep's and the Halls of Bone's furniture and lights: wall torches, barrels, tables, a trestle workbench, stools, a throne, a cauldron, firewood, a handcart, a chest, buckets and a tub, a basket, a ladder, a settle, a sack, a standing candelabrum, a cage, shackles, a kite shield, a sword and a block (Dragon Motion's \"Medieval Props Kit\", bought on Fab: used with the permission its Standard License gives; client/models/scenery/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/scenery/medieval-dungeon-2.bin",
                    "hash": "c33e60edab",
                    "bytes": 1509708
                }
            ],
            "pieces": {
                "medieval-dungeon-torch": [
                    "kit@0,0"
                ],
                "medieval-dungeon-barrel": [
                    "kit@1,0"
                ],
                "medieval-dungeon-barrel-tap": [
                    "kit@2,0"
                ],
                "medieval-dungeon-table": [
                    "kit@3,0"
                ],
                "medieval-dungeon-workbench": [
                    "kit@4,0"
                ],
                "medieval-dungeon-stool": [
                    "kit@0,1"
                ],
                "medieval-dungeon-throne": [
                    "kit@1,1"
                ],
                "medieval-dungeon-cauldron": [
                    "kit@2,1"
                ],
                "medieval-dungeon-firewood": [
                    "kit@3,1"
                ],
                "medieval-dungeon-cart": [
                    "kit@4,1"
                ],
                "medieval-dungeon-chest": [
                    "kit@0,2"
                ],
                "medieval-dungeon-bucket": [
                    "kit@1,2"
                ],
                "medieval-dungeon-tub": [
                    "kit@2,2"
                ],
                "medieval-dungeon-basket": [
                    "kit@3,2"
                ],
                "medieval-dungeon-ladder": [
                    "kit@4,2"
                ],
                "medieval-dungeon-settle": [
                    "kit@0,3"
                ],
                "medieval-dungeon-sack": [
                    "kit@1,3"
                ],
                "medieval-dungeon-candle-stand": [
                    "kit@2,3"
                ],
                "medieval-dungeon-cage": [
                    "kit@3,3"
                ],
                "medieval-dungeon-shackles": [
                    "kit@4,3"
                ],
                "medieval-dungeon-shield": [
                    "kit@0,4"
                ],
                "medieval-dungeon-sword": [
                    "kit@1,4"
                ],
                "medieval-dungeon-block": [
                    "kit@2,4"
                ]
            }
        },
        "dungeon-prop-medieval-hall": {
            "tier": "demand",
            "label": "Every people's halls' furniture, lights and wall dressing: a carved throne, dining tables bare and clothed, benches, a carved cabinet, an iron-bound strongbox and a chest, a chandelier, wall torches and candlesticks, mugs, plates, a jug and a gilt goblet, a scroll, maps, pictures and a tapestry, shields, a sword, antlers and a skull, carpets, firewood, a barrel and a cask (Dragon Motion's \"Medieval Props Kit\", bought on Fab: used with the permission its Standard License gives; client/models/scenery/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/scenery/medieval-hall-2.bin",
                    "hash": "7c62252f06",
                    "bytes": 1489428
                }
            ],
            "pieces": {
                "medieval-hall-throne": [
                    "kit@0,0"
                ],
                "medieval-hall-table": [
                    "kit@1,0"
                ],
                "medieval-hall-table-clothed": [
                    "kit@2,0"
                ],
                "medieval-hall-bench": [
                    "kit@3,0"
                ],
                "medieval-hall-cabinet": [
                    "kit@4,0"
                ],
                "medieval-hall-strongbox": [
                    "kit@0,1"
                ],
                "medieval-hall-chest": [
                    "kit@1,1"
                ],
                "medieval-hall-chandelier": [
                    "kit@2,1"
                ],
                "medieval-hall-torch": [
                    "kit@3,1"
                ],
                "medieval-hall-candlestick": [
                    "kit@4,1"
                ],
                "medieval-hall-mug": [
                    "kit@0,2"
                ],
                "medieval-hall-tankard": [
                    "kit@1,2"
                ],
                "medieval-hall-plate": [
                    "kit@2,2"
                ],
                "medieval-hall-jug": [
                    "kit@3,2"
                ],
                "medieval-hall-goblet": [
                    "kit@4,2"
                ],
                "medieval-hall-scroll": [
                    "kit@0,3"
                ],
                "medieval-hall-map": [
                    "kit@1,3"
                ],
                "medieval-hall-map-wide": [
                    "kit@2,3"
                ],
                "medieval-hall-map-small": [
                    "kit@3,3"
                ],
                "medieval-hall-picture": [
                    "kit@4,3"
                ],
                "medieval-hall-tapestry": [
                    "kit@0,4"
                ],
                "medieval-hall-shield": [
                    "kit@1,4"
                ],
                "medieval-hall-shield-kite": [
                    "kit@2,4"
                ],
                "medieval-hall-sword": [
                    "kit@3,4"
                ],
                "medieval-hall-antlers": [
                    "kit@4,4"
                ],
                "medieval-hall-skull": [
                    "kit@0,5"
                ],
                "medieval-hall-runner": [
                    "kit@1,5"
                ],
                "medieval-hall-carpet": [
                    "kit@2,5"
                ],
                "medieval-hall-firewood": [
                    "kit@3,5"
                ],
                "medieval-hall-barrel": [
                    "kit@4,5"
                ],
                "medieval-hall-cask": [
                    "kit@0,6"
                ]
            }
        },
        "dungeon-prop-medieval-tavern": {
            "tier": "demand",
            "label": "Every people's taverns' furniture, lights and tableware: trestle tables and benches, a settle, casks, beds, chests, a carved cabinet, a chandelier, wall sconces, candlesticks and a candelabrum, mugs, plates, a jug, a bottle and a cup, pictures, antlers and trophies, carpets and firewood (Dragon Motion's \"Medieval Props Kit\", bought on Fab: used with the permission its Standard License gives; client/models/scenery/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/scenery/medieval-tavern-3.bin",
                    "hash": "1811534961",
                    "bytes": 1397844
                }
            ],
            "pieces": {
                "medieval-tavern-table": [
                    "kit@0,0"
                ],
                "medieval-tavern-table-small": [
                    "kit@1,0"
                ],
                "medieval-tavern-bench": [
                    "kit@2,0"
                ],
                "medieval-tavern-settle": [
                    "kit@3,0"
                ],
                "medieval-tavern-cask": [
                    "kit@4,0"
                ],
                "medieval-tavern-bed": [
                    "kit@0,1"
                ],
                "medieval-tavern-bed-plain": [
                    "kit@1,1"
                ],
                "medieval-tavern-chest": [
                    "kit@2,1"
                ],
                "medieval-tavern-chest-small": [
                    "kit@3,1"
                ],
                "medieval-tavern-cabinet": [
                    "kit@4,1"
                ],
                "medieval-tavern-chandelier": [
                    "kit@0,2"
                ],
                "medieval-tavern-sconce": [
                    "kit@1,2"
                ],
                "medieval-tavern-candlestick": [
                    "kit@2,2"
                ],
                "medieval-tavern-candelabrum": [
                    "kit@3,2"
                ],
                "medieval-tavern-mug": [
                    "kit@4,2"
                ],
                "medieval-tavern-tankard": [
                    "kit@0,3"
                ],
                "medieval-tavern-plate": [
                    "kit@1,3"
                ],
                "medieval-tavern-jug": [
                    "kit@2,3"
                ],
                "medieval-tavern-bottle": [
                    "kit@3,3"
                ],
                "medieval-tavern-cup": [
                    "kit@4,3"
                ],
                "medieval-tavern-picture": [
                    "kit@0,4"
                ],
                "medieval-tavern-picture-wide": [
                    "kit@1,4"
                ],
                "medieval-tavern-picture-tall": [
                    "kit@2,4"
                ],
                "medieval-tavern-antlers": [
                    "kit@3,4"
                ],
                "medieval-tavern-skull": [
                    "kit@4,4"
                ],
                "medieval-tavern-shield": [
                    "kit@0,5"
                ],
                "medieval-tavern-carpet-runner": [
                    "kit@1,5"
                ],
                "medieval-tavern-carpet": [
                    "kit@2,5"
                ],
                "medieval-tavern-firewood": [
                    "kit@3,5"
                ]
            }
        },
        "dungeon-prop-medieval-town": {
            "tier": "demand",
            "label": "Every people's temples', smithies' and shops' furniture and lights: standing candelabra, altar candelabra, candlesticks and candles in their dishes, a chandelier, wall torches, a chained book, runners and rugs, high-backed settles, a carved cabinet, a chest and an iron-bound strongbox, a lectern, a table and a trestle workbench, a cask, an anvil's block, a sack and a shield (Dragon Motion's \"Medieval Props Kit\", bought on Fab: used with the permission its Standard License gives; client/models/scenery/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/scenery/medieval-town-2.bin",
                    "hash": "e0d056f50f",
                    "bytes": 1368928
                }
            ],
            "pieces": {
                "medieval-town-candle-stand": [
                    "kit@0,0"
                ],
                "medieval-town-candelabrum": [
                    "kit@1,0"
                ],
                "medieval-town-candlestick": [
                    "kit@2,0"
                ],
                "medieval-town-candle": [
                    "kit@3,0"
                ],
                "medieval-town-chandelier": [
                    "kit@4,0"
                ],
                "medieval-town-torch": [
                    "kit@0,1"
                ],
                "medieval-town-chained-book": [
                    "kit@1,1"
                ],
                "medieval-town-runner": [
                    "kit@2,1"
                ],
                "medieval-town-rug": [
                    "kit@3,1"
                ],
                "medieval-town-pew": [
                    "kit@4,1"
                ],
                "medieval-town-cabinet": [
                    "kit@0,2"
                ],
                "medieval-town-chest": [
                    "kit@1,2"
                ],
                "medieval-town-strongbox": [
                    "kit@2,2"
                ],
                "medieval-town-lectern": [
                    "kit@3,2"
                ],
                "medieval-town-table": [
                    "kit@4,2"
                ],
                "medieval-town-workbench": [
                    "kit@0,3"
                ],
                "medieval-town-cask": [
                    "kit@1,3"
                ],
                "medieval-town-block": [
                    "kit@2,3"
                ],
                "medieval-town-sack": [
                    "kit@3,3"
                ],
                "medieval-town-shield": [
                    "kit@4,3"
                ]
            }
        },
        "dungeon-prop-wind-ways-shop": {
            "tier": "demand",
            "label": "The humans' shops' furniture: a counter, cupboards, chests and cabinets, a table and chair, a hanging lantern, baskets and trays of goods, a curtain, windows, a rack, a sign post and a door (Wind Ways' medieval shop pack, bought on Fab: used with the permission its Standard License gives; client/models/scenery/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/scenery/wind-ways-shop.bin",
                    "hash": "c4bbd0d72f",
                    "bytes": 1906548
                }
            ],
            "pieces": {
                "wind-ways-shop-counter": [
                    "kit@0,0"
                ],
                "wind-ways-shop-shelves": [
                    "kit@1,0"
                ],
                "wind-ways-shop-dresser": [
                    "kit@2,0"
                ],
                "wind-ways-shop-cabinet": [
                    "kit@3,0"
                ],
                "wind-ways-shop-cabinet-tall": [
                    "kit@4,0"
                ],
                "wind-ways-shop-chest-wide": [
                    "kit@0,1"
                ],
                "wind-ways-shop-chest-low": [
                    "kit@1,1"
                ],
                "wind-ways-shop-table": [
                    "kit@2,1"
                ],
                "wind-ways-shop-chair": [
                    "kit@3,1"
                ],
                "wind-ways-shop-lantern": [
                    "kit@4,1"
                ],
                "wind-ways-shop-basket": [
                    "kit@0,2"
                ],
                "wind-ways-shop-goods": [
                    "kit@1,2"
                ],
                "wind-ways-shop-tray": [
                    "kit@2,2"
                ],
                "wind-ways-shop-crate": [
                    "kit@3,2"
                ],
                "wind-ways-shop-curtain": [
                    "kit@4,2"
                ],
                "wind-ways-shop-window": [
                    "kit@0,3"
                ],
                "wind-ways-shop-rack": [
                    "kit@1,3"
                ],
                "wind-ways-shop-bracket": [
                    "kit@2,3"
                ],
                "wind-ways-shop-newel": [
                    "kit@3,3"
                ],
                "wind-ways-shop-sign-post": [
                    "kit@4,3"
                ],
                "wind-ways-shop-door": [
                    "kit@0,4"
                ]
            }
        },
        "gear-medieval-shields": {
            "tier": "demand",
            "label": "The heroes' kite and tower shields in each people's, the sellswords' and the Order of the Bell's designs, a file each, read only when one's held (Dragon Motion's \"Medieval Props Kit\", bought on Fab: used with the permission its Standard License gives; client/models/gear/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/gear/medieval-shield-01.bin",
                    "hash": "3ecdc65d1d",
                    "bytes": 146244
                },
                {
                    "path": "models/gear/medieval-shield-02.bin",
                    "hash": "4bf1c7d779",
                    "bytes": 149468
                },
                {
                    "path": "models/gear/medieval-shield-03.bin",
                    "hash": "01a3ca2646",
                    "bytes": 149340
                },
                {
                    "path": "models/gear/medieval-shield-04.bin",
                    "hash": "4abbcc1499",
                    "bytes": 162676
                },
                {
                    "path": "models/gear/medieval-shield-05.bin",
                    "hash": "b01f9abf06",
                    "bytes": 152828
                },
                {
                    "path": "models/gear/medieval-shield-06.bin",
                    "hash": "337abe51f9",
                    "bytes": 149540
                },
                {
                    "path": "models/gear/medieval-shield-07.bin",
                    "hash": "2b43276ea9",
                    "bytes": 156604
                },
                {
                    "path": "models/gear/medieval-shield-08.bin",
                    "hash": "a5de058eac",
                    "bytes": 155820
                },
                {
                    "path": "models/gear/medieval-shield-09.bin",
                    "hash": "a1bec4dd43",
                    "bytes": 144436
                },
                {
                    "path": "models/gear/medieval-shield-10.bin",
                    "hash": "1f45d0ceb4",
                    "bytes": 150596
                },
                {
                    "path": "models/gear/medieval-shield-11.bin",
                    "hash": "132767d852",
                    "bytes": 144596
                },
                {
                    "path": "models/gear/medieval-shield-12.bin",
                    "hash": "10aecf0e17",
                    "bytes": 153468
                },
                {
                    "path": "models/gear/medieval-shield-13.bin",
                    "hash": "c3467eebdf",
                    "bytes": 159504
                },
                {
                    "path": "models/gear/medieval-shield-14.bin",
                    "hash": "4b98993758",
                    "bytes": 136732
                },
                {
                    "path": "models/gear/medieval-shield-15.bin",
                    "hash": "3faf95b38f",
                    "bytes": 124988
                },
                {
                    "path": "models/gear/medieval-shield-16.bin",
                    "hash": "eca6e23907",
                    "bytes": 139404
                },
                {
                    "path": "models/gear/medieval-shield-17.bin",
                    "hash": "8b97de905a",
                    "bytes": 123276
                },
                {
                    "path": "models/gear/medieval-shield-18.bin",
                    "hash": "2a587ae4bc",
                    "bytes": 122092
                },
                {
                    "path": "models/gear/medieval-shield-19.bin",
                    "hash": "fb5570cf5f",
                    "bytes": 137412
                },
                {
                    "path": "models/gear/medieval-shield-20.bin",
                    "hash": "a3240de39f",
                    "bytes": 136812
                },
                {
                    "path": "models/gear/medieval-shield-21.bin",
                    "hash": "289e770bcb",
                    "bytes": 135252
                },
                {
                    "path": "models/gear/medieval-shield-22.bin",
                    "hash": "dad1e70ab2",
                    "bytes": 136628
                },
                {
                    "path": "models/gear/medieval-shield-23.bin",
                    "hash": "97325e3700",
                    "bytes": 146452
                },
                {
                    "path": "models/gear/medieval-shield-24.bin",
                    "hash": "aea3c01a9d",
                    "bytes": 143332
                },
                {
                    "path": "models/gear/medieval-shield-25.bin",
                    "hash": "29b2f7f005",
                    "bytes": 155252
                }
            ]
        },
        "gear-medieval-swords": {
            "tier": "demand",
            "label": "The heroes' swords in the humans', the orcs', the sellswords' and the Order of the Bell's designs, a file each, read only when one's held (Dragon Motion's \"Medieval Props Kit\", bought on Fab: used with the permission its Standard License gives; client/models/gear/LICENSE.md)",
            "licensed": true,
            "files": [
                {
                    "path": "models/gear/medieval-sword-01.bin",
                    "hash": "ff54080a1e",
                    "bytes": 101008
                },
                {
                    "path": "models/gear/medieval-sword-02.bin",
                    "hash": "7e76babed1",
                    "bytes": 110976
                }
            ]
        },
        "dungeon-prop-mace-studded": {
            "tier": "demand",
            "label": "A studded mace (Price's [W007] Mace on OpenGameArt, CC0)",
            "files": [
                {
                    "path": "models/dungeons/mace-studded.glb",
                    "hash": "8466c6d873",
                    "bytes": 31400
                }
            ]
        },
        "dungeon-prop-mace-star": {
            "tier": "demand",
            "label": "A star-headed mace (Price's [W008] Mace on OpenGameArt, CC0)",
            "files": [
                {
                    "path": "models/dungeons/mace-star.glb",
                    "hash": "b04ec1ebd5",
                    "bytes": 21444
                }
            ]
        },
        "dungeon-prop-mace-bronze": {
            "tier": "demand",
            "label": "A bronze mace (Price's [W004] Composite Mace on OpenGameArt, CC0)",
            "files": [
                {
                    "path": "models/dungeons/mace-bronze.glb",
                    "hash": "39eead4de6",
                    "bytes": 64484
                }
            ]
        },
        "dungeon-prop-morning-star": {
            "tier": "demand",
            "label": "A morning star (Lucian Pavel's CC0 Morning Star on OpenGameArt, CC0)",
            "files": [
                {
                    "path": "models/dungeons/morning-star.glb",
                    "hash": "8c90666e2b",
                    "bytes": 58588
                }
            ]
        },
        "figure-plain": {
            "tier": "demand",
            "label": "The plain figures other players are first drawn as in a crowd, one of each sex (the game's own, made by scripts/build-figures.js)",
            "files": [
                {
                    "path": "models/figures/plain-m.bin",
                    "hash": "2e87a17a77",
                    "bytes": 558336
                },
                {
                    "path": "models/figures/plain-f.bin",
                    "hash": "d0124ea79c",
                    "bytes": 557056
                }
            ]
        }
    },
});

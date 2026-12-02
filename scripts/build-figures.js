// Makes the plain figures that ship with the game (client/models/figures/; client/js/characters/
// herocrowd.js SHIPPED_FIGURES; generated/multiplayer_scaling_plan.md 5-12): one of each sex, the
// figure a human hero's kind is made as (plain clothes, light, carrying nothing, on its guard
// bare-handed), its picture at half the size, as one run of bytes each, laid out as the figures a
// device keeps between sessions are (client/js/world/figurestore.js figureBytes):
//
//     npm run build:figures
//
// Other players are drawn as these, in their own colours and build, when no figure's been made on
// the device yet, so that none of them is only a name and a bar meanwhile. Only when the figures'
// layout changes (figurestore.js FIGURES_KEPT.format; world/crowd.js PACKED, its moves), or the
// plain look they're made from (characters/folkcrowd.js). Then `npm run build:manifest`.
//
// A figure's picture is painted on a canvas, so they're made in a browser: the game started on
// Low in Chromium (Playwright's, or CHROMIUM_PATH's) from a server of its own, and each figure
// made there with the game's own code. test/shipped-figures.test.js checks each is there, reads
// as a figure of its kind, and is within its size.

import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { SHIPPED_FIGURES } from "../client/js/characters/herocrowd.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.FIGURES_PORT ?? 4397);
const server = spawn(process.execPath, ["server/index.js"], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: "ignore" });

try {
    const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

    try {
        const page = await browser.newPage();

        page.on("pageerror", (error) => {
            throw error;
        });

        // (The server's a moment starting)
        for (let tries = 0; ; tries++) {
            try {
                await page.goto(`http://localhost:${port}/?play&seed=1&quality=low`);
                break;
            } catch (error) {
                if (tries >= 40) {
                    throw error;
                }

                await new Promise((resolve) => setTimeout(resolve, 250));
            }
        }

        await page.waitForFunction(() => globalThis.pellagos?.game?.kit && globalThis.pellagos.game.battle, null, { timeout: 300000 });

        for (const { key, sex, path: file } of SHIPPED_FIGURES.figures) {
            // (Made with the page's own modules, by the names its import map has them under)
            const text = await page.evaluate(async ({ key, sex, size, people }) => {
                const { makingTemplate } = await import("./js/world/crowd.js");
                const { figureBytes } = await import("./js/world/figurestore.js");
                const { heroFigureSpec } = await import("./js/characters/herocrowd.js");
                const { folkFigureLook } = await import("./js/characters/folkcrowd.js");
                const making = makingTemplate(globalThis.pellagos.game.kit, key, { size, ...heroFigureSpec(folkFigureLook({ people, sex })) });
                let step;
                let steps = 0;

                // (A step at a time, the page's other work let in where it's waited on, its skin
                // painted and its detail lowered elsewhere, and now and then besides)
                while (!(step = making.next()).done) {
                    if (step.value || ++steps % 20 === 0) {
                        await new Promise((resolve) => setTimeout(resolve, 4));
                    }
                }

                const bytes = new Uint8Array(figureBytes(step.value));
                let told = "";

                for (let k = 0; k < bytes.length; k += 32768) {
                    told += String.fromCharCode(...bytes.subarray(k, k + 32768));
                }

                return btoa(told);
            }, { key, sex, size: SHIPPED_FIGURES.size, people: SHIPPED_FIGURES.people });
            const bytes = Buffer.from(text, "base64");

            await mkdir(path.dirname(path.join(root, "client", file)), { recursive: true });
            await writeFile(path.join(root, "client", file), bytes);
            console.log(`${file}: ${key}, ${(bytes.length / 1024).toFixed(0)} KB`);
        }
    } finally {
        await browser.close();
    }
} finally {
    server.kill();
}

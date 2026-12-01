// GitHub's answer about the server's releases, made for the Linux workflow
// (.github/workflows/linux.yml) from archives it built itself, so the installer
// (scripts/install-linux.sh) and an installed server's own updater (server/update/updater.js) can
// be run against releases that never left the runner:
//
//     node scripts/linux-releases.js <folder of archives> <base URL> <version>...
//
// writes <folder>/releases.json, listing each version's pellagos-server-<version>.tar.gz at
// <base URL>/ with its SHA-256 as GitHub gives one (`digest`), which both check it against.

import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { archiveName } from "../server/update/releases.js";

/** The answer for `versions`, their archives in `folder` and served from `base`. */
export async function releasesOf(folder, base, versions) {
    return Promise.all(
        versions.map(async (version) => {
            const name = archiveName(version);
            const digest = createHash("sha256").update(await readFile(path.join(folder, name))).digest("hex");

            return { tag_name: `server-v${version}`, draft: false, prerelease: false, body: "", html_url: base, published_at: new Date().toISOString(), assets: [{ name, browser_download_url: `${base}/${name}`, digest: `sha256:${digest}` }] };
        }),
    );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const [folder, base, ...versions] = process.argv.slice(2);

    if (!folder || !base || !versions.length) {
        throw new Error("node scripts/linux-releases.js <folder of archives> <base URL> <version>...");
    }

    await writeFile(path.join(folder, "releases.json"), JSON.stringify(await releasesOf(folder, base, versions)));
    console.log(`${path.join(folder, "releases.json")}: ${versions.join(", ")}`);
}

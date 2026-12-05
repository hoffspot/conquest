// The privacy and rules pages (client/privacy.html, client/rules.html; the scaling plan's 6B-11):
// plain pages that read the same on every server, said in the player's language as the game's
// own page is (docs/LANGUAGES.md): the page's first script has read the language's words for
// these pages, and they're said here before anything else reads the page. This fills in the one
// thing that's the server's own, where there's a server to ask and it has one: how to reach
// whoever runs it (its `contact` setting, said in /api/v1/status). Anywhere else the page's own
// words stay.

import { t } from "../core/words.js";
import { keepLanguage, wordPage } from "./language.js";

// What each page is called and said to be, outside its body (<html data-page>): the same words
// as the page's own <title> and description (test/policy-pages.test.js)
const HEAD = {
    privacy: [t`Pellagos: what a server keeps about you`, t`What a Pellagos server keeps about its players, for how long, and how to see or delete it`],
    rules: [t`Pellagos: the rules of public worlds`, t`The rules of Pellagos's public worlds`],
};
const [title, description] = HEAD[document.documentElement.dataset.page] ?? [];

if (title) {
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
}

wordPage();
keepLanguage();

const place = document.querySelector("#contact");

try {
    const { server } = await (await fetch("api/v1/status")).json();
    const contact = typeof server?.contact === "string" ? server.contact.trim() : "";

    if (place && contact) {
        place.textContent = server.name ? t`${server.name} is run by ${contact}.` : t`You can reach whoever runs this server at ${contact}.`;
    }
} catch {
    // (No server here, or it couldn't be asked: the page says where to look)
}

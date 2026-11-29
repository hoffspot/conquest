// The privacy and rules pages (client/privacy.html, client/rules.html; the scaling plan's 6B-11):
// plain pages that read the same on every server. This fills in the one thing that's the
// server's own, where there's a server to ask and it has one: how to reach whoever runs it
// (its `contact` setting, said in /api/v1/status). Anywhere else the page's own words stay.

const place = document.querySelector("#contact");

try {
    const { server } = await (await fetch("api/v1/status")).json();
    const contact = typeof server?.contact === "string" ? server.contact.trim() : "";

    if (place && contact) {
        place.textContent = server.name ? `${server.name} is run by ${contact}.` : `You can reach whoever runs this server at ${contact}.`;
    }
} catch {
    // (No server here, or it couldn't be asked: the page says where to look)
}

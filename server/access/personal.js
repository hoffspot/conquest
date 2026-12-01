// What the server keeps of one person, given to them or let go of as they ask (generated/
// multiplayer_scaling_plan.md 6B-11): "export and delete by a signed request". The request is
// signed by their own identity's key (client/js/core/player.js proofOf), as coming into a world
// is, so nobody but the holder of a player code can ask either of that player.
//
// `exportOf` gathers everything kept by their identity:
//
//   player     the server's own record of them (storage/players.js)
//   worlds     who they are in each world: their player id there, their part, when they first
//              and last came, the address they last came from, and their kept heroes by name
//   said       every line of theirs in the chat log (public worlds, the last 30 days)
//   reports    the reports they made, and how many were made of them (never who by)
//   moderation what's been done about them (the audit log: when, what, why, till when)
//   play       how much they did in each hour of a public world (the anomaly log, 30 days)
//   network    whether a ban of them has closed a network to newcomers, and when
//
// `deleteOf` lets go of it: the record; in each world their identity, name and address (their
// place there stays, by its ticket alone, with no one's name to it); who said their chat lines
// and who made their reports. Kept, and said so: reports of them and the audit log's lines, for
// as long as any are kept; and, for one the server's banned or muted, the id and standing that
// hold it to them (storage/players.js forget), or deleting would be the way round a ban.

/** Everything the server keeps of a player (their identity's id), or null for one it knows nothing of. */
export async function exportOf(server, identity) {
    const player = server.access.players?.get(identity) ?? null;
    const worlds = [];

    for (const [id, stored] of server.worlds) {
        const one = server.access.world(id)?.playerByIdentity(identity);

        if (one) {
            const heroes = await stored.store?.characters.list(one.id).catch(() => []);

            worlds.push({ world: id, name: stored.meta?.name ?? id, player: one.id, role: one.role, made: one.made ?? null, seen: one.seen ?? null, address: one.address ?? null, playerName: one.playerName ?? null, heroes: (heroes ?? []).map(({ slot, name, savedAt }) => ({ slot, name, savedAt })) });
        }
    }

    const said = (await server.chat?.saidBy(identity)) ?? [];
    const reports = server.playerReports?.of(identity) ?? { made: [], about: 0 };
    const moderation = server.audit?.about(identity) ?? [];
    const ban = server.networks?.bans.find((one) => one.identity === identity) ?? null;
    const play = (await server.anomalies?.of(identity)) ?? [];

    if (!player && !worlds.length && !said.length && !reports.made.length && !reports.about && !moderation.length && !play.length) {
        return null;
    }

    return {
        exported: new Date(server.access.clock()).toISOString(),
        server: server.identity.id,
        player: player ? { ...player, id: identity } : null,
        worlds,
        said,
        reports: { made: reports.made, madeOfYou: reports.about },
        moderation,
        play,
        network: ban ? { closedAt: new Date(ban.at).toISOString() } : null,
    };
}

/**
 * What the server keeps of a player let go of. Returns { deleted (whether it knew anything of
 * them), record ("gone", "held": the standing that holds a ban or mute to them kept; or null),
 * worlds (how many they're unlinked from), said, reports (lines and reports no longer theirs by
 * name), kept (what's still held, in words) }. Whoever's in a world by that identity is sent out
 * of it first.
 */
export async function deleteOf(server, identity) {
    server.closePlaces((place) => place.identity === identity, "kicked");

    let worlds = 0;

    for (const id of server.worlds.keys()) {
        if (await server.access.world(id)?.unlink(identity)) {
            worlds++;
        }
    }

    const said = (await server.chat?.forget(identity)) ?? 0;
    const reports = (await server.playerReports?.forget(identity)) ?? 0;
    const play = (await server.anomalies?.forget(identity)) ?? 0;
    const record = server.access.players?.forget(identity) ?? null;
    const kept = [
        ...(record === "held" ? ["Your ban or mute here, with your player id, till it ends."] : []),
        "Reports others made of you, and what a moderator did about them, for up to 12 months.",
        "Your heroes in each world stay in it, with no one's name to them.",
    ];

    await server.access.players?.flush();

    return { deleted: Boolean(record) || worlds > 0 || said > 0 || reports > 0 || play > 0, record, worlds, said, reports, play, kept };
}

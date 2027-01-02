# Pellagos Server in a container (docs/SERVER.md, "On Linux"): the world server and the game on
# Node, for a computer without systemd or for those who run everything so. The installer
# (scripts/install-linux.sh) is the first way; this is the second.
#
#     docker build -t pellagos-server .
#     docker run -d --name pellagos -p 8480:8480 -v pellagos-data:/data --stop-timeout 180 pellagos-server
#
# Its worlds, settings, keys and backups are in the volume at /data: keep it, and the container
# can be thrown away. Stopped (docker stop), it saves every world first: give it the time
# (--stop-timeout 180). Its management page is at http://<this computer>:8480/admin, with the
# admin key it prints once as it first starts (docker logs pellagos).
#
# It doesn't update itself as an installed server does: build the image again from a newer copy
# of the repository, and run it over the same volume.

# (An LTS: the major the Mac app and the installer hold; contribution.md, "Which Node")
FROM node:24-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

# (The server's built on Node alone: nothing's installed from npm)
COPY package.json LICENSE ./
COPY server ./server
COPY client ./client
# (What the server's own tests play, from its admin page: server/servertests.js)
COPY scripts/load.js ./scripts/load.js
COPY scripts/step-budget.js ./scripts/step-budget.js
COPY scripts/view-budget.js ./scripts/view-budget.js
COPY scripts/server-soak.js ./scripts/server-soak.js
COPY scripts/view-soak.js ./scripts/view-soak.js
COPY scripts/stage2.js ./scripts/stage2.js
COPY scripts/net-drill.js ./scripts/net-drill.js
COPY scripts/drain-drill.js ./scripts/drain-drill.js
COPY scripts/restore-drill.js ./scripts/restore-drill.js
COPY scripts/trade-soak.js ./scripts/trade-soak.js

# (As the image's own user, never root: /data is all it may write)
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8480

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:8480/api/v1/health').then((answer) => process.exit(answer.ok ? 0 : 1), () => process.exit(1))"]

# (Told to stop, it saves every world before it goes)
STOPSIGNAL SIGTERM
ENTRYPOINT ["node", "server/world.js", "--port", "8480", "--data", "/data"]

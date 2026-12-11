# Runs the Cloudflare Worker version (cloudflare-worker.js) on Node with server.mjs, on UmbrixPacks or any Docker host.
FROM node:24-alpine
WORKDIR /app
COPY cloudflare-worker.js ./worker.mjs
COPY server.mjs ./
ENV NODE_ENV=production
EXPOSE 8787
USER node
CMD ["node", "server.mjs"]

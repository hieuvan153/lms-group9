FROM node:24.22.3-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Production build only: the mock backend of `npm run dev:mock` must not reach the image.
RUN npm run build && ! grep -rlE 'demo-csrf-token|handleMockRequest' dist

FROM caddy:2 AS runtime

# Runs as the root user of the official Caddy image: Caddy keeps its local certificate
# authority and certificates in the image volumes /data and /config, which belong to root.
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv

EXPOSE 80 443

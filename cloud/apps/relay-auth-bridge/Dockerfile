# Relay auth bridge: translates Orca desktop auth protocol to auth_center.
# Build from cloud/: docker build -f apps/relay-auth-bridge/Dockerfile .
FROM node:24.22.2-alpine@sha256:8a32c8cf649a49915a66e81e7a609223c708d0adabf288ee3f4077d765542f85 AS build
WORKDIR /app
ENV PATH="/opt/pnpm/node_modules/.bin:$PATH"
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY patches patches
RUN npm install --prefix /opt/pnpm --ignore-scripts --no-audit --no-fund "$(node -p 'require("./package.json").packageManager.split("+")[0]')" \
  && npm audit signatures --prefix /opt/pnpm
COPY apps/relay-auth-bridge/package.json apps/relay-auth-bridge/package.json
RUN pnpm install --frozen-lockfile --filter @orca-cloud/relay-auth-bridge...
COPY apps/relay-auth-bridge apps/relay-auth-bridge
RUN pnpm --filter @orca-cloud/relay-auth-bridge build

FROM node:24.22.2-alpine@sha256:8a32c8cf649a49915a66e81e7a609223c708d0adabf288ee3f4077d765542f85 AS runtime
ENV NODE_ENV=production
ENV PORT=8080
WORKDIR /app
RUN apk upgrade --no-cache
COPY --from=build /opt/pnpm /opt/pnpm
ENV PATH="/opt/pnpm/node_modules/.bin:$PATH"
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches patches
COPY apps/relay-auth-bridge/package.json apps/relay-auth-bridge/package.json
COPY --from=build /app/apps/relay-auth-bridge/dist apps/relay-auth-bridge/dist
RUN pnpm install --prod --frozen-lockfile --filter @orca-cloud/relay-auth-bridge... \
  && rm -rf patches /opt/pnpm /usr/local/lib/node_modules /opt/yarn-* /root/.cache /root/.local \
  && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
    /usr/local/bin/pnpm /usr/local/bin/pnpx /usr/local/bin/yarn /usr/local/bin/yarnpkg
USER node
EXPOSE 8080
CMD ["node", "apps/relay-auth-bridge/dist/index.js"]

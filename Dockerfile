FROM node:22-bookworm-slim

WORKDIR /app

# Install dependencies (better-sqlite3 ships prebuilt binaries, but keep the
# toolchain available in case a build is needed).
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

# Copy the source and build. `prebuild` seeds the demo dataset and generates a
# roster so the container starts on a populated, deterministic state.
COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV DATABASE_PATH=/app/data/roster.db
EXPOSE 3000

CMD ["npm", "start"]

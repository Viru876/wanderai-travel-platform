# ------------------------------------------------------------------
# WanderAI Backend — production image
# Plan Smarter. Travel Better. Powered by AI.
# Node.js + Express API served on port 5000.
# ------------------------------------------------------------------
FROM node:18-alpine

# Small init to reap zombies and forward signals cleanly.
RUN apk add --no-cache tini wget

WORKDIR /app

# Install production dependencies first so this layer is cached across
# code-only changes. Use the lockfile when present (npm ci), otherwise
# fall back to a plain install.
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then \
      npm ci --omit=dev; \
    else \
      npm install --omit=dev; \
    fi

# Copy application source.
COPY src ./src

ENV NODE_ENV=production \
    PORT=5000

EXPOSE 5000

# Probe the health endpoint the app exposes at /api/health.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost:5000/api/health || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "src/index.js"]

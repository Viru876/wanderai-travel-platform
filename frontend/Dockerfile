# ------------------------------------------------------------------
# WanderAI Frontend — multi-stage production image
# Plan Smarter. Travel Better. Powered by AI.
# Stage 1 builds the Vite SPA; stage 2 serves it with nginx.
# ------------------------------------------------------------------

# --- Stage 1: build the SPA -------------------------------------------------
FROM node:18-alpine AS build

WORKDIR /app

# VITE_API_URL is read at BUILD time by Vite. Default to same-origin /api,
# which nginx (stage 2) proxies to the backend service.
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL

# Install dependencies using the lockfile when present.
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then \
      npm ci; \
    else \
      npm install; \
    fi

# Copy the rest of the source and build.
COPY . .
RUN npm run build

# --- Stage 2: serve with nginx ----------------------------------------------
FROM nginx:alpine

# Custom config: SPA fallback routing + /api reverse proxy to the backend.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Static build output.
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

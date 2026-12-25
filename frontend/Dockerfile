# Stage 1: build the app to plain files.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && gzip -k out/mediapipe/* out/models/*

# Stage 2: nginx serves the files and forwards /api to the backend service.
FROM nginx:1.29-alpine
ENV PORT=3000 BACKEND_URL=http://backend:8000 PROXY_SECRET=""
# Only these are filled in; nginx's own $variables are left alone.
ENV NGINX_ENVSUBST_FILTER="^(PORT|BACKEND_URL|PROXY_SECRET)$"
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/out /usr/share/nginx/html
EXPOSE 3000

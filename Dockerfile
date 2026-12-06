# LifeFlow — Daily Life To-Do App
# Multi-stage build: small, fast, non-root image for AWS ECR / ECS Fargate
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
RUN npm test

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8000
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/app.js ./app.js
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/views ./views
COPY --from=build /app/public ./public
COPY --from=build /app/data ./data
RUN addgroup -S app && adduser -S app -G app && chown -R app:app /app
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8000/health || exit 1
CMD ["node", "app.js"]

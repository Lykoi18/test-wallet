# 1. deps: all packages, dev tools included
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

# 2. build: Prisma client + compiled TypeScript
FROM deps AS build
COPY . .
RUN npx prisma generate && npm run build

# 3. runtime: compiled code and production packages only
FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
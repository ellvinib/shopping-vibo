# Build stage
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
COPY server/package*.json ./server/
COPY client/package*.json ./client/
RUN npm install

COPY . .
RUN npm run build --workspace=client
RUN npm run build --workspace=server

# Production stage
FROM node:20-alpine AS production

WORKDIR /app
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/package*.json ./server/
COPY --from=builder /app/client/dist ./client/dist
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/docker-compose.yml ./

RUN npm install --workspace=server --production

ENV NODE_ENV=production
EXPOSE 3001

CMD ["node", "server/dist/index.js"]

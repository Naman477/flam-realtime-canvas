# --- Build Stage ---
FROM node:22-alpine AS builder

WORKDIR /app

# Copy root and sub-project dependency definitions
COPY package*.json ./
COPY client/package*.json ./client/
COPY server/package*.json ./server/

# Install all dependencies (both client and server)
RUN npm run install-all

# Copy workspace source files
COPY . .

# Build client and copy compiled files into server/public
RUN npm run build

# --- Production Stage ---
FROM node:22-alpine

WORKDIR /app

# Copy built server from the builder stage
COPY --from=builder /app/server ./server
COPY --from=builder /app/package*.json ./

# Install only production server dependencies
RUN npm install --omit=dev --prefix server

# Expose server listener port
EXPOSE 3001

ENV PORT=3001
ENV NODE_ENV=production

# Start Express & Socket.io server
CMD ["npm", "start"]

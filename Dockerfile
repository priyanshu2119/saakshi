# Multi-stage Dockerfile for SAAKSHI
# Stage 1: Build the Vite app
FROM node:22-alpine AS builder

WORKDIR /app

# Copy package files
COPY package.json package-lock.json* ./

# Install all dependencies (including devDependencies for build)
RUN npm ci

# Copy source code
COPY . .

# Build the Vite app
RUN npm run build

# Stage 2: Production image
FROM node:22-alpine AS production

WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S saakshi && \
    adduser -S saakshi -u 1001

# Copy package files
COPY package.json package-lock.json* ./

# Install production dependencies only
RUN npm ci --omit=dev && npm cache clean --force

# Copy built app from builder
COPY --from=builder /app/dist ./dist

# Copy server code
COPY server ./server

# Copy public assets (verify page, icons)
COPY public ./public

# Copy data directory (Hindi numbers, etc.)
COPY data ./data

# Create data directory for runtime storage
RUN mkdir -p /app/data && chown -R saakshi:saakshi /app/data

# Set environment variables
ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

# Expose port
EXPOSE 3000

# Switch to non-root user
USER saakshi

# Health check
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
  CMD wget -qO- http://localhost:3000/healthz || exit 1

# Start the server
CMD ["node", "server/index.js"]

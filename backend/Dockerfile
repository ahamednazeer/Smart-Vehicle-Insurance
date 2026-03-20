# Step 1: Build the application from source
FROM node:20-alpine AS builder

# Set the working directory
WORKDIR /app

# Install dependencies required for native modules
RUN apk add --no-cache python3 make g++

# Copy package files and install all dependencies
COPY package*.json ./
RUN npm ci

# Copy the source code and build the application
COPY . .
RUN npm run build

# Prune devDependencies for a smaller production image
RUN npm prune --production

# Step 2: Create the production image
FROM node:20-alpine AS runner

# Set the working directory
WORKDIR /app

# Set environment to production
ENV NODE_ENV=production

# Copy built files and production dependencies from the builder stage
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./package.json

# Create a data directory for SQLite and set permissions
RUN mkdir -p data && chmod 777 data

# Expose the application port (default NestJS 3001)
EXPOSE 3001

# Command to run the application
CMD ["node", "dist/main"]

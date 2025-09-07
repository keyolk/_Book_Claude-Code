FROM node:18-alpine

WORKDIR /app

# Copy package.json
COPY apps/admin/package*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY apps/admin/ ./

# Expose port
EXPOSE 3200

# Start the admin app
CMD ["npm", "run", "dev"]
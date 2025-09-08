FROM node:18-alpine

WORKDIR /app

# Copy service package.json
COPY services/product/package*.json ./

# Install dependencies
RUN npm install

# Copy service source code  
COPY services/product/ ./

# Expose port
EXPOSE 3002

# Start the service
CMD ["npm", "start"]

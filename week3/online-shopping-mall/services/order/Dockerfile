FROM node:18-alpine

WORKDIR /app

# Copy service package.json
COPY services/order/package*.json ./

# Install dependencies
RUN npm install

# Copy service source code  
COPY services/order/ ./

# Expose port
EXPOSE 3003

# Start the service
CMD ["npm", "start"]

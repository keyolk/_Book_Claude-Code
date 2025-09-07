FROM node:18-alpine

WORKDIR /app

# Copy service package.json
COPY services/payment/package*.json ./

# Install dependencies
RUN npm install

# Copy service source code  
COPY services/payment/ ./

# Expose port
EXPOSE 3004

# Start the service
CMD ["npm", "start"]

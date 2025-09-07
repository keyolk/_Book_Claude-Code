FROM node:18-alpine

WORKDIR /app

# Copy service package.json
COPY services/user/package*.json ./

# Install dependencies
RUN npm install

# Copy service source code  
COPY services/user/ ./

# Expose port
EXPOSE 3001

# Start the user service
CMD ["npm", "start"]
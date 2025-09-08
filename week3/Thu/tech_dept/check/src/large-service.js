const express = require('express');
const _ = require('lodash');

/**
 * This is a large service file that demonstrates various anti-patterns
 * and code smells that contribute to technical debt.
 */
class LargeService {
  constructor() {
    this.data = [];
    this.cache = new Map();
    this.config = {};
    this.logger = console;
    this.metrics = {};
    this.initialized = false;
  }

  initialize(config) {
    this.config = config;
    this.initialized = true;
    this.logger.log('Service initialized');
  }

  // Method 1: User management with mixed concerns
  createUser(userData) {
    // Validation logic mixed with business logic
    if (!userData.email || !userData.name) {
      throw new Error('Invalid user data');
    }
    
    // Direct database-like operations
    const user = {
      id: this.generateId(),
      email: userData.email.toLowerCase(),
      name: userData.name,
      createdAt: new Date(),
      updatedAt: new Date(),
      status: 'active'
    };
    
    this.data.push(user);
    this.cache.set(user.id, user);
    this.updateMetrics('userCreated');
    
    return user;
  }

  // Method 2: Complex query logic
  findUsers(criteria) {
    let results = [...this.data];
    
    if (criteria.email) {
      results = results.filter(u => u.email.includes(criteria.email));
    }
    
    if (criteria.name) {
      results = results.filter(u => u.name.toLowerCase().includes(criteria.name.toLowerCase()));
    }
    
    if (criteria.status) {
      results = results.filter(u => u.status === criteria.status);
    }
    
    if (criteria.createdAfter) {
      results = results.filter(u => u.createdAt > new Date(criteria.createdAfter));
    }
    
    if (criteria.createdBefore) {
      results = results.filter(u => u.createdAt < new Date(criteria.createdBefore));
    }
    
    // Sorting logic
    if (criteria.sortBy) {
      results.sort((a, b) => {
        const aVal = a[criteria.sortBy];
        const bVal = b[criteria.sortBy];
        
        if (criteria.sortOrder === 'desc') {
          return aVal < bVal ? 1 : -1;
        }
        return aVal > bVal ? 1 : -1;
      });
    }
    
    // Pagination
    if (criteria.page && criteria.limit) {
      const start = (criteria.page - 1) * criteria.limit;
      results = results.slice(start, start + criteria.limit);
    }
    
    this.updateMetrics('userQuery');
    return results;
  }

  // Method 3: Update operations with business logic
  updateUser(id, updates) {
    const user = this.cache.get(id) || this.data.find(u => u.id === id);
    
    if (!user) {
      throw new Error('User not found');
    }
    
    // Validation logic
    if (updates.email && !this.isValidEmail(updates.email)) {
      throw new Error('Invalid email format');
    }
    
    if (updates.name && updates.name.length < 2) {
      throw new Error('Name too short');
    }
    
    // Update logic
    Object.keys(updates).forEach(key => {
      if (['email', 'name', 'status'].includes(key)) {
        user[key] = updates[key];
      }
    });
    
    user.updatedAt = new Date();
    
    // Update cache
    this.cache.set(id, user);
    
    // Update array
    const index = this.data.findIndex(u => u.id === id);
    if (index !== -1) {
      this.data[index] = user;
    }
    
    this.updateMetrics('userUpdated');
    return user;
  }

  // Method 4: Delete operations
  deleteUser(id) {
    const userIndex = this.data.findIndex(u => u.id === id);
    
    if (userIndex === -1) {
      throw new Error('User not found');
    }
    
    // Remove from array
    const deletedUser = this.data.splice(userIndex, 1)[0];
    
    // Remove from cache
    this.cache.delete(id);
    
    // Log the deletion
    this.logger.log(`User ${id} deleted by system`);
    
    this.updateMetrics('userDeleted');
    return deletedUser;
  }

  // Method 5: Bulk operations
  bulkCreateUsers(usersData) {
    const createdUsers = [];
    const errors = [];
    
    for (let i = 0; i < usersData.length; i++) {
      try {
        const user = this.createUser(usersData[i]);
        createdUsers.push(user);
      } catch (error) {
        errors.push({ index: i, error: error.message, data: usersData[i] });
      }
    }
    
    return { created: createdUsers, errors };
  }

  // Method 6: Export functionality
  exportUsers(format = 'json') {
    const users = [...this.data];
    
    if (format === 'json') {
      return JSON.stringify(users, null, 2);
    }
    
    if (format === 'csv') {
      const headers = 'id,email,name,status,createdAt,updatedAt\n';
      const rows = users.map(u => 
        `${u.id},${u.email},${u.name},${u.status},${u.createdAt.toISOString()},${u.updatedAt.toISOString()}`
      ).join('\n');
      return headers + rows;
    }
    
    throw new Error('Unsupported export format');
  }

  // Method 7: Import functionality
  importUsers(data, format = 'json') {
    let usersData;
    
    if (format === 'json') {
      usersData = JSON.parse(data);
    } else if (format === 'csv') {
      const lines = data.split('\n');
      const headers = lines[0].split(',');
      usersData = lines.slice(1).map(line => {
        const values = line.split(',');
        return headers.reduce((obj, header, index) => {
          obj[header] = values[index];
          return obj;
        }, {});
      });
    }
    
    return this.bulkCreateUsers(usersData);
  }

  // Method 8: Analytics and reporting
  getUserAnalytics() {
    const analytics = {
      totalUsers: this.data.length,
      activeUsers: this.data.filter(u => u.status === 'active').length,
      inactiveUsers: this.data.filter(u => u.status === 'inactive').length,
      usersByMonth: {},
      averageUsersPerDay: 0
    };
    
    // Calculate users by month
    this.data.forEach(user => {
      const month = user.createdAt.toISOString().substring(0, 7);
      analytics.usersByMonth[month] = (analytics.usersByMonth[month] || 0) + 1;
    });
    
    // Calculate average users per day (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const recentUsers = this.data.filter(u => u.createdAt > thirtyDaysAgo);
    analytics.averageUsersPerDay = recentUsers.length / 30;
    
    return analytics;
  }

  // Method 9: Cache management
  refreshCache() {
    this.cache.clear();
    this.data.forEach(user => {
      this.cache.set(user.id, user);
    });
    this.logger.log('Cache refreshed');
  }

  // Method 10: Utility methods
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  generateId() {
    return Date.now() + Math.random().toString(36).substring(2);
  }

  updateMetrics(operation) {
    if (!this.metrics[operation]) {
      this.metrics[operation] = 0;
    }
    this.metrics[operation]++;
  }

  // Method 11: Configuration management
  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    this.logger.log('Configuration updated');
  }

  getConfig() {
    return { ...this.config };
  }

  // Method 12: Health check
  healthCheck() {
    return {
      status: this.initialized ? 'healthy' : 'unhealthy',
      dataCount: this.data.length,
      cacheSize: this.cache.size,
      uptime: process.uptime(),
      memory: process.memoryUsage()
    };
  }

  // Method 13: Cleanup operations
  cleanup() {
    this.data = [];
    this.cache.clear();
    this.metrics = {};
    this.logger.log('Service cleaned up');
  }
}

module.exports = LargeService;
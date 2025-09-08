const express = require('express');
const _ = require('lodash');

class UserController {
  constructor() {
    this.users = [];
  }

  // TODO: Implement proper validation
  createUser(req, res) {
    const userData = req.body;
    // FIXME: This should use a proper validation library
    if (!userData.email) {
      return res.status(400).json({error: 'Email required'});
    }
    
    // Business logic mixed in controller - should be in service layer
    const user = {
      id: Date.now(),
      email: userData.email,
      name: userData.name,
      createdAt: new Date()
    };

    // TODO: Move to database layer
    this.users.push(user);
    
    res.json(user);
  }

  // FIXME: No pagination, will fail with large datasets
  getUsers(req, res) {
    res.json(this.users);
  }

  getUserById(req, res) {
    const id = parseInt(req.params.id);
    // TODO: Add proper error handling
    const user = this.users.find(u => u.id === id);
    res.json(user);
  }

  // FIXME: Direct array manipulation without proper checks
  deleteUser(req, res) {
    const id = parseInt(req.params.id);
    this.users = this.users.filter(u => u.id !== id);
    // TODO: Return proper response
    res.json({deleted: true});
  }
}

module.exports = UserController;
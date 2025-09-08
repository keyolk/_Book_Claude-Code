class ComplexProcessor {
  
  // High cyclomatic complexity function (>15)
  processComplexData(data, options) {
    let result = null;
    
    // Complexity: 1 (base)
    if (!data) { // +1 = 2
      return null;
    }
    
    if (data.type === 'user') { // +1 = 3
      if (data.status === 'active') { // +1 = 4
        if (data.role === 'admin') { // +1 = 5
          if (options.includePermissions) { // +1 = 6
            result = this.processAdminUser(data, options);
          } else { // +1 = 7
            result = this.processBasicAdmin(data);
          }
        } else if (data.role === 'moderator') { // +1 = 8
          if (options.includeModerationRights) { // +1 = 9
            result = this.processModerator(data, options);
          } else { // +1 = 10
            result = this.processBasicModerator(data);
          }
        } else { // +1 = 11
          result = this.processRegularUser(data);
        }
      } else if (data.status === 'inactive') { // +1 = 12
        if (data.suspensionReason) { // +1 = 13
          result = this.processSuspendedUser(data);
        } else { // +1 = 14
          result = this.processInactiveUser(data);
        }
      } else if (data.status === 'pending') { // +1 = 15
        result = this.processPendingUser(data);
      } else { // +1 = 16
        result = this.processUnknownStatusUser(data);
      }
    } else if (data.type === 'product') { // +1 = 17
      if (data.category === 'electronics') { // +1 = 18
        result = this.processElectronics(data);
      } else if (data.category === 'clothing') { // +1 = 19
        result = this.processClothing(data);
      } else { // +1 = 20
        result = this.processOtherProduct(data);
      }
    }
    
    return result;
  }

  processAdminUser(data, options) { return {processed: true, type: 'admin'}; }
  processBasicAdmin(data) { return {processed: true, type: 'basic-admin'}; }
  processModerator(data, options) { return {processed: true, type: 'moderator'}; }
  processBasicModerator(data) { return {processed: true, type: 'basic-moderator'}; }
  processRegularUser(data) { return {processed: true, type: 'user'}; }
  processSuspendedUser(data) { return {processed: true, type: 'suspended'}; }
  processInactiveUser(data) { return {processed: true, type: 'inactive'}; }
  processPendingUser(data) { return {processed: true, type: 'pending'}; }
  processUnknownStatusUser(data) { return {processed: true, type: 'unknown'}; }
  processElectronics(data) { return {processed: true, type: 'electronics'}; }
  processClothing(data) { return {processed: true, type: 'clothing'}; }
  processOtherProduct(data) { return {processed: true, type: 'other'}; }
}

module.exports = ComplexProcessor;
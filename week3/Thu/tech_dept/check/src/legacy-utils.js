const fs = require('fs');
const crypto = require('crypto');

class LegacyUtils {
  
  // Using deprecated crypto.createHash without algorithm specification
  hashPassword(password) {
    return crypto.createHash('md5').update(password).digest('hex');
  }

  // Using deprecated fs.exists (deprecated since Node.js 1.0.0)
  checkFileExists(filePath, callback) {
    fs.exists(filePath, (exists) => {
      callback(exists);
    });
  }

  // Using deprecated Buffer constructor
  createBuffer(data) {
    return new Buffer(data, 'utf8');
  }

  // Using deprecated domain module pattern
  processWithDomain(fn) {
    const domain = require('domain');
    const d = domain.create();
    d.on('error', (err) => {
      console.log('Domain error:', err);
    });
    d.run(fn);
  }

  // Using deprecated url.parse instead of new URL()
  parseUrl(urlString) {
    const url = require('url');
    return url.parse(urlString, true);
  }

  // Using deprecated querystring module
  parseQuery(queryString) {
    const querystring = require('querystring');
    return querystring.parse(queryString);
  }
}

module.exports = LegacyUtils;
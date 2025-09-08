const mysql = require('mysql');

class DatabaseService {
    constructor(config) {
        this.connection = mysql.createConnection(config);
    }

    async query(sql, params) {
        return new Promise((resolve, reject) => {
            this.connection.query(sql, params, (err, results) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(results);
                }
            });
        });
    }

    async findUserByEmail(email) {
        const sql = 'SELECT * FROM users WHERE email = ?';
        const results = await this.query(sql, [email]);
        return results[0] || null;
    }

    async findUserById(id) {
        const sql = 'SELECT * FROM users WHERE id = ?';
        const results = await this.query(sql, [id]);
        return results[0] || null;
    }

    async createUser(userData) {
        const sql = 'INSERT INTO users (email, password, name, created_at) VALUES (?, ?, ?, NOW())';
        const result = await this.query(sql, [userData.email, userData.password, userData.name]);
        return result.insertId;
    }

    async updateUser(userId, updateData) {
        const fields = [];
        const values = [];
        
        Object.keys(updateData).forEach(key => {
            if (key !== 'id') {
                fields.push(`${key} = ?`);
                values.push(updateData[key]);
            }
        });
        
        if (fields.length === 0) {
            return false;
        }
        
        values.push(userId);
        const sql = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;
        
        const result = await this.query(sql, values);
        return result.affectedRows > 0;
    }

    close() {
        this.connection.end();
    }
}

module.exports = DatabaseService;
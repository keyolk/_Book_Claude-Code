// Mock models for dependency analysis
const { Sequelize, DataTypes } = require('sequelize');

const sequelize = new Sequelize(process.env.DATABASE_URL || 'sqlite::memory:');

const User = sequelize.define('User', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    email: { type: DataTypes.STRING, unique: true, allowNull: false },
    password: { type: DataTypes.STRING, allowNull: false },
    firstName: DataTypes.STRING,
    lastName: DataTypes.STRING,
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
    emailVerified: { type: DataTypes.BOOLEAN, defaultValue: false },
    lastLoginAt: DataTypes.DATE,
    deactivatedAt: DataTypes.DATE,
    deactivatedBy: DataTypes.INTEGER
});

const Role = sequelize.define('Role', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, unique: true, allowNull: false },
    description: DataTypes.STRING
});

const Permission = sequelize.define('Permission', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, unique: true, allowNull: false },
    resource: DataTypes.STRING,
    action: DataTypes.STRING
});

const UserSession = sequelize.define('UserSession', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    refreshToken: { type: DataTypes.STRING, allowNull: false },
    ipAddress: DataTypes.STRING,
    userAgent: DataTypes.STRING,
    expiresAt: DataTypes.DATE
});

const AuditLog = sequelize.define('AuditLog', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    userId: DataTypes.INTEGER,
    targetUserId: DataTypes.INTEGER,
    action: DataTypes.STRING,
    details: DataTypes.TEXT,
    ipAddress: DataTypes.STRING
});

// Associations
User.belongsToMany(Role, { through: 'UserRoles' });
Role.belongsToMany(User, { through: 'UserRoles' });
Role.belongsToMany(Permission, { through: 'RolePermissions' });
Permission.belongsToMany(Role, { through: 'RolePermissions' });
UserSession.belongsTo(User, { foreignKey: 'userId' });
AuditLog.belongsTo(User, { foreignKey: 'userId' });

module.exports = {
    sequelize,
    User,
    Role,
    Permission,
    UserSession,
    AuditLog
};
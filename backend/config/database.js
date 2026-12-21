const { Sequelize } = require('sequelize');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true });
const { leerConfiguracionDatabase } = require('./databaseEnv');
const config = leerConfiguracionDatabase(process.env);

const sequelize = new Sequelize(
    config.database,
    config.username,
    config.password,
    {
        host: config.host,
        port: config.port,
        dialect: 'mysql',
        logging: false
    }
);

module.exports = sequelize;

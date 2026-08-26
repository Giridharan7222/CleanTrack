import { Sequelize } from "sequelize-typescript";
import { appConfig } from "./app";
import models from "../models";

const options = {
  dialect: "postgres" as const,
  // Opt-in rather than on-by-default in development: every request would
  // otherwise bury the application's own output in generated SQL.
  // Set DATABASE_LOGGING=true when you need to see the queries.
  logging: appConfig.database.logging ? (sql: string) => console.debug(sql) : false,
  dialectOptions: {
    ssl: appConfig.database.ssl ? { require: true, rejectUnauthorized: false } : false,
  },
  pool: appConfig.database.pool,
  define: {
    // Postgres columns are snake_case; the TypeScript domain is camelCase.
    // Models declare the mapping explicitly per column, and this covers the
    // timestamps Sequelize manages itself.
    underscored: true,
  },
};

const database = appConfig.database.url
  ? new Sequelize(appConfig.database.url, options)
  : new Sequelize({
      ...options,
      host: appConfig.database.host,
      port: appConfig.database.port,
      database: appConfig.database.name,
      username: appConfig.database.user,
      password: appConfig.database.password,
    });

database.addModels(models as never);

export default database;

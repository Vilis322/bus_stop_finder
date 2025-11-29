import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

// Server configuration
export const config = {
  port: process.env.PORT || 3000
};

// Database configuration from environment variables
export const dbConfig = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 20000
};

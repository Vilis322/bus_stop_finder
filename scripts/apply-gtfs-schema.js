import fs from 'fs';
import { pool } from '../server/db.js';

async function applyGTFSSchema() {
  try {
    console.log('Reading gtfs-tables.sql...');
    const schema = fs.readFileSync('db/gtfs-tables.sql', 'utf8');

    // Remove comments and split by semicolons
    const lines = schema.split('\n');
    const cleanedLines = lines.filter(line => !line.trim().startsWith('--') && line.trim().length > 0);
    const cleanedSchema = cleanedLines.join('\n');

    const statements = cleanedSchema
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    console.log('Applying GTFS schema...');
    console.log(`Found ${statements.length} SQL statements to execute\n`);

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      console.log(`Executing statement ${i + 1}/${statements.length}...`);
      try {
        await pool.query(statement);
        console.log('✓ Success\n');
      } catch (err) {
        console.error(`✗ Failed: ${err.message}`);
        console.error(`Statement: ${statement.substring(0, 100)}...\n`);
        throw err;
      }
    }

    console.log('✓ GTFS schema applied successfully!');

    // Verify tables were created
    const tables = ['kyrylo_pryiomyshev_routes', 'kyrylo_pryiomyshev_trips', 'kyrylo_pryiomyshev_stop_times'];
    for (const table of tables) {
      const [rows] = await pool.query(`SHOW TABLES LIKE "${table}"`);
      if (rows.length > 0) {
        console.log(`✓ Table ${table} created`);
      }
    }

  } catch (error) {
    console.error('Error applying GTFS schema:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

applyGTFSSchema();

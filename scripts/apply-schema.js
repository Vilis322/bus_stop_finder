import fs from 'fs';
import { pool } from '../server/db.js';

async function applySchema() {
  try {
    console.log('Reading schema.sql...');
    const schema = fs.readFileSync('db/schema.sql', 'utf8');

    // Remove comments and split by semicolons
    const lines = schema.split('\n');
    const cleanedLines = lines.filter(line => !line.trim().startsWith('--') && line.trim().length > 0);
    const cleanedSchema = cleanedLines.join('\n');

    const statements = cleanedSchema
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    console.log('Applying database schema...');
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

    console.log('✓ Database schema applied successfully!');

    // Verify table was created
    const [tables] = await pool.query('SHOW TABLES LIKE "kyrylo_pryiomyshev_stops"');
    if (tables.length > 0) {
      console.log('✓ Table kyrylo_pryiomyshev_stops created');

      // Show table structure
      const [columns] = await pool.query('DESCRIBE kyrylo_pryiomyshev_stops');
      console.log('\nTable structure:');
      console.table(columns);
    }

  } catch (error) {
    console.error('Error applying schema:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

applySchema();

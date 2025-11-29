import fs from 'fs';
import { pool } from '../server/db.js';

async function migrateSchema() {
  try {
    console.log('Reading migration file...');
    const migration = fs.readFileSync('db/migrate-add-gtfs-columns.sql', 'utf8');

    // Remove comments and split by semicolons
    const lines = migration.split('\n');
    const cleanedLines = lines.filter(line => !line.trim().startsWith('--') && line.trim().length > 0);
    const cleanedMigration = cleanedLines.join('\n');

    const statements = cleanedMigration
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    console.log('Applying database migration...');
    console.log(`Found ${statements.length} SQL statements to execute\n`);

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      console.log(`Executing statement ${i + 1}/${statements.length}...`);
      try {
        await pool.query(statement);
        console.log('✓ Success\n');
      } catch (err) {
        // Ignore "Duplicate column" errors since we're using ADD COLUMN IF NOT EXISTS
        if (err.code === 'ER_DUP_FIELDNAME') {
          console.log('⚠ Column already exists, skipping\n');
        } else {
          console.error(`✗ Failed: ${err.message}`);
          console.error(`Statement: ${statement.substring(0, 100)}...\n`);
          throw err;
        }
      }
    }

    console.log('✓ Database migration completed successfully!');

    // Show updated table structure
    const [columns] = await pool.query('DESCRIBE kyrylo_pryiomyshev_stops');
    console.log('\nUpdated table structure:');
    console.table(columns);

  } catch (error) {
    console.error('Migration failed:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrateSchema();

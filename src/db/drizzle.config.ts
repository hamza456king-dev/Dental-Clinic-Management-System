import { defineConfig } from 'drizzle-kit';
import path from 'path';

const dataDir = path.resolve(process.env['DATA_DIR'] || path.join(process.cwd(), 'data'));

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials: {
    url: path.join(dataDir, 'clinic.db'),
  },
  verbose: true,
});

import 'dotenv/config';
import app from './src/app.js';
import { connectDatabase } from './src/config/db.js';

const port = Number(process.env.PORT || 5000);

async function bootstrap() {
  await connectDatabase();

  app.listen(port, () => {
    console.log(`API server listening on http://localhost:${port}`);
  });
}

bootstrap().catch((error) => {
  console.error('Failed to start backend:', error);
  process.exit(1);
});


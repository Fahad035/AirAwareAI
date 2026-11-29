
import dotenv from 'dotenv';
import { app } from './server/app.js';

dotenv.config();

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;

app.listen(PORT, () => {
  console.log(`[AirAware AI] Backend listening on port ${PORT}`);
});

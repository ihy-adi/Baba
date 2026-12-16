import { app } from './app.js';
import { one } from './db.js';
import { seed } from './seed.js';

if (!one('SELECT id FROM games LIMIT 1')) seed(); // first boot: load demo data

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`BrightQuest API on http://localhost:${port}`));

// Entry point on Vercel: every request is sent here (see vercel.json) and
// handled by the Express app. Locally the app runs from src/server.js.
import { createApp } from '../src/app.js';

export default createApp();

import express from 'express';
import cors from 'cors';
import path from 'path';
import routes from './routes';

const app = express();

// CORS Configuration with hardcoded domain sitara.biz.id & Netlify previews
const allowedOrigins = [
  'https://sitara.biz.id',
  'https://www.sitara.biz.id',
  'http://localhost:5173',
  'http://localhost:3000'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      allowedOrigins.indexOf(origin) !== -1 ||
      origin.endsWith('.sitara.biz.id') ||
      origin.endsWith('.netlify.app') ||
      origin.endsWith('.vercel.app')
    ) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true
}));

app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Logger
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Routes
app.use('/api', routes);

// Health check endpoints (Passive status check — auto-ping disabled)
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', platform: 'netlify', mode: 'cache-first', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', platform: 'netlify', mode: 'cache-first', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

// Root Endpoint
app.get('/', (req, res) => {
  res.json({
    app: 'SITARA Backend API (RT-Prioritas)',
    domain: 'sitara.biz.id',
    status: 'online',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Terjadi kesalahan pada server!' });
});

export default app;


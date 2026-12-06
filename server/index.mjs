import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { aiEngine } from './aiEngine.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 10000;
const HOST = '0.0.0.0';
const JWT_SECRET = process.env.JWT_SECRET || 'esports_production_master_jwt_secret_99812';
const ENCRYPTION_KEY = (process.env.ENCRYPTION_KEY || 'esports_32_byte_aes_secret_key_prod!').padEnd(32, '!').slice(0, 32);

// ==========================================
// SECURITY & ENCRYPTION HELPERS
// ==========================================
function encryptSecret(plaintext) {
  if (!plaintext) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

function decryptSecret(encryptedPayload) {
  if (!encryptedPayload || !encryptedPayload.includes(':')) return '';
  try {
    const [ivHex, authTagHex, encryptedText] = encryptedPayload.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    console.error('Decryption failure:', err.message);
    return '';
  }
}

// ==========================================
// MULTI-DATABASE ROTATION & PRISMA SHARD POOL
// ==========================================
class DatabaseRotationManager {
  constructor() {
    this.primaryDbUrl = process.env.DATABASE_URL || '';
    this.activeShardId = 'SHARD_PRIMARY';
    this.isLocked = false;
    this.pools = new Map();

    // Default primary client
    this.pools.set('SHARD_PRIMARY', {
      id: 'SHARD_PRIMARY',
      name: 'Neon PostgreSQL Virginia (Primary)',
      client: new PrismaClient({
        datasources: { db: { url: this.primaryDbUrl || 'postgresql://postgres:postgres@localhost:5432/esports_db' } }
      }),
      status: 'ACTIVE',
      url: this.primaryDbUrl
    });

    // Secondary shard configuration if supplied via environment
    if (process.env.DATABASE_URL_SECONDARY) {
      this.pools.set('SHARD_SECONDARY', {
        id: 'SHARD_SECONDARY',
        name: 'Neon PostgreSQL Frankfurt (Secondary Shard)',
        client: new PrismaClient({
          datasources: { db: { url: process.env.DATABASE_URL_SECONDARY } }
        }),
        status: 'STANDBY',
        url: process.env.DATABASE_URL_SECONDARY
      });
    }
  }

  getActiveClient() {
    const shard = this.pools.get(this.activeShardId);
    return shard ? shard.client : this.pools.get('SHARD_PRIMARY').client;
  }

  getAllClients() {
    return Array.from(this.pools.values()).map(s => ({ id: s.id, name: s.name, client: s.client }));
  }

  switchActiveShard(targetShardId) {
    if (this.isLocked) throw new Error('Database rotation is currently locked. Retry shortly.');
    this.isLocked = true;
    try {
      if (!this.pools.has(targetShardId)) {
        throw new Error(`Target shard ${targetShardId} is not registered in the cluster pool.`);
      }
      this.activeShardId = targetShardId;
      this.pools.forEach((shard, id) => {
        shard.status = id === targetShardId ? 'ACTIVE' : 'STANDBY';
      });
      console.log(`[DB ROTATION] Write operations successfully directed to ${targetShardId}`);
      return { success: true, activeShard: targetShardId };
    } finally {
      this.isLocked = false;
    }
  }

  getHealthSummary() {
    return Array.from(this.pools.entries()).map(([id, info]) => ({
      id,
      name: info.name,
      status: info.status,
      isActiveWrites: id === this.activeShardId,
      configured: Boolean(info.url)
    }));
  }
}

const dbManager = new DatabaseRotationManager();

// ==========================================
// DETERMINISTIC BACKEND POINTS CALCULATION
// Total Points = Placement Points + Kill Points + Bonus - Penalty
// ==========================================
function calculateDeterministicStandings(teams, matches, scoringRules) {
  const map = new Map();

  teams.forEach(team => {
    map.set(team.id, {
      teamId: team.id,
      slot: team.slot || 1,
      name: team.name,
      logo: team.logo,
      matchesPlayed: 0,
      wins: 0,
      placementPoints: 0,
      kills: 0,
      killPoints: 0,
      bonus: 0,
      penalty: 0,
      totalPoints: 0
    });
  });

  matches.forEach(m => {
    const results = Array.isArray(m.results) ? m.results : [];
    results.forEach(res => {
      const entry = map.get(res.teamId);
      if (entry) {
        entry.matchesPlayed += 1;
        if (res.placement === 1) entry.wins += 1;

        const pPoints = scoringRules.placementPoints[res.placement] || 0;
        const kPoints = (res.kills || 0) * (scoringRules.killPointMultiplier || 1);
        const bonus = (res.bonus || 0) + (res.placement === 1 ? (scoringRules.booyahBonus || 0) : 0);
        const penalty = res.penalty || 0;

        entry.placementPoints += pPoints;
        entry.kills += (res.kills || 0);
        entry.killPoints += kPoints;
        entry.bonus += bonus;
        entry.penalty += penalty;
        entry.totalPoints += (pPoints + kPoints + bonus - penalty);
      }
    });
  });

  // Deterministic Rank Tie-Breaking
  return Array.from(map.values()).sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.placementPoints !== a.placementPoints) return b.placementPoints - a.placementPoints;
    if (b.kills !== a.kills) return b.kills - a.kills;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.slot - b.slot;
  });
}

// ==========================================
// MIDDLEWARES & BODY PARSING
// ==========================================
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(cookieParser());

// Auth Token Middleware
function authenticateUser(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : req.cookies.jwt_auth;

  if (!token) {
    req.user = { id: 'anon_operator', role: 'USER' };
    return next();
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    req.user = { id: 'anon_operator', role: 'USER' };
    next();
  }
}

app.use(authenticateUser);

// ==========================================
// REST API ROUTES
// ==========================================

// 1. System Health Check
app.get(['/health', '/api/health'], async (req, res) => {
  const dbHealth = dbManager.getHealthSummary();
  res.json({
    status: 'ONLINE',
    service: 'Triple Strike Esports Points Engine',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: dbHealth,
    primaryAi: aiEngine.primaryProvider
  });
});

// 2. Multi-AI Vision OCR Screenshot Scanner
app.post('/api/ai/scan-match', async (req, res) => {
  try {
    const { provider, images } = req.body;
    if (!images || !Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ success: false, error: 'No image payloads supplied for OCR analysis.' });
    }

    const ocrResult = await aiEngine.scanImage({
      provider: provider || aiEngine.primaryProvider,
      images
    });

    res.json({
      success: true,
      extracted: ocrResult
    });
  } catch (err) {
    console.error('AI OCR processing error:', err.message);
    res.status(500).json({
      success: false,
      error: `AI OCR Failed: ${err.message}. Manual entry is accessible at all times.`
    });
  }
});

// 3. AI Engine Provider Connection Test
app.get('/api/ai/test-connection', async (req, res) => {
  try {
    const provider = req.query.provider || aiEngine.primaryProvider;
    const testResult = await aiEngine.testConnection(provider);
    res.json(testResult);
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// 4. Standings Calculator Endpoint
app.post('/api/calculate-standings', (req, res) => {
  try {
    const { teams, matches, scoringRules } = req.body;
    if (!teams || !matches || !scoringRules) {
      return res.status(400).json({ success: false, error: 'Incomplete parameters for standing computation.' });
    }

    const calculated = calculateDeterministicStandings(teams, matches, scoringRules);
    res.json({ success: true, standings: calculated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 5. Database Rotation Manager Switch (Super Admin)
app.post('/api/admin/database/rotate', (req, res) => {
  if (req.user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ error: 'Super Admin permission required for database shard switching.' });
  }

  const { targetShardId } = req.body;
  try {
    const result = dbManager.switchActiveShard(targetShardId);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// 6. Full System Backup Dump (Super Admin)
app.get('/api/admin/backup/export', async (req, res) => {
  if (req.user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ error: 'Super Admin permission required.' });
  }

  try {
    const backupDump = {
      exportVersion: '4.0.0',
      exportedAt: new Date().toISOString(),
      activeShard: dbManager.activeShardId,
      shards: dbManager.getHealthSummary()
    };
    res.json({ success: true, backup: backupDump });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// STATIC FRONTEND SERVING & SPA FALLBACK
// ==========================================
const distPath = path.resolve(__dirname, '../dist');
app.use(express.static(distPath));

app.get('*', (req, res) => {
  // If static build exists, serve dist/index.html, otherwise serve responsive placeholder
  res.sendFile(path.join(distPath, 'index.html'), (err) => {
    if (err) {
      res.status(200).send(`
        <!DOCTYPE html>
        <html>
          <head><title>Esports Engine Initializing</title></head>
          <body style="background:#07050e;color:#c084fc;font-family:sans-serif;padding:40px;text-align:center;">
            <h2>Triple Strike Esports Points Engine Backend Online</h2>
            <p style="color:#94a3b8;">Listening on port ${PORT}. Run <code>npm run build</code> to produce production assets.</p>
          </body>
        </html>
      `);
    }
  });
});

// ==========================================
// SERVER INITIALIZATION
// ==========================================
app.listen(PORT, HOST, () => {
  console.log(`====================================================`);
  console.log(` Triple Strike Esports Engine v4.0 is active `);
  console.log(` Listening on: http://${HOST}:${PORT} `);
  console.log(` Active Database Shard: ${dbManager.activeShardId} `);
  console.log(` Primary AI Vision Provider: ${aiEngine.primaryProvider} `);
  console.log(`====================================================`);
});

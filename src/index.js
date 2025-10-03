import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { serve } from 'inngest/express';
import { inngest } from './inngest/client.js';
import { inngestFunctions } from './inngest/functions.js';
import { searchEmails, getEmailById, getStats, clearEmails, createBackup } from './services/storage.service.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.use(express.static('public'));

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok',
    service: 'Gmail Ingest Search API',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/stats', async (req, res) => {
  try {
    const stats = await getStats();
    res.json({ success: true, stats });
  } catch (error) {
    console.error('Error getting stats:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/emails/search', async (req, res) => {
  try {
    const filters = {
      keyword: req.query.keyword,
      from: req.query.from,
      to: req.query.to,
      subject: req.query.subject,
      dateFrom: req.query.dateFrom,
      dateTo: req.query.dateTo,
      label: req.query.label,
      hasAttachment: req.query.hasAttachment ? req.query.hasAttachment === 'true' : undefined,
      sortOrder: req.query.sortOrder || 'desc',
      page: req.query.page || 1,
      limit: req.query.limit || 20
    };

    const result = await searchEmails(filters);
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('Error searching emails:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/emails/:id', async (req, res) => {
  try {
    const email = await getEmailById(req.params.id);
    if (!email) {
      return res.status(404).json({ success: false, error: 'Email not found' });
    }
    res.json({ success: true, email });
  } catch (error) {
    console.error('Error getting email:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/sync', async (req, res) => {
  try {
    const { count = 100, query = '', createBackupFirst = false } = req.body;

    await inngest.send({
      name: 'gmail/sync.requested',
      data: {
        count,
        query,
        createBackupFirst
      }
    });

    res.json({ 
      success: true, 
      message: `Email sync initiated for ${count} emails`,
      note: 'Check Inngest dashboard for progress'
    });
  } catch (error) {
    console.error('Error triggering sync:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/sync/batch', async (req, res) => {
  try {
    const { totalCount = 500, batchSize = 100, query = '' } = req.body;

    await inngest.send({
      name: 'gmail/sync.batch.requested',
      data: {
        totalCount,
        batchSize,
        query
      }
    });

    res.json({ 
      success: true, 
      message: `Batch email sync initiated for ${totalCount} emails in batches of ${batchSize}`,
      note: 'Check Inngest dashboard for progress'
    });
  } catch (error) {
    console.error('Error triggering batch sync:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/backup', async (req, res) => {
  try {
    const backupFile = await createBackup();
    res.json({ 
      success: true, 
      message: 'Backup created successfully',
      file: backupFile
    });
  } catch (error) {
    console.error('Error creating backup:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/emails', async (req, res) => {
  try {
    await clearEmails();
    res.json({ 
      success: true, 
      message: 'All emails cleared from storage'
    });
  } catch (error) {
    console.error('Error clearing emails:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.use(
  '/api/inngest',
  serve({
    client: inngest,
    functions: inngestFunctions,
    signingKey: process.env.INNGEST_SIGNING_KEY
  })
);

app.listen(PORT, () => {
  console.log(`\n🚀 Gmail Ingest Search API is running!`);
  console.log(`📍 Server: http://localhost:${PORT}`);
  console.log(`🔍 API Docs: http://localhost:${PORT}/api/health`);
  console.log(`🎨 Web UI: http://localhost:${PORT}`);
  console.log(`🔧 Inngest: http://localhost:${PORT}/api/inngest`);
  console.log(`\n💡 Next steps:`);
  console.log(`   1. Ensure your .env file is configured with API keys`);
  console.log(`   2. Run "npm run inngest:dev" in another terminal to start Inngest Dev Server`);
  console.log(`   3. Open http://localhost:${PORT} to use the search interface`);
  console.log(`   4. Trigger email sync via POST to /api/sync\n`);
});

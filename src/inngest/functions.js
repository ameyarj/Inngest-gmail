import { inngest } from './client.js';
import { fetchEmails } from '../services/gmail.service.js';
import { addEmails, createBackup } from '../services/storage.service.js';


export const syncGmailEmails = inngest.createFunction(
  { 
    id: 'sync-gmail-emails',
    name: 'Sync Gmail Emails'
  },
  { event: 'gmail/sync.requested' },
  async ({ event, step }) => {
    const { count = 100, query = '', createBackupFirst = false } = event.data;

    if (createBackupFirst) {
      const backupFile = await step.run('create-backup', async () => {
        return await createBackup();
      });
      console.log(`✅ Backup created: ${backupFile}`);
    }

    const result = await step.run('fetch-and-store-emails', async () => {
      console.log(`📧 Fetching ${count} emails from Gmail...`);
      const emails = await fetchEmails(count, query);
      console.log(`✅ Fetched ${emails.length} emails`);
      
      console.log(`💾 Storing ${emails.length} emails to disk...`);
      const storeResult = await addEmails(emails);
      console.log(`✅ Stored: ${storeResult.added} new, ${storeResult.duplicates} duplicates, ${storeResult.total} total in storage`);
      
      return {
        fetched: emails.length,
        added: storeResult.added,
        duplicates: storeResult.duplicates,
        total: storeResult.total
      };
    });

    return {
      success: true,
      message: `Successfully synced ${result.added} new emails`,
      stats: {
        fetched: result.fetched,
        added: result.added,
        duplicates: result.duplicates,
        totalInStorage: result.total
      },
      timestamp: new Date().toISOString()
    };
  }
);


export const syncGmailEmailsBatch = inngest.createFunction(
  {
    id: 'sync-gmail-emails-batch',
    name: 'Sync Gmail Emails in Batches'
  },
  { event: 'gmail/sync.batch.requested' },
  async ({ event, step }) => {
    const { totalCount = 500, batchSize = 100, query = '' } = event.data;
    const batches = Math.ceil(totalCount / batchSize);

    console.log(`\n🔄 Starting batch sync: ${totalCount} emails in ${batches} batches of ${batchSize}`);
    const results = [];

    for (let i = 0; i < batches; i++) {
      const batchResult = await step.run(`fetch-batch-${i + 1}`, async () => {
        const count = Math.min(batchSize, totalCount - (i * batchSize));
        console.log(`\n📦 Processing batch ${i + 1}/${batches} (${count} emails)...`);
        
        const emails = await fetchEmails(count, query);
        console.log(`✅ Fetched ${emails.length} emails in batch ${i + 1}`);
        
        console.log(`💾 Saving ${emails.length} emails to storage...`);
        const storeResult = await addEmails(emails);
        console.log(`✅ Stored batch ${i + 1}: ${storeResult.added} new, ${storeResult.duplicates} duplicates, ${storeResult.total} total`);
        
        return {
          batch: i + 1,
          fetched: emails.length,
          added: storeResult.added,
          duplicates: storeResult.duplicates
        };
      });

      results.push(batchResult);

      if (i < batches - 1) {
        await step.sleep(`batch-delay-${i + 1}`, '2s');
      }
    }

    const totals = results.reduce(
      (acc, batch) => ({
        fetched: acc.fetched + batch.fetched,
        added: acc.added + batch.added,
        duplicates: acc.duplicates + batch.duplicates
      }),
      { fetched: 0, added: 0, duplicates: 0 }
    );

    return {
      success: true,
      message: `Successfully synced ${totals.added} new emails in ${batches} batches`,
      batches: results,
      totals,
      timestamp: new Date().toISOString()
    };
  }
);

export const inngestFunctions = [
  syncGmailEmails,
  syncGmailEmailsBatch
];

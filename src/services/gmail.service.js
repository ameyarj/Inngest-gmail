import dotenv from 'dotenv';
dotenv.config();

const PICA_API_BASE = 'https://api.picaos.com/v1/passthrough';
const ACTION_IDS = {
  loadGmailEmails: 'conn_mod_def::GGSNOTZxFUU::ZWXBuJboTpS3Q_U06pF8gA' 
};

async function fetchEmailsWithCustomAction(count = 100, query = '', label = '') {
  console.log(`\n🚀 Fetching ${count} emails using custom Pica action...`);
  
  const batchSize = 50;
  const batches = Math.ceil(count / batchSize);
  const allEmails = [];

  for (let i = 0; i < batches; i++) {
    const emailsInBatch = Math.min(batchSize, count - (i * batchSize));
    console.log(`📦 Batch ${i + 1}/${batches}: Fetching ${emailsInBatch} emails...`);

    const requestBody = {
      connectionKey: process.env.GMAIL_CONNECTION_KEY,
      numberOfEmails: emailsInBatch
    };

    if (query) requestBody.query = query;
    if (label) requestBody.label = label;

    const headers = {
      'x-pica-secret': process.env.PICA_API_KEY,
      'x-pica-connection-key': process.env.GMAIL_CONNECTION_KEY,
      'x-pica-action-id': ACTION_IDS.loadGmailEmails,
      'Content-Type': 'application/json'
    };

    try {
      const response = await fetch(`${PICA_API_BASE}/xutotxlzehcscjxctjvi.supabase.co/functions/v1/load-gmail-emails`, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Pica API Error ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      
      if (data.emails && data.emails.length > 0) {
        const transformedEmails = data.emails.map(email => ({
          id: email.messageId,
          threadId: email.threadId,
          labelIds: email.labelIds || [],
          snippet: email.snippet || '',
          internalDate: email.internalDate,
          from: email.sender,
          to: email.receiver,
          subject: email.subject,
          date: email.time,
          body: email.body || '',
          sizeEstimate: email.body?.length || 0,
          raw: email
        }));

        allEmails.push(...transformedEmails);
        console.log(`✅ Batch ${i + 1} complete: ${transformedEmails.length} emails fetched`);
      } else {
        console.log(`⚠️ Batch ${i + 1}: No emails found`);
      }

      if (i < batches - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    } catch (error) {
      console.error(`❌ Error in batch ${i + 1}:`, error.message);
    }
  }

  console.log(`✅ Successfully fetched ${allEmails.length} emails total`);
  return allEmails;
}

export async function fetchEmails(count = 100, query = '', label = '') {
  return await fetchEmailsWithCustomAction(count, query, label);
}

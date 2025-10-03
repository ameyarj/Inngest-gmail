import fs from 'fs/promises';

const STORAGE_FILE = 'emails.json';


async function initStorage() {
  try {
    await fs.access(STORAGE_FILE);
  } catch {
    await fs.writeFile(STORAGE_FILE, JSON.stringify({ emails: [], lastSync: null, totalCount: 0 }, null, 2));
    console.log('📁 Created new storage file: emails.json');
  }
}

export async function readEmails() {
  await initStorage();
  const data = await fs.readFile(STORAGE_FILE, 'utf-8');
  return JSON.parse(data);
}


export async function writeEmails(emails) {
  const data = {
    emails,
    lastSync: new Date().toISOString(),
    totalCount: emails.length
  };
  await fs.writeFile(STORAGE_FILE, JSON.stringify(data, null, 2));
  console.log(`💾 Saved ${emails.length} emails to storage`);
}

export async function addEmails(newEmails) {
  const storage = await readEmails();
  const existingIds = new Set(storage.emails.map(e => e.id));
  
  const uniqueEmails = newEmails.filter(email => !existingIds.has(email.id));
  const updatedEmails = [...storage.emails, ...uniqueEmails];
  
  await writeEmails(updatedEmails);
  console.log(`➕ Added ${uniqueEmails.length} new emails (${newEmails.length - uniqueEmails.length} duplicates skipped)`);
  
  return {
    added: uniqueEmails.length,
    duplicates: newEmails.length - uniqueEmails.length,
    total: updatedEmails.length
  };
}


export async function searchEmails(filters = {}) {
  const storage = await readEmails();
  let results = [...storage.emails];

  if (filters.keyword) {
    const keyword = filters.keyword.toLowerCase();
    results = results.filter(email => {
      return (
        email.subject?.toLowerCase().includes(keyword) ||
        email.body?.toLowerCase().includes(keyword) ||
        email.from?.toLowerCase().includes(keyword) ||
        email.to?.toLowerCase().includes(keyword) ||
        email.snippet?.toLowerCase().includes(keyword)
      );
    });
  }

  if (filters.from) {
    const from = filters.from.toLowerCase();
    results = results.filter(email => 
      email.from?.toLowerCase().includes(from)
    );
  }

  if (filters.to) {
    const to = filters.to.toLowerCase();
    results = results.filter(email => 
      email.to?.toLowerCase().includes(to)
    );
  }

  if (filters.subject) {
    const subject = filters.subject.toLowerCase();
    results = results.filter(email => 
      email.subject?.toLowerCase().includes(subject)
    );
  }

  if (filters.dateFrom) {
    const dateFrom = new Date(filters.dateFrom).getTime();
    results = results.filter(email => {
      const emailDate = email.internalDate ? parseInt(email.internalDate) : 0;
      return emailDate >= dateFrom;
    });
  }

  if (filters.dateTo) {
    const dateTo = new Date(filters.dateTo).getTime();
    results = results.filter(email => {
      const emailDate = email.internalDate ? parseInt(email.internalDate) : 0;
      return emailDate <= dateTo;
    });
  }

  if (filters.label) {
    results = results.filter(email => 
      email.labelIds?.includes(filters.label)
    );
  }

  if (filters.hasAttachment !== undefined) {
    results = results.filter(email => {
      const hasAttachment = email.raw?.payload?.parts?.some(part => 
        part.filename && part.body?.attachmentId
      );
      return filters.hasAttachment ? hasAttachment : !hasAttachment;
    });
  }

  const sortOrder = filters.sortOrder || 'desc';
  results.sort((a, b) => {
    const dateA = a.internalDate ? parseInt(a.internalDate) : 0;
    const dateB = b.internalDate ? parseInt(b.internalDate) : 0;
    return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
  });

  const page = parseInt(filters.page) || 1;
  const limit = parseInt(filters.limit) || 20;
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;

  const paginatedResults = results.slice(startIndex, endIndex);

  return {
    emails: paginatedResults,
    pagination: {
      total: results.length,
      page,
      limit,
      totalPages: Math.ceil(results.length / limit),
      hasMore: endIndex < results.length
    },
    filters: filters,
    timestamp: new Date().toISOString()
  };
}


export async function getEmailById(id) {
  const storage = await readEmails();
  return storage.emails.find(email => email.id === id);
}


export async function getStats() {
  const storage = await readEmails();
  const emails = storage.emails;

  const senderCounts = {};
  emails.forEach(email => {
    const sender = email.from || 'Unknown';
    senderCounts[sender] = (senderCounts[sender] || 0) + 1;
  });

  const topSenders = Object.entries(senderCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([sender, count]) => ({ sender, count }));

  const dates = emails
    .map(e => e.internalDate ? parseInt(e.internalDate) : 0)
    .filter(d => d > 0);
  
  const oldestEmail = dates.length > 0 ? new Date(Math.min(...dates)) : null;
  const newestEmail = dates.length > 0 ? new Date(Math.max(...dates)) : null;

  return {
    totalEmails: emails.length,
    lastSync: storage.lastSync,
    oldestEmail: oldestEmail?.toISOString(),
    newestEmail: newestEmail?.toISOString(),
    topSenders,
    averageBodyLength: emails.reduce((sum, e) => sum + (e.body?.length || 0), 0) / emails.length || 0
  };
}


export async function clearEmails() {
  await writeEmails([]);
  console.log('🗑️ Cleared all emails from storage');
}


export async function createBackup() {
  const storage = await readEmails();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = `emails-backup-${timestamp}.json`;
  
  await fs.writeFile(backupFile, JSON.stringify(storage, null, 2));
  console.log(`💾 Created backup: ${backupFile}`);
  
  return backupFile;
}

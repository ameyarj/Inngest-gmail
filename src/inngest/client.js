import { Inngest } from 'inngest';
import dotenv from 'dotenv';
dotenv.config();

export const inngest = new Inngest({ 
  id: 'gmail-ingest-app',
  name: 'Gmail Email Sync App',
  eventKey: process.env.INNGEST_EVENT_KEY
});

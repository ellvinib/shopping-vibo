import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { ScraperManager } from '../scrapers/scraperManager';

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

const scraperManager = new ScraperManager();

const worker = new Worker(
  'scraping',
  async (job: Job) => {
    console.log(`Processing scrape job: ${job.name}`);
    await scraperManager.runAll();
    console.log('Scrape complete');
  },
  { connection: connection as any, concurrency: 1 }
);

worker.on('completed', (job) => console.log(`Job ${job.id} completed`));
worker.on('failed', (job, err) => console.error(`Job ${job?.id} failed:`, err));

export default worker;

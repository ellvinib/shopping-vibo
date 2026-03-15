import { scrapeQueue } from './scrapeQueue';

export async function scheduleJobs() {
  await scrapeQueue.add('daily-scrape', {}, {
    repeat: { pattern: '0 2 * * *' },
    removeOnComplete: 10,
    removeOnFail: 50,
  });
  console.log('Scheduled daily scrape job at 02:00');
}

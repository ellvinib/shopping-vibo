import { Page } from 'playwright';
import { BaseScraper, ScrapedProduct, ScrapedStore } from '../../src/scrapers/baseScraper';

// Concrete subclass for testing the abstract base class
class TestScraper extends BaseScraper {
  readonly chain = 'test';
  readonly baseUrl = 'https://test.be';
  readonly rateLimit = 100;

  async scrapeCategories(_page: Page): Promise<string[]> {
    return ['https://test.be/cat1'];
  }

  async scrapeProducts(_page: Page, _categoryUrl: string): Promise<ScrapedProduct[]> {
    return [];
  }

  async scrapeStores(_page: Page): Promise<ScrapedStore[]> {
    return [];
  }

  // Expose protected methods for testing
  public testDelay(ms: number) {
    return this.delay(ms);
  }

  public testNavigateWithRetry(page: Page, url: string, retries?: number) {
    return this.navigateWithRetry(page, url, retries);
  }
}

describe('BaseScraper', () => {
  let scraper: TestScraper;

  beforeEach(() => {
    scraper = new TestScraper();
  });

  describe('delay', () => {
    it('should resolve after the specified time', async () => {
      const start = Date.now();
      await scraper.testDelay(50);
      const elapsed = Date.now() - start;
      expect(elapsed).toBeGreaterThanOrEqual(40); // allow small timing variance
    });

    it('should resolve with void', async () => {
      const result = await scraper.testDelay(10);
      expect(result).toBeUndefined();
    });
  });

  describe('navigateWithRetry', () => {
    it('should call page.goto with correct parameters', async () => {
      const mockPage = {
        goto: jest.fn().mockResolvedValue(undefined),
      } as unknown as Page;

      await scraper.testNavigateWithRetry(mockPage, 'https://test.be/page');

      expect(mockPage.goto).toHaveBeenCalledWith('https://test.be/page', {
        waitUntil: 'networkidle',
        timeout: 30000,
      });
      expect(mockPage.goto).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure', async () => {
      const mockPage = {
        goto: jest
          .fn()
          .mockRejectedValueOnce(new Error('timeout'))
          .mockResolvedValueOnce(undefined),
      } as unknown as Page;

      await scraper.testNavigateWithRetry(mockPage, 'https://test.be/page', 3);

      expect(mockPage.goto).toHaveBeenCalledTimes(2);
    });

    it('should throw after all retries exhausted', async () => {
      const mockPage = {
        goto: jest.fn().mockRejectedValue(new Error('timeout')),
      } as unknown as Page;

      await expect(
        scraper.testNavigateWithRetry(mockPage, 'https://test.be/page', 2)
      ).rejects.toThrow('timeout');

      expect(mockPage.goto).toHaveBeenCalledTimes(2);
    });

    it('should succeed on first try when no error', async () => {
      const mockPage = {
        goto: jest.fn().mockResolvedValue(undefined),
      } as unknown as Page;

      await scraper.testNavigateWithRetry(mockPage, 'https://test.be/page', 3);

      expect(mockPage.goto).toHaveBeenCalledTimes(1);
    });
  });

  describe('properties', () => {
    it('should have correct chain name', () => {
      expect(scraper.chain).toBe('test');
    });

    it('should have correct baseUrl', () => {
      expect(scraper.baseUrl).toBe('https://test.be');
    });

    it('should have correct rateLimit', () => {
      expect(scraper.rateLimit).toBe(100);
    });
  });
});

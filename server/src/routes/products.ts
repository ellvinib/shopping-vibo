import { Router } from 'express';
import { ProductService } from '../services/productService';
import db from '../db/connection';

const router = Router();
const productService = new ProductService(db);

router.get('/search', async (req, res) => {
  try {
    const query = req.query.q as string;
    if (!query || query.length < 2) {
      return res.json([]);
    }
    const results = await productService.search(query);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const product = await productService.getById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    const prices = await productService.getPricesForProduct(req.params.id);
    res.json({ ...product, prices });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/price-history', async (req, res) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const history = await productService.getPriceHistory(req.params.id, days);
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

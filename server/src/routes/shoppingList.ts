import { Router } from 'express';
import { ShoppingListService } from '../services/shoppingListService';
import db from '../db/connection';

const router = Router();
const listService = new ShoppingListService(db);

router.post('/', async (req, res) => {
  try {
    const list = await listService.create(req.body);
    res.status(201).json(list);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const list = await listService.getById(req.params.id);
    if (!list) return res.status(404).json({ error: 'List not found' });
    const items = await listService.getItems(req.params.id);
    res.json({ ...list, items });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id/items', async (req, res) => {
  try {
    const item = await listService.addItem(req.params.id, req.body);
    res.status(201).json(item);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id/items/:itemId', async (req, res) => {
  try {
    await listService.removeItem(req.params.id, req.params.itemId);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

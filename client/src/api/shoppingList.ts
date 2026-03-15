import axios from 'axios';

const API = axios.create({ baseURL: '/api' });

export const createList = (data: Record<string, unknown>) =>
  API.post('/shopping-list', data).then(r => r.data);

export const getList = (id: string) =>
  API.get(`/shopping-list/${id}`).then(r => r.data);

export const addItem = (listId: string, data: Record<string, unknown>) =>
  API.put(`/shopping-list/${listId}/items`, data).then(r => r.data);

export const removeItem = (listId: string, itemId: string) =>
  API.delete(`/shopping-list/${listId}/items/${itemId}`);

export const optimizeList = (listId: string, params: Record<string, unknown>) =>
  API.get(`/shopping-list/${listId}/optimize`, { params }).then(r => r.data);

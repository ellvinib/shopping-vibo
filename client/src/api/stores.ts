import axios from 'axios';

const API = axios.create({ baseURL: '/api' });

export const getNearbyStores = (lat: number, lng: number, radius?: number) =>
  API.get('/stores/nearby', { params: { lat, lng, radius } }).then(r => r.data);

export const getStore = (id: string) =>
  API.get(`/stores/${id}`).then(r => r.data);

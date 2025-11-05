import axios from 'axios';

// Membuat instance axios
const api = axios.create({

  baseURL: 'http://localhost:5000/api',
});

export default api;
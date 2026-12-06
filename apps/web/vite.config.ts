import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Same-origin development/preview only. Never expose the API on a LAN listener.
const proxy={'/api/v1':{target:'http://127.0.0.1:3001',changeOrigin:false}};
export default defineConfig({plugins:[react()],server:{host:'127.0.0.1',proxy},preview:{host:'127.0.0.1',proxy}});

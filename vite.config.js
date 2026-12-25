import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/TemuTutor/' : '/',

  server: {
    host: 'localhost',
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true
      }
    }
  },

  build: {
    rollupOptions: {
      input: {
        index: resolve(process.cwd(), 'index.html'),
        home: resolve(process.cwd(), 'home.html'),
        login: resolve(process.cwd(), 'login.html'),
        register: resolve(process.cwd(), 'register.html'),
        verification: resolve(process.cwd(), 'verification.html'),
        profile: resolve(process.cwd(), 'profile.html'),
        findTutor: resolve(process.cwd(), 'find-tutor.html'),
        findMentee: resolve(process.cwd(), 'find-mentee.html'),
        createTutorPost: resolve(process.cwd(), 'create-tutor-post.html'),
        createMenteePost: resolve(process.cwd(), 'create-mentee-post.html'),
        tutorDetail: resolve(process.cwd(), 'tutor-detail.html'),
        menteeDetail: resolve(process.cwd(), 'mentee-detail.html')
      }
    }
  }
});


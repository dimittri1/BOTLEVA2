import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from '@/components/ThemeProvider'
import { Toaster } from '@/components/ui/toaster'
import App from './App.tsx'
import './index.css'

const queryClient = new QueryClient()

async function bootstrap() {
  try {
    const response = await fetch('/api/runtime', { cache: 'no-store' });
    if (response.ok) {
      const payload = await response.json();
      window.__BOTLEVA_RUNTIME__ = payload?.data || {};
    }
  } catch {
    window.__BOTLEVA_RUNTIME__ = window.__BOTLEVA_RUNTIME__ || {};
  }

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <ThemeProvider defaultTheme="dark" storageKey="ui-theme">
        <QueryClientProvider client={queryClient}>
          <App />
          <Toaster />
        </QueryClientProvider>
      </ThemeProvider>
    </StrictMode>
  );
}

bootstrap();

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigate, RouterProvider, createBrowserRouter, useLocation } from 'react-router-dom';
import './styles.css';
import { Shell } from './components/Shell';
import { Spinner } from './components/ui';
import { ApiError } from './lib/api';
import { useMe } from './lib/queries';

const lz = <T extends React.ComponentType>(f: () => Promise<{ default: T }>) => lazy(f);
const Login = lz(() => import('./pages/Login')); const Dashboard = lz(() => import('./pages/Dashboard')); const Editor = lz(() => import('./pages/Editor'));
const Products = lz(() => import('./pages/Products')); const Media = lz(() => import('./pages/Media')); const Enquiries = lz(() => import('./pages/Enquiries'));
const Content = lz(() => import('./pages/Content')); const History = lz(() => import('./pages/History')); const Settings = lz(() => import('./pages/Settings'));

function Guard() {
  const me = useMe(); const loc = useLocation();
  if (me.isPending) return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
  if (!me.data) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <Shell me={me.data} />;
}
const wrap = (C: React.ComponentType) => <Suspense fallback={<Spinner />}><C /></Suspense>;
const router = createBrowserRouter([
  { path: '/login', element: wrap(Login) },
  { element: <Guard />, children: [
    { path: '/', element: wrap(Dashboard) }, { path: '/editor', element: wrap(Editor) }, { path: '/products', element: wrap(Products) }, { path: '/media', element: wrap(Media) },
    { path: '/enquiries', element: wrap(Enquiries) }, { path: '/content', element: wrap(Content) }, { path: '/history', element: wrap(History) }, { path: '/settings', element: wrap(Settings) },
  ] },
  { path: '*', element: <Navigate to="/" replace /> },
], { basename: '/admin' });

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2, refetchOnWindowFocus: false } } });

if (import.meta.env.VITE_SENTRY_DSN) void import('@sentry/react').then((S) => S.init({ dsn: import.meta.env.VITE_SENTRY_DSN as string, environment: import.meta.env.MODE, release: import.meta.env.VITE_RELEASE as string | undefined, tracesSampleRate: 0.05, sendDefaultPii: false, beforeSend: (e) => { delete e.request?.cookies; delete e.user; return e; } }));

createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={qc}><RouterProvider router={router} /></QueryClientProvider></StrictMode>);

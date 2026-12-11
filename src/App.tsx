import { useState } from 'react';
import { createHashRouter, RouterProvider } from 'react-router';
import { routes } from './routes';

export default function App() {
  // Hash routing: GitHub Pages has no server-side rewrites.
  const [router] = useState(() => createHashRouter(routes));
  return <RouterProvider router={router} />;
}

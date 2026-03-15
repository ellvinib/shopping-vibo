import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ShoppingListProvider } from './context/ShoppingListContext';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import ListPage from './pages/ListPage';
import OptimizePage from './pages/OptimizePage';
import StoresPage from './pages/StoresPage';
import LoginPage from './pages/LoginPage';
import PricingPage from './pages/PricingPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ShoppingListProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/list" element={<ListPage />} />
              <Route path="/list/optimize" element={<OptimizePage />} />
              <Route path="/stores" element={<StoresPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/pricing" element={<PricingPage />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </ShoppingListProvider>
    </QueryClientProvider>
  );
}

export default App;

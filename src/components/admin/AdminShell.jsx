'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Boxes,
  ExternalLink,
  FolderTree,
  LogOut,
  Users,
} from 'lucide-react';
import VedhaLogo from '@/components/shared/VedhaLogo';
import AdminStockUpdateView from '@/components/admin/AdminStockUpdateView';
import AdminClientsView from '@/components/admin/AdminClientsView';
import AdminCategoriesView from '@/components/admin/AdminCategoriesView';
import ProductFormModal from '@/components/admin/ProductFormModal';
import { useSelection } from '@/components/selection/SelectionContext';
import { AVAILABILITY_STATUS, isProductAvailable } from '@/types/inventory';
import {
  fetchAdminInventoryData,
  fetchClientsAndOrders,
  isLocalDevAdminActive,
  setLocalDevAdminActive,
} from '@/lib/inventory/service';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';

const NAV_TABS = [
  { id: 'stock', label: 'Update Stock', icon: Boxes },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'categories', label: 'Categories', icon: FolderTree },
];

export default function AdminShell() {
  const router = useRouter();
  const { clearSelection } = useSelection();
  const [activeTab, setActiveTab] = useState('stock');
  const [stockSubMode] = useState('current');

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [clients, setClients] = useState([]);
  const [orders, setOrders] = useState([]);

  const [dataSource, setDataSource] = useState('loading');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [adminEmail, setAdminEmail] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const [invRes, clientRes] = await Promise.all([
        fetchAdminInventoryData(),
        fetchClientsAndOrders(),
      ]);
      setCategories(invRes.categories);
      setProducts(invRes.products);
      setDataSource(invRes.source);
      setClients(clientRes.clients);
      setOrders(clientRes.orders);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load admin workspace.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function verifyAccessAndLoad() {
      try {
        if (!isSupabaseConfigured()) {
          if (!isLocalDevAdminActive()) {
            router.replace('/admin/login');
            return;
          }
          if (active) {
            setAdminEmail('Local Development Sandbox');
            loadData();
          }
          return;
        }

        const supabase = getSupabaseBrowserClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.replace('/admin/login');
          return;
        }

        const { data: adminRecord } = await supabase
          .from('admin_users')
          .select('email')
          .eq('user_id', user.id)
          .maybeSingle();

        if (!adminRecord) {
          await supabase.auth.signOut();
          router.replace('/admin/login?error=unauthorized');
          return;
        }

        if (active) {
          setAdminEmail(adminRecord.email || user.email || 'Administrator');
          loadData();
        }
      } catch (err) {
        if (active) {
          setLoadError(err?.message || 'Unable to verify admin session.');
          setIsLoading(false);
        }
      }
    }

    verifyAccessAndLoad();
    return () => {
      active = false;
    };
  }, [router, loadData]);

  const handleLogout = async () => {
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseBrowserClient();
      await supabase?.auth.signOut();
    } else {
      setLocalDevAdminActive(false);
    }
    router.replace('/admin/login');
    router.refresh();
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setFormModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setFormModalOpen(true);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#12050D] text-[#F5EFE6]">
      <header className="sticky top-0 z-30 bg-[#210817] border-b border-[#C9A227]/40">
        <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <VedhaLogo size="sm" />
            <div>
              <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#C9A227]">
                VEDHA ADMIN
              </p>
              <p className="text-xs text-[#F5EFE6]/75 truncate max-w-[220px]">{adminEmail}</p>
            </div>
          </div>

          <nav aria-label="Admin Navigation" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[42px] px-3.5 py-2 text-xs font-semibold tracking-[0.14em] uppercase border inline-flex items-center gap-2 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#C9A227] text-[#12050D] border-[#C9A227]'
                      : 'bg-[#12050D] text-[#F5EFE6]/85 border-[#C9A227]/30 hover:border-[#C9A227]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}

            <Link
              href="/"
              onClick={() => clearSelection()}
              className="min-h-[42px] px-3.5 py-2 text-xs font-semibold tracking-[0.14em] uppercase border border-[#F5EFE6]/25 text-[#F5EFE6]/80 hover:border-[#C9A227] hover:text-[#C9A227] inline-flex items-center gap-1.5"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Catalogue
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[42px] px-3.5 py-2 text-xs font-semibold tracking-[0.14em] uppercase border border-[#F5EFE6]/25 text-[#F5EFE6]/80 hover:border-[#C9A227] hover:text-[#C9A227] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Logout
            </button>
          </nav>
        </div>

        {dataSource === 'local-dev' && (
          <div className="bg-[#12050D] border-t border-[#C9A227]/30 px-4 py-1.5 text-center text-xs text-[#F5EFE6]/80">
            <span className="font-semibold text-[#C9A227] uppercase tracking-[0.12em]">
              Temporary Local Development Mode:
            </span>{' '}
            Changes are saved to this browser only until Supabase credentials are configured in{' '}
            <code>.env.local</code>.
          </div>
        )}
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
        {isLoading ? (
          <div className="py-20 text-center text-sm text-[#F5EFE6]/75">
            Loading Workspace...
          </div>
        ) : loadError ? (
          <div className="bg-[#210817] border border-[#C9A227] p-6 text-sm">
            <p className="font-semibold text-[#C9A227]">Error loading workspace</p>
            <p className="mt-1">{loadError}</p>
            <button
              type="button"
              onClick={loadData}
              className="mt-4 min-h-[44px] px-5 bg-[#C9A227] text-[#12050D] text-xs font-bold uppercase tracking-[0.15em] cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Compact Live Summary Strip */}
            <div className="mb-6 flex flex-wrap items-center gap-3 text-xs text-[#F5EFE6]/80">
              <span className="px-3 py-1.5 bg-[#210817] border border-[#C9A227]/35">
                Available:{' '}
                <strong className="text-[#C9A227]">
                  {products.filter((p) => isProductAvailable(p)).length}
                </strong>
              </span>
              <span className="px-3 py-1.5 bg-[#210817] border border-[#C9A227]/35">
                Out of Stock:{' '}
                <strong>
                  {
                    products.filter(
                      (p) => p.availabilityStatus === AVAILABILITY_STATUS.OUT_OF_STOCK
                    ).length
                  }
                </strong>
              </span>
              <span className="px-3 py-1.5 bg-[#210817] border border-[#C9A227]/35">
                Clients: <strong>{clients.length}</strong>
              </span>
              <span className="px-3 py-1.5 bg-[#210817] border border-[#C9A227]/35">
                Orders: <strong>{orders.length}</strong>
              </span>
            </div>

            {activeTab === 'stock' && (
              <AdminStockUpdateView
                key={stockSubMode}
                categories={categories}
                products={products}
                initialMode={stockSubMode}
                onAddProduct={openCreateModal}
                onEditProduct={openEditModal}
                onRefresh={loadData}
              />
            )}

            {activeTab === 'clients' && (
              <AdminClientsView
                clients={clients}
                orders={orders}
                onRefresh={loadData}
              />
            )}

            {activeTab === 'categories' && (
              <AdminCategoriesView
                categories={categories}
                products={products}
                onRefresh={loadData}
              />
            )}
          </>
        )}
      </main>

      <ProductFormModal
        open={formModalOpen}
        product={editingProduct}
        categories={categories}
        onClose={() => setFormModalOpen(false)}
        onSaved={() => {
          loadData();
        }}
      />
    </div>
  );
}

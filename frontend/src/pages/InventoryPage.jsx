import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import DeliveriesTab from '../components/inventory/DeliveriesTab.jsx';
import DeliveryPanel from '../components/inventory/DeliveryPanel.jsx';
import HistoryTab from '../components/inventory/HistoryTab.jsx';
import StockTab from '../components/inventory/StockTab.jsx';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { TruckIcon } from '../components/ui/icons.jsx';
import * as inventoryService from '../services/inventoryService.js';
import * as productService from '../services/productService.js';
import { formatCents } from '../utils/money.js';

const TABS = [
  { id: 'stock', label: 'Stock' },
  { id: 'deliveries', label: 'Deliveries' },
  { id: 'history', label: 'History' },
];

export default function InventoryPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((entry) => entry.id === params.get('tab')) ? params.get('tab') : 'stock';
  const historyItem = params.get('item') ?? '';
  const historyType = params.get('type') ?? '';

  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [items, setItems] = useState([]); // for the History item filter
  const [version, setVersion] = useState(0); // bumps after a delivery is saved
  const [panelOpen, setPanelOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  // Lookup lists for the filters; a failure only leaves a filter empty.
  useEffect(() => {
    let cancelled = false;
    productService
      .listCategories()
      .then((list) => !cancelled && setCategories(list))
      .catch(() => {});
    inventoryService
      .listSuppliers()
      .then((list) => !cancelled && setSuppliers(list))
      .catch(() => {});
    inventoryService
      .getInventory()
      .then((result) => !cancelled && setItems(result.items))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [version]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const selectTab = (id) => setParams(id === 'stock' ? {} : { tab: id });

  const showHistory = useCallback(
    (item) => setParams({ tab: 'history', item: item.variantId }),
    [setParams],
  );

  const changeHistoryFilter = useCallback(
    ({ item, type }) =>
      setParams(
        Object.fromEntries(
          Object.entries({ tab: 'history', item, type }).filter(([, value]) => value),
        ),
      ),
    [setParams],
  );

  const closePanel = useCallback(() => setPanelOpen(false), []);

  const handleSaved = useCallback((delivery) => {
    setPanelOpen(false);
    setNotice(
      `Delivery from ${delivery.supplier?.name} saved: ${delivery.itemCount} ${
        delivery.itemCount === 1 ? 'item' : 'items'
      }, ${formatCents(delivery.totalCents)}.`,
    );
    setVersion((value) => value + 1);
  }, []);

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-ruby-800">Inventory</h1>
        <Button onClick={() => setPanelOpen(true)} fullWidth={false}>
          <TruckIcon className="size-5" />
          Record delivery
        </Button>
      </div>

      <div
        role="tablist"
        aria-label="Inventory sections"
        className="mb-5 flex gap-1 border-b border-sand"
      >
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            id={`tab-${entry.id}`}
            aria-selected={tab === entry.id}
            aria-controls={`panel-${entry.id}`}
            onClick={() => selectTab(entry.id)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === entry.id
                ? 'border-ruby-700 text-ruby-700'
                : 'border-transparent text-cocoa hover:text-ruby-700'
            }`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mb-4 empty:hidden">
        {notice && <Alert type="success">{notice}</Alert>}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'stock' && (
          <StockTab categories={categories} version={version} onShowHistory={showHistory} />
        )}
        {tab === 'deliveries' && <DeliveriesTab suppliers={suppliers} version={version} />}
        {tab === 'history' && (
          <HistoryTab
            items={items}
            variantId={historyItem}
            type={historyType}
            onFilterChange={changeHistoryFilter}
            version={version}
          />
        )}
      </div>

      {panelOpen && <DeliveryPanel onClose={closePanel} onSaved={handleSaved} />}
    </section>
  );
}

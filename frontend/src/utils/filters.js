// Search and filters applied on screen to lists that are already loaded, so
// typing in a search box never waits for the server.

function nameMatches(name, search) {
  const needle = search.trim().toLowerCase();
  return !needle || name.toLowerCase().includes(needle);
}

export function filterProducts(products, { search = '', categoryId = '', showArchived = false }) {
  return products.filter(
    (product) =>
      (showArchived || !product.archived) &&
      (!categoryId || product.category?.id === categoryId) &&
      nameMatches(product.name, search),
  );
}

export function filterStockItems(items, { search = '', categoryId = '', status = '' }) {
  return items.filter(
    (item) =>
      (!categoryId || item.category?.id === categoryId) &&
      (!status || item.stockStatus === status) &&
      nameMatches(item.name, search),
  );
}

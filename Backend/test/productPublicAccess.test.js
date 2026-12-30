const assert = require('node:assert/strict');
const test = require('node:test');
const { pool } = require('../src/config/db');
const { getPublicProductById, listProducts } = require('../src/modules/productModule');

test('public product listing is active-only and omits inventory-only fields', async () => {
  const originalExecute = pool.execute;
  const queries = [];
  pool.execute = async (query) => {
    queries.push(query);
    if (query.startsWith('SELECT COUNT(*)')) return [[{ total: 1 }], []];
    return [[{
      id: 8,
      name: 'Gold Ring',
      images: '[]',
      is_available: 1,
      variants: JSON.stringify([{
        total_stock: 3,
        sizesStock: { '18': 2 },
        huid: 'internal-hallmark',
        warehouse: 'back-room',
        images: []
      }]),
      price_includes_gst: 0,
      show_making_charge_note: 0,
      featured: 0,
      new_arrival: 0,
      best_seller: 0
    }], []];
  };

  try {
    const result = await listProducts({
      page: 1,
      limit: 10,
      status: 'Draft',
      sortBy: 'total_stock',
      publicView: true
    });

    assert.match(queries[0], /status = 'Active'/);
    assert.match(queries[1], /status = 'Active'/);
    assert.doesNotMatch(
      queries[1],
      /\bhuid\b|\btotal_stock\s*,|\bsku_barcode\b|\bwarehouse\b|full_description|specifications/i
    );
    assert.match(queries[1], /ORDER BY `created_at`/);
    assert.equal(result.products[0].status, undefined);
    assert.equal(result.products[0].total_stock, undefined);
    assert.equal(result.products[0].is_available, true);
    assert.deepEqual(result.products[0].variants[0].sizes_available, { '18': true });
    assert.equal(result.products[0].variants[0].total_stock, undefined);
    assert.equal(result.products[0].variants[0].huid, undefined);
  } finally {
    pool.execute = originalExecute;
  }
});

test('public product detail retains variant presentation but strips inventory details', async () => {
  const originalExecute = pool.execute;
  pool.execute = async () => [[{
    id: 8,
    name: 'Gold Ring',
    is_available: 1,
    variants: JSON.stringify([{
      colorName: 'Rose Gold',
      images: [],
      total_stock: 3,
      sizesStock: { '18': 2 },
      huid: 'internal-hallmark',
      warehouse: 'back-room'
    }])
  }], []];

  try {
    const product = await getPublicProductById(8);

    assert.equal(product.variants[0].colorName, 'Rose Gold');
    assert.deepEqual(product.variants[0].sizes_available, { '18': true });
    assert.equal(product.variants[0].total_stock, undefined);
    assert.equal(product.variants[0].huid, undefined);
    assert.equal(product.variants[0].warehouse, undefined);
  } finally {
    pool.execute = originalExecute;
  }
});

test('public product detail filters out inactive products and excludes internal fields', async () => {
  const originalExecute = pool.execute;
  let executedQuery = '';
  pool.execute = async (query) => {
    executedQuery = query;
    return [[], []];
  };

  try {
    assert.equal(await getPublicProductById(8), null);
    assert.match(executedQuery, /id = \? AND status = 'Active'/);
    assert.doesNotMatch(executedQuery, /\bhuid\b|\btotal_stock\s*,|\bsku_barcode\b|\bwarehouse\b/i);
  } finally {
    pool.execute = originalExecute;
  }
});

test('admin summary loads list fields and inventory statistics without full product details', async () => {
  const originalExecute = pool.execute;
  const originalQuery = pool.query;
  const selectQueries = [];
  pool.execute = async (query) => {
    selectQueries.push(query);
    if (query.includes('AS allTotal')) {
      return [[{ allTotal: 12, active: 9, lowStock: 2, outOfStock: 1 }], []];
    }
    if (query.startsWith('SELECT COUNT(*)')) return [[{ total: 12 }], []];
    return [[{
      id: 8,
      name: 'Gold Ring',
      category: 'Rings',
      total_stock: 3,
      final_selling_price: 25000,
      images: '[]'
    }], []];
  };
  pool.query = async (query) => {
    if (query.includes('DISTINCT category')) return [[{ category: 'Rings' }], []];
    return [[{ purity: '22K' }], []];
  };

  try {
    const result = await listProducts({
      page: 1,
      limit: 10,
      status: 'All',
      adminSummary: true
    });

    assert.doesNotMatch(selectQueries[1], /description|specifications|huid|warehouse/i);
    assert.match(selectQueries[1], /net_gold_weight/);
    assert.equal(result.products[0].name, 'Gold Ring');
    assert.equal(result.stats.total, 12);
    assert.equal(result.stats.active, 9);
    assert.deepEqual(result.filters.categories, ['Rings']);
    assert.deepEqual(result.filters.purities, ['22K']);
  } finally {
    pool.execute = originalExecute;
    pool.query = originalQuery;
  }
});

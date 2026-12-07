const express = require('express');
const app = express();
const port = 3000;

app.use(express.json());

app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        console.log(
            `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ` +
            `| status: ${res.statusCode} | time: ${duration}ms | IP: ${req.ip}`
        );
    });
    next();
});

const brands = [
    { id: 1, name: 'Samsung', country: 'Южная Корея' },
    { id: 2, name: 'Apple', country: 'США' },
    { id: 3, name: 'Xiaomi', country: 'Китай' },
    { id: 4, name: 'LG', country: 'Южная Корея' }
];

const products = [
    { id: 1, name: 'Samsung Galaxy S23', price: 79990, category: 'Смартфоны', stock: 15, brandId: 1 },
    { id: 2, name: 'Samsung Galaxy A54', price: 29990, category: 'Смартфоны', stock: 40, brandId: 1 },
    { id: 3, name: 'iPhone 15 Pro', price: 129990, category: 'Смартфоны', stock: 10, brandId: 2 },
    { id: 4, name: 'iPhone 15', price: 89990, category: 'Смартфоны', stock: 25, brandId: 2 },
    { id: 5, name: 'MacBook Air M2', price: 119990, category: 'Ноутбуки', stock: 8, brandId: 2 },
    { id: 6, name: 'Xiaomi Redmi Note 12', price: 19990, category: 'Смартфоны', stock: 60, brandId: 3 },
    { id: 7, name: 'Xiaomi Pad 6', price: 34990, category: 'Планшеты', stock: 20, brandId: 3 },
    { id: 8, name: 'LG UltraGear Monitor', price: 45990, category: 'Мониторы', stock: 12, brandId: 4 },
    { id: 9, name: 'LG OLED TV', price: 159990, category: 'Телевизоры', stock: 5, brandId: 4 },
    { id: 10, name: 'Apple Watch Series 9', price: 44990, category: 'Часы', stock: 30, brandId: 2 }
];

app.get('/items/stats', (req, res) => {
    if (products.length === 0) {
        return res.json({ count: 0, avgPrice: 0, minPrice: 0, maxPrice: 0 });
    }
    const prices = products.map(p => p.price);
    const sum = prices.reduce((acc, p) => acc + p, 0);
    res.json({
        count: products.length,
        avgPrice: Math.round(sum / products.length),
        minPrice: Math.min(...prices),
        maxPrice: Math.max(...prices),
        totalStock: products.reduce((acc, p) => acc + p.stock, 0)
    });
});

app.get('/items/:id', (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) {
        return res.status(400).json({ error: 'ID должен быть положительным числом' });
    }
    const item = products.find(p => p.id === id);
    if (!item) {
        return res.status(404).json({ error: 'Товар не найден' });
    }
    const brand = brands.find(b => b.id === item.brandId);
    res.json({ ...item, brand });
});

app.get('/items', (req, res) => {
    let result = [...products];

    const search = req.query.search;
    if (search) {
        result = result.filter(p =>
            p.name.toLowerCase().includes(search.toLowerCase())
        );
    }

    const filter = req.query.filter;
    if (filter) {
        const [field, value] = filter.split(':');
        if (!field || value === undefined) {
            return res.status(400).json({ error: 'Формат filter: field:value' });
        }
        const allowedFilterFields = ['category', 'price', 'stock', 'brandId'];
        if (!allowedFilterFields.includes(field)) {
            return res.status(400).json({
                error: `Фильтрация возможна по полям: ${allowedFilterFields.join(', ')}`
            });
        }
        result = result.filter(p => String(p[field]).toLowerCase() === value.toLowerCase());
    }

    const sort = req.query.sort;
    const order = req.query.order || 'asc';
    const allowedSortFields = ['id', 'name', 'price', 'stock'];

    if (sort) {
        if (!allowedSortFields.includes(sort)) {
            return res.status(400).json({
                error: `Поле сортировки должно быть одним из: ${allowedSortFields.join(', ')}`
            });
        }
        if (!['asc', 'desc'].includes(order)) {
            return res.status(400).json({ error: 'Параметр order должен быть asc или desc' });
        }
        result.sort((a, b) => {
            const av = a[sort];
            const bv = b[sort];
            if (order === 'desc') return av < bv ? 1 : -1;
            return av > bv ? 1 : -1;
        });
    }

    const pageRaw = req.query.page;
    const page = pageRaw !== undefined ? parseInt(pageRaw) : 1;

    const limitRaw = req.query.limit;
    const limit = limitRaw !== undefined ? parseInt(limitRaw) : 10;

    if (isNaN(page) || page < 1) {
        return res.status(400).json({ error: 'page должен быть >= 1' });
    }
    if (isNaN(limit) || limit < 1 || limit > 100) {
        return res.status(400).json({ error: 'limit должен быть от 1 до 100' });
    }

    const start = (page - 1) * limit;
    const paginated = result.slice(start, start + limit);

    res.json({
        count: result.length,
        page,
        limit,
        totalPages: Math.ceil(result.length / limit),
        items: paginated
    });
});

app.get('/categories/:catId/items', (req, res) => {
    const catId = decodeURIComponent(req.params.catId);
    const filtered = products.filter(
        p => p.category.toLowerCase() === catId.toLowerCase()
    );
    if (filtered.length === 0) {
        return res.status(404).json({ error: `Товары в категории "${catId}" не найдены` });
    }
    res.json({ category: catId, count: filtered.length, items: filtered });
});

app.get('/categories/:catId/items/:itemId', (req, res) => {
    const { catId, itemId } = req.params;
    const id = parseInt(itemId);
    if (isNaN(id)) {
        return res.status(400).json({ error: 'itemId должен быть числом' });
    }
    const item = products.find(
        p => p.id === id && p.category.toLowerCase() === catId.toLowerCase()
    );
    if (!item) {
        return res.status(404).json({
            error: `Товар с ID=${itemId} не найден в категории "${catId}"`
        });
    }
    res.json({ category: catId, item });
});

app.get('/brands/:brandId/products', (req, res) => {
    const brandId = parseInt(req.params.brandId);
    if (isNaN(brandId)) {
        return res.status(400).json({ error: 'brandId должен быть числом' });
    }
    const brand = brands.find(b => b.id === brandId);
    if (!brand) {
        return res.status(404).json({ error: 'Бренд не найден' });
    }
    const items = products.filter(p => p.brandId === brandId);
    res.json({ brand, count: items.length, items });
});

app.get('/brands/:brandId/products/:productId/reviews/:reviewId', (req, res) => {
    const { brandId, productId, reviewId } = req.params;
    const bId = parseInt(brandId);
    const pId = parseInt(productId);
    const rId = parseInt(reviewId);

    if ([bId, pId, rId].some(isNaN)) {
        return res.status(400).json({ error: 'Все параметры должны быть числами' });
    }
    const brand = brands.find(b => b.id === bId);
    if (!brand) return res.status(404).json({ error: 'Бренд не найден' });
    const product = products.find(p => p.id === pId && p.brandId === bId);
    if (!product) return res.status(404).json({ error: 'Товар не найден у этого бренда' });

    const reviews = [
        { id: 1, productId: pId, rating: 5, text: 'Отличный товар!' },
        { id: 2, productId: pId, rating: 4, text: 'Хорошо, но дорого' }
    ];
    const review = reviews.find(r => r.id === rId);
    if (!review) return res.status(404).json({ error: 'Отзыв не найден' });

    res.json({ brand: brand.name, product: product.name, review });
});

app.use((req, res) => {
    res.status(404).json({ error: 'Маршрут не найден' });
});

app.use((err, req, res, next) => {
    console.error('Ошибка:', err.message);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

app.listen(port, () => {
    console.log(`Сервер запущен на http://localhost:${port}`);
});
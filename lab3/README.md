
# Лабораторная работа № 3
## Маршрутизация, параметры пути и query-параметры

**Выполнил:** Рудик Аджамян  
**Группа:** ПИЖ-б-о-25-2(1)  
**Уровень:** продвинутый  
**Вариант:** 3  
**Сущность 1:** товары (`products`)  
**Сущность 2:** бренды (`brands`)

---

## 1. Цель работы

Освоить различные способы передачи данных через URL. Научиться строить гибкие маршруты с параметрами пути и query-параметрами, комбинировать их, обрабатывать вложенные ресурсы и валидировать входные данные. Понять разницу между `req.params`, `req.query` и `req.body`.

## 2. Теоретическое обоснование

### 2.1. Сравнение: params vs query vs body

| Критерий | `req.params` | `req.query` | `req.body` |
|---|---|---|---|
| **Где в запросе** | В пути URL | После `?` | В теле запроса |
| **Когда использовать** | Идентификация ресурса | Фильтрация, поиск, пагинация | Создание/обновление |
| **Методы** | GET, PUT, DELETE | GET | POST, PUT, PATCH |
| **Пример** | `/brands/2` | `/items?price=100` | `{"name": "iPhone"}` |
| **Тип** | Всегда строка | Всегда строка | Любой (JSON) |

### 2.2. Вложенные и wildcard-маршруты

Express обрабатывает маршруты сверху вниз. Более специфичные маршруты (например, `/items/stats`) должны быть объявлены раньше общих (например, `/items/:id`). Для обработки несуществующих путей используется wildcard-middleware `app.use((req, res) => ...)`, который объявляется строго после всех маршрутов.

## 3. Подготовка проекта

Проект создан на основе предыдущей лабораторной работы. Для запуска используется Express и Nodemon:

```bash
npm install express
npm install --save-dev nodemon
```

В `package.json` настроены скрипты:
```json
"scripts": {
  "start": "node app.js",
  "dev": "nodemon app.js"
}
```

## 4. Практическая часть: сервер Express

Создан файл `app.js`. В нём реализована маршрутизация для товаров и брендов, включая поиск, сортировку, пагинацию, вложенные маршруты, логирование запросов и обработку ошибок.

### 4.1. Полный код `app.js`

```javascript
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
```

## 5. Запуск сервера

Запуск выполняется командой `npm run dev`. При старте в терминале отображается сообщение, а также выводятся логи всех входящих запросов.

**Скриншот 1 — Успешный запуск сервера и логирование запросов**
![Успешный запуск сервера и логирование](screenshots/img-1.png)

## 6. Проверка эндпоинтов

### 6.1. Получение списка всех товаров
```http
GET http://localhost:3000/items
```
Ожидаемый результат: `200 OK`, список товаров с метаданными пагинации.

**Скриншот 2 — GET /items: получение списка товаров**
![GET /items](screenshots/img-2.png)

### 6.2. Получение одного товара
```http
GET http://localhost:3000/items/3
```
Ожидаемый результат: `200 OK`, данные товара с ID 3 и вложенная информация о бренде.

**Скриншот 3 — GET /items/3: получение одного товара**
![GET /items/3](screenshots/img-3.png)

### 6.3. Обработка отсутствующего товара — ошибка 404
```http
GET http://localhost:3000/items/999
```
Ожидаемый результат: `404 Not Found` и JSON с ошибкой.

**Скриншот 4 — Ошибка 404: товар не найден**
![Ошибка 404](screenshots/img-4.png)

### 6.4. Валидация параметров пути — ошибка 400
```http
GET http://localhost:3000/items/sss
```
Ожидаемый результат: `400 Bad Request`, так как ID должен быть числом.

**Скриншот 5 — Ошибка 400: неверный формат ID**
![Ошибка 400](screenshots/img-5.png)

### 6.5. Статистика товаров
```http
GET http://localhost:3000/items/stats
```
Ожидаемый результат: `200 OK`, количество товаров, средняя, минимальная и максимальная цена.

**Скриншот 6 — GET /items/stats: статистика**
![Статистика](screenshots/img-6.png)

### 6.6. Поиск по названию (query-параметр)
```http
GET http://localhost:3000/items?search=iphone
```
Ожидаемый результат: `200 OK`, отфильтрованный список товаров.

**Скриншот 7 — Поиск товаров по названию**
![Поиск](screenshots/img-7.png)

### 6.7. Сортировка (query-параметры)
```http
GET http://localhost:3000/items?sort=price&order=desc
```
Ожидаемый результат: товары отсортированы по цене по убыванию.

**Скриншот 8 — Сортировка товаров по цене**
![Сортировка](screenshots/img-8.png)

### 6.8. Пагинация (query-параметры)
```http
GET http://localhost:3000/items?page=1&limit=3
```
Ожидаемый результат: возвращаются первые 3 товара, `totalPages: 4`.

**Скриншот 9 — Пагинация списка товаров**
![Пагинация](screenshots/img-9.png)

### 6.9. Фильтрация по полю
```http
GET http://localhost:3000/items?filter=category:Смартфоны
```
Ожидаемый результат: только товары категории "Смартфоны".

**Скриншот 10 — Фильтрация товаров по категории**
![Фильтрация](screenshots/img-10.png)

### 6.10. Валидация параметра сортировки — ошибка 400
```http
GET http://localhost:3000/items?sort=wrongfield
```
Ожидаемый результат: `400 Bad Request`, поле сортировки не из белого списка.

**Скриншот 11 — Ошибка 400: неверное поле сортировки**
![Ошибка сортировки](screenshots/img-11.png)

### 6.11. Валидация пагинации — ошибка 400
```http
GET http://localhost:3000/items?page=0
```
Ожидаемый результат: `400 Bad Request`, `page` должен быть >= 1.

**Скриншот 12 — Ошибка 400: неверный параметр page**
![Ошибка пагинации](screenshots/img-12.png)

### 6.12. Вложенный маршрут категорий
```http
GET http://localhost:3000/categories/Смартфоны/items
```
Ожидаемый результат: `200 OK`, список товаров указанной категории.

**Скриншот 13 — Вложенный маршрут: товары категории**
![Вложенный маршрут 1](screenshots/img-13.png)

### 6.13. Вложенный маршрут категорий с ID товара
```http
GET http://localhost:3000/categories/Смартфоны/items/3
```
Ожидаемый результат: `200 OK`, конкретный товар в категории.

**Скриншот 14 — Вложенный маршрут: конкретный товар в категории**
![Вложенный маршрут 2](screenshots/img-14.png)

### 6.14. Товары бренда
```http
GET http://localhost:3000/brands/2/products
```
Ожидаемый результат: `200 OK`, все товары бренда Apple.

**Скриншот 15 — Товары конкретного бренда**
![Товары бренда](screenshots/img-15.png)

### 6.15. Множественные параметры пути (3 уровня)
```http
GET http://localhost:3000/brands/2/products/3/reviews/1
```
Ожидаемый результат: `200 OK`, информация о бренде, товаре и конкретном отзыве.

**Скриншот 16 — Множественные параметры пути**
![Множественные параметры](screenshots/img-16.png)

### 6.16. Обработка несуществующего маршрута (Wildcard 404)
```http
GET http://localhost:3000/anything-else
```
Ожидаемый результат: `404 Not Found` и сообщение `Маршрут не найден`.

**Скриншот 17 — Обработка несуществующего маршрута**
![Wildcard 404](screenshots/img-17.png)

### 6.17. Структура проекта в VS Code
Проверка корректного расположения файлов проекта, включая папку со скриншотами.

**Скриншот 18 — Структура проекта**
![Структура проекта](screenshots/img-18.png)

## 8. Вывод

В ходе лабораторной работы был создан REST-подобный API на Express.js с гибкой маршрутизацией. Реализованы параметры пути, query-параметры для поиска, сортировки, пагинации и фильтрации. Для продвинутого уровня реализованы вложенные маршруты, множественные параметры пути, консольное логирование запросов (метод, URL, время, IP), эндпоинт статистики, а также глобальные обработчики ошибок 404 и 500. В ходе работы изучены механизмы валидации входящих данных и порядок объявления маршрутов в Express.

## 7. Ответы на контрольные вопросы

### Базовый уровень

**1. Что такое маршрутизация? Как она работает в Express/Flask?**
Маршрутизация — это механизм сопоставления HTTP-запроса (метода и URL) с функцией-обработчиком на сервере. 
*   В **Express** маршрут объявляется как `app.METHOD(PATH, HANDLER)`, где `METHOD` — HTTP-метод (get, post и т.д.), `PATH` — путь URL, `HANDLER` — функция, принимающая `req` и `res`. Express проверяет маршруты сверху вниз, пока не найдёт совпадение.
*   В **Flask** маршрут задаётся декоратором `@app.route('/path', methods=['GET'])` над функцией-обработчиком.

**2. Чем отличаются req.params, req.query и req.body?**
*   **`req.params`** — параметры пути, которые являются частью URL (например, `/users/42`). Используются для идентификации конкретного ресурса. Всегда строки.
*   **`req.query`** — параметры строки запроса, которые идут после знака `?` (например, `/users?age=20`). Используются для фильтрации, поиска, сортировки и пагинации. Всегда строки.
*   **`req.body`** — данные, передаваемые в теле запроса (для методов POST, PUT, PATCH). Могут быть любого типа (обычно JSON) и используются для создания или обновления ресурса.

**3. Как получить параметр пути в Express? Во Flask?**
*   **Express:** параметр указывается в пути с двоеточием (`app.get('/users/:id', ...)`) и извлекается через `req.params.id`.
*   **Flask:** параметр указывается в угловых скобках с указанием типа (`@app.route('/users/<int:user_id>')`) и передаётся в функцию-обработчик как аргумент `user_id`.

**4. Что произойдёт, если не преобразовать параметр пути в число?**
Если параметр пути ожидает число, но приходит строкой, и его не преобразовать (например, через `parseInt`), это может привести к ошибкам в логике. Например, строка `'10'` может некорректно сравниваться с числами или вызывать неожиданное поведение при сортировке. Поэтому валидация типа обязательна.

**5. Как обработать ситуацию, когда параметр пути отсутствует?**
Если параметр пути обязателен, но отсутствует, Express обычно вернёт 404, так как маршрут не совпадёт с URL. Если нужно сделать параметр необязательным, в Express используется знак вопроса: `app.get('/users/:id?', ...)`.

**6. Что такое вложенные маршруты? Приведите пример.**
Вложенные маршруты — это маршруты, которые описывают иерархическую связь между ресурсами. Например, `/brands/:brandId/products` (товары конкретного бренда) или `/brands/:brandId/products/:productId/reviews/:reviewId` (отзыв конкретного товара конкретного бренда).

**7. Какой код ответа возвращается, если ресурс не найден?**
Возвращается код **404 Not Found**. В Express это обычно делается через `res.status(404).json({ error: 'Ресурс не найден' })`.

**8. Какой код ответа возвращается при невалидном параметре?**
Возвращается код **400 Bad Request**. Например, если ID должен быть числом, а пришла строка `'abc'`, сервер возвращает 400 с описанием ошибки.

**9. Как объявить необязательный параметр пути в Express?**
С помощью знака вопроса после имени параметра: `app.get('/users/:id?', (req, res) => ...)`. Если параметр не передан, `req.params.id` будет `undefined`.

**10. Как работает порядок объявления маршрутов в Express? Почему он важен?**
Express проверяет маршруты строго в том порядке, в котором они объявлены. Более специфичные маршруты (например, `/items/stats`) должны идти раньше более общих (например, `/items/:id`). Если нарушить порядок, запрос к `/items/stats` будет перехвачен обработчиком `/items/:id`, и параметр `:id` получит значение `'stats'`, что приведёт к ошибке.

---

### Средний уровень

**11. Как получить query-параметры в Express/Flask? Чем они отличаются от параметров пути?**
*   **Express:** `req.query.paramName`. **Flask:** `request.args.get('paramName')`.
*   **Отличие:** параметры пути являются частью самого URL и идентифицируют ресурс, а query-параметры идут после `?` и используются для фильтрации, сортировки и настройки ответа, не меняя сам адрес ресурса.

**12. Как задать значение по умолчанию для query-параметра?**
В Express это делается через логическое ИЛИ: `const page = req.query.page || 1;`. Однако если параметр может быть `0`, лучше использовать проверку на `undefined`: `const page = req.query.page !== undefined ? req.query.page : 1;`.

**13. Как реализовать поиск по подстроке через query-параметр?**
Нужно получить строку поиска и отфильтровать массив с помощью `.includes()`:
```javascript
const search = req.query.search || '';
const result = items.filter(item => item.name.toLowerCase().includes(search.toLowerCase()));
```

**14. Как реализовать сортировку по нескольким полям?**
Можно передать в query-параметре список полей через запятую (`?sort=category,price`) и в функции сортировки сравнивать по первому полю, а при равенстве — по второму:
```javascript
result.sort((a, b) => {
  const catCompare = a.category.localeCompare(b.category);
  if (catCompare !== 0) return catCompare;
  return a.price - b.price;
});
```

**15. Как реализовать пагинацию с подсчётом общего количества страниц?**
Нужно вычислить смещение (`(page - 1) * limit`), вырезать нужный кусок массива через `.slice()`, а общее количество страниц посчитать как `Math.ceil(totalCount / limit)`.

**16. Как валидировать query-параметры? Какие коды ответов использовать?**
Проверять типы (число ли это), диапазоны (например, `limit` от 1 до 100) и белые списки (например, поля для сортировки). При невалидных данных возвращать **400 Bad Request** с понятным сообщением об ошибке.

**17. Как реализовать фильтрацию по нескольким полям одновременно?**
В query-параметрах можно передавать несколько условий (например, `?category=Смартфоны&price=10000`) и последовательно применять фильтры к массиву через `.filter()`. Либо использовать формат `filter=field:value`, как реализовано в данной лабораторной работе.

**18. Что произойдёт, если query-параметр передан несколько раз (?tag=js&tag=node)?**
В Express в `req.query.tag` будет массив `['js', 'node']` вместо строки. Это нужно учитывать при валидации и обработке, чтобы не возникло ошибок.

**19. Как ограничить максимальное значение limit?**
Валидировать параметр: `if (limit < 1 || limit > 100) { return res.status(400).json({ error: 'limit должен быть от 1 до 100' }); }`.

**20. Как использовать белый список полей для сортировки?**
Создать массив разрешённых полей (`const allowedFields = ['id', 'name', 'price']`) и проверять, входит ли запрошенное поле в этот массив. Если нет — возвращать 400.

---

### Продвинутый уровень

**21. Как комбинировать параметры пути и query-параметры в одном запросе?**
Например: `/brands/:brandId/products?sort=price&page=1`. В обработчике доступны и `req.params.brandId`, и `req.query.sort`, и `req.query.page`. Сначала ресурс идентифицируется по параметру пути, а затем к нему применяются фильтры и сортировка.

**22. Как реализовать вложенные маршруты с несколькими уровнями?**
Объявить маршрут с несколькими параметрами: `/brands/:brandId/products/:productId/reviews/:reviewId`. В обработчике достать все параметры из `req.params` и проверить их существование и корректность.

**23. Как обработать wildcard-маршрут и почему он должен быть последним?**
Wildcard-маршрут (`app.use((req, res) => ...)`) перехватывает все запросы, которые не совпали с предыдущими маршрутами. Он должен быть объявлен строго после всех остальных роутов, иначе он перехватит вообще все запросы и вернёт 404 даже на существующие адреса.

**24. Как реализовать глобальный обработчик ошибок?**
Объявить middleware с четырьмя аргументами (`app.use((err, req, res, next) => ...)`) после всех маршрутов. В нём логировать ошибку и возвращать статус 500 с безопасным сообщением.

**25. Как логировать все запросы с IP-адресом клиента?**
Добавить middleware перед маршрутами:
```javascript
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url} from ${req.ip}`);
  next();
});
```
Для записи времени выполнения можно слушать событие `res.on('finish')`.

**26. Как защитить API от слишком больших значений limit?**
Валидировать `limit` (не больше 100) и ограничить размер тела запроса через `express.json({ limit: '100kb' })`. Также можно использовать rate limiting.

**27. Как реализовать статистику по коллекции?**
Создать отдельный эндпоинт (например, `/items/stats`), который вычисляет `count`, `avgPrice`, `minPrice`, `maxPrice` с помощью методов массивов (`map`, `reduce`, `Math.min`, `Math.max`). Важно объявить его до маршрута `/items/:id`.

**28. Как организовать структуру проекта при росте числа маршрутов?**
Разделить код на папки: `routes/` (маршруты), `controllers/` (логика обработки), `services/` (бизнес-логика), `middleware/` (валидация, логирование), `config/`. Подключать маршруты через `express.Router()`.

**29. Как документировать параметры маршрутов (OpenAPI/Swagger)?**
Использовать пакеты вроде `swagger-jsdoc` и `swagger-ui-express`. Описать параметры маршрутов в комментариях JSDoc, из которых затем генерируется интерактивная документация Swagger.

**30. Как тестировать маршруты с параметрами в Postman?**
В Postman создать запрос, указать URL с параметрами (например, `http://localhost:3000/items/3`), для query-параметров использовать вкладку `Params`, для тела — вкладку `Body` (raw -> JSON). Отправлять запросы и проверять коды ответов и JSON.
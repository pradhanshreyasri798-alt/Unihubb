const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');

function readJSON(file, fallback = []) {
  try {
    const filePath = path.join(DATA_DIR, file);
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    return fallback;
  }
}

function writeJSON(file, data) {
  try {
    const filePath = path.join(DATA_DIR, file);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    return false;
  }
}

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function getRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); } catch (e) { resolve({ raw: body }); }
    });
    req.on('error', reject);
  });
}

function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data));
}

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function serveStatic(req, res, pathname) {
  let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
  if (!fs.existsSync(filePath)) filePath = path.join(PUBLIC_DIR, 'index.html');

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
    } else {
      res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
      res.end(content);
    }
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  // --- REST API ROUTES ---
  if (pathname.startsWith('/api/')) {
    try {
      // 1. GET /api/items - list and filter
      if (pathname === '/api/items' && method === 'GET') {
        let items = readJSON('items.json', []);
        const { search, category, condition, sort, status, sellerId } = parsedUrl.query;

        if (status) items = items.filter(i => i.status === status);
        if (sellerId) items = items.filter(i => i.sellerId === sellerId);
        if (category && category !== 'All') items = items.filter(i => i.category.toLowerCase() === category.toLowerCase());
        if (condition && condition !== 'All') items = items.filter(i => i.condition.toLowerCase() === condition.toLowerCase());

        if (search) {
          const q = search.toLowerCase();
          items = items.filter(i =>
            i.title.toLowerCase().includes(q) ||
            i.description.toLowerCase().includes(q) ||
            (i.courseCode && i.courseCode.toLowerCase().includes(q)) ||
            (i.location && i.location.toLowerCase().includes(q))
          );
        }

        if (sort === 'price-low') items.sort((a, b) => a.price - b.price);
        else if (sort === 'price-high') items.sort((a, b) => b.price - a.price);
        else if (sort === 'savings') items.sort((a, b) => ((b.originalPrice - b.price) / b.originalPrice) - ((a.originalPrice - a.price) / a.originalPrice));
        else items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        return sendJSON(res, 200, { success: true, count: items.length, items });
      }

      // 2. POST /api/items - create listing
      if (pathname === '/api/items' && method === 'POST') {
        const body = await getRequestBody(req);
        if (!body.title || !body.price || !body.category) {
          return sendJSON(res, 400, { success: false, message: 'Title, price, and category are required' });
        }

        const items = readJSON('items.json', []);
        const newItem = {
          id: 'item-' + Date.now(),
          title: body.title.trim(),
          category: body.category,
          price: Number(body.price),
          originalPrice: Number(body.originalPrice) || Number(body.price),
          condition: body.condition || 'Good',
          description: body.description || '',
          courseCode: (body.courseCode || '').toUpperCase().trim(),
          location: body.location || 'Central Library',
          images: body.images && body.images.length > 0 ? body.images : [
            'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80'
          ],
          sellerId: body.sellerId || 'user-demo',
          sellerName: body.sellerName || 'Devansh Patel',
          sellerHostel: body.sellerHostel || 'Hostel 5, Room 218',
          sellerRating: 5.0,
          tradesCompleted: 4,
          status: 'available',
          createdAt: new Date().toISOString()
        };

        items.unshift(newItem);
        writeJSON('items.json', items);
        return sendJSON(res, 201, { success: true, item: newItem });
      }

      // 3. PUT /api/items/:id - update / mark as sold
      if (pathname.match(/^\/api\/items\/[a-zA-Z0-9_-]+$/) && method === 'PUT') {
        const id = pathname.split('/')[3];
        const body = await getRequestBody(req);
        const items = readJSON('items.json', []);
        const idx = items.findIndex(i => i.id === id);
        if (idx === -1) return sendJSON(res, 404, { success: false, message: 'Item not found' });

        items[idx] = { ...items[idx], ...body, id: items[idx].id };
        writeJSON('items.json', items);
        return sendJSON(res, 200, { success: true, item: items[idx] });
      }

      // 4. POST /api/auth/login
      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await getRequestBody(req);
        const users = readJSON('users.json', []);
        const email = (body.email || '').trim().toLowerCase();
        let user = users.find(u => u.email.toLowerCase() === email);

        if (!user) {
          user = {
            id: 'user-' + Date.now().toString().slice(-4),
            name: body.name || (email.split('@')[0].replace('.', ' ') || 'Student'),
            email: email || 'student@campus.edu',
            studentId: '2024CS' + Math.floor(1000 + Math.random() * 9000),
            hostel: 'Hostel 4, Room 108',
            joined: new Date().toISOString().split('T')[0],
            verified: true,
            tradesCompleted: 1,
            rating: 5.0
          };
          users.push(user);
          writeJSON('users.json', users);
        }
        return sendJSON(res, 200, { success: true, user });
      }

      // 5. POST /api/orders - Checkout & Payment
      if (pathname === '/api/orders' && method === 'POST') {
        const body = await getRequestBody(req);
        const { itemId, paymentMethod, meetupLocation, meetupTime, buyerId, buyerName } = body;
        const items = readJSON('items.json', []);
        const itemIdx = items.findIndex(i => i.id === itemId);

        if (itemIdx === -1) return sendJSON(res, 404, { success: false, message: 'Item not found' });
        const item = items[itemIdx];

        const otp = Math.floor(1000 + Math.random() * 9000).toString();
        const order = {
          id: 'ord-' + Math.floor(1000 + Math.random() * 9000),
          transactionId: 'TXN-' + Math.random().toString(36).substring(2, 9).toUpperCase(),
          itemId: item.id,
          itemTitle: item.title,
          amount: item.price,
          paymentMethod: paymentMethod || 'Online UPI / Card',
          paymentStatus: paymentMethod.includes('Meetup') ? 'Pending Handover' : 'Paid Confirmed',
          orderStatus: 'Ready for Handover',
          buyerId: buyerId || 'user-demo',
          buyerName: buyerName || 'Student',
          sellerId: item.sellerId,
          sellerName: item.sellerName,
          sellerHostel: item.sellerHostel,
          meetupLocation: meetupLocation || item.location,
          meetupTime: meetupTime || 'Tomorrow 4:30 PM',
          otp: otp,
          createdAt: new Date().toISOString()
        };

        items[itemIdx].status = 'reserved';
        writeJSON('items.json', items);

        const orders = readJSON('orders.json', []);
        orders.unshift(order);
        writeJSON('orders.json', orders);
        return sendJSON(res, 201, { success: true, order });
      }

      // 6. GET /api/orders
      if (pathname === '/api/orders' && method === 'GET') {
        const orders = readJSON('orders.json', []);
        return sendJSON(res, 200, { success: true, count: orders.length, orders });
      }

      // 7. GET /api/chat/:itemId & POST /api/chat/:itemId
      if (pathname.match(/^\/api\/chat\/[a-zA-Z0-9_-]+$/)) {
        const itemId = pathname.split('/')[3];
        const chats = readJSON('chats.json', []);
        let chat = chats.find(c => c.itemId === itemId);

        if (method === 'GET') {
          return sendJSON(res, 200, { success: true, chat: chat || { itemId, messages: [] } });
        }

        if (method === 'POST') {
          const body = await getRequestBody(req);
          const msg = {
            id: 'msg-' + Date.now(),
            senderId: body.senderId || 'user-demo',
            senderName: body.senderName || 'Student',
            text: (body.text || '').trim(),
            timestamp: new Date().toISOString()
          };

          if (!chat) {
            chat = { id: 'chat-' + itemId, itemId, messages: [msg] };
            chats.push(chat);
          } else {
            chat.messages.push(msg);
          }
          writeJSON('chats.json', chats);
          return sendJSON(res, 201, { success: true, message: msg });
        }
      }

      // 8. GET /api/stats
      if (pathname === '/api/stats' && method === 'GET') {
        const items = readJSON('items.json', []);
        const users = readJSON('users.json', []);
        const orders = readJSON('orders.json', []);
        const totalSavings = items.reduce((sum, item) => sum + Math.max(0, (item.originalPrice || 0) - item.price), 0);

        return sendJSON(res, 200, {
          success: true,
          stats: {
            activeListings: items.filter(i => i.status === 'available').length,
            verifiedStudents: users.length * 48 + 120,
            tradesCompleted: orders.length + 85,
            totalSavingsInr: totalSavings + 16000
          }
        });
      }

      return sendJSON(res, 404, { success: false, message: 'Route not found' });
    } catch (err) {
      return sendJSON(res, 500, { success: false, error: err.message });
    }
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`UniHub running on port ${PORT}`);
});
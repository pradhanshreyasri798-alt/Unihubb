const fs = require('fs');
const path = require('path');
const { randomUUID, randomInt } = require('crypto');
const DATA_DIR = process.env.VERCEL ? '/tmp/unihub-data' : path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function readDb() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { return { items: [], orders: [], chats: {}, users: [] }; }
}
function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}
function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(data));
}
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1000000) reject(new Error('Request body too large'));
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch { reject(new Error('Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    return res.end();
  }
  const url = new URL(req.url, 'http://localhost');
  const route = url.pathname.replace(/\/$/, '') || '/';
  const db = readDb();
  try {
    if (route === '/api/items' && req.method === 'GET') {
      let items = [...db.items];
      const category = url.searchParams.get('category');
      const search = (url.searchParams.get('search') || '').toLowerCase();
      if (category && category !== 'All') items = items.filter(i => i.category === category);
      if (search) items = items.filter(i => [i.title, i.description, i.category, i.location].join(' ').toLowerCase().includes(search));
      const sort = url.searchParams.get('sort');
      if (sort === 'price-low') items.sort((a,b) => a.price-b.price);
      else if (sort === 'price-high') items.sort((a,b) => b.price-a.price);
      else if (sort === 'savings') items.sort((a,b) => ((b.originalPrice-b.price)/(b.originalPrice||1))-((a.originalPrice-a.price)/(a.originalPrice||1)));
      else items.sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt));
      return send(res, 200, { success: true, count: items.length, items });
    }
    if (route === '/api/items' && req.method === 'POST') {
      const input = await readBody(req);
      const title = String(input.title || '').trim();
      const price = Number(input.price);
      if (!title || !Number.isFinite(price) || price <= 0) return send(res, 400, { success:false, message:'Enter a title and a valid price.' });
      const originalPrice = input.originalPrice === '' || input.originalPrice == null ? null : Number(input.originalPrice);
      if (originalPrice !== null && (!Number.isFinite(originalPrice) || originalPrice < price)) return send(res, 400, { success:false, message:'Original price must be at least the selling price.' });
      const item = {
        id: randomUUID(), title, category: String(input.category || 'Other'),
        condition: String(input.condition || 'Good'), price, originalPrice,
        description: String(input.description || ''), location: String(input.location || 'Campus pickup'),
        images: Array.isArray(input.images) ? input.images.slice(0,5) : [],
        sellerId: String(input.sellerId || 'guest'), sellerName: String(input.sellerName || 'Campus Student'),
        status: 'available', createdAt: new Date().toISOString()
      };
      db.items.unshift(item); writeDb(db);
      return send(res, 201, { success:true, item });
    }
    const itemMatch = route.match(/^\/api\/items\/([^/]+)$/);
    if (itemMatch && req.method === 'PUT') {
      const item = db.items.find(i => i.id === itemMatch[1]);
      if (!item) return send(res, 404, { success:false, message:'Listing not found.' });
      const input = await readBody(req);
      if (input.status !== 'sold') return send(res, 400, { success:false, message:'Unsupported listing update.' });
      item.status = 'sold'; writeDb(db);
      return send(res, 200, { success:true, item });
    }
    if (itemMatch && req.method === 'DELETE') {
      const index = db.items.findIndex(i => i.id === itemMatch[1]);
      if (index < 0) return send(res, 404, { success:false, message:'Listing not found.' });
      db.items.splice(index, 1); writeDb(db);
      return send(res, 200, { success:true });
    }
    if (route === '/api/stats' && req.method === 'GET') {
      return send(res, 200, { success:true, stats:{
        activeListings: db.items.filter(i => i.status === 'available').length,
        verifiedStudents: db.users.length,
        tradesCompleted: db.orders.filter(o => o.orderStatus === 'completed').length,
        totalSavingsInr: db.items.reduce((sum,i) => sum + Math.max(0,(Number(i.originalPrice)||Number(i.price))-Number(i.price)),0)
      }});
    }
    if (route === '/api/orders' && req.method === 'GET') return send(res, 200, { success:true, orders:db.orders });
    if (route === '/api/orders' && req.method === 'POST') {
      const input = await readBody(req);
      const item = db.items.find(i => i.id === input.itemId);
      if (!item || item.status !== 'available') return send(res, 409, { success:false, message:'This listing is no longer available.' });
      if (item.sellerId === input.buyerId) return send(res, 400, { success:false, message:'You cannot reserve your own listing.' });
      item.status = 'reserved';
      const order = {
        id: randomUUID(), transactionId: 'UH-' + Date.now(), itemId:item.id, itemTitle:item.title,
        amount:item.price, paymentMethod:'Pay at campus meetup', paymentStatus:'Pending handover',
        orderStatus:'reserved', buyerId:String(input.buyerId || 'guest'), buyerName:String(input.buyerName || 'Campus Student'),
        sellerId:item.sellerId, sellerName:item.sellerName,
        meetupLocation:String(input.meetupLocation || item.location), meetupTime:String(input.meetupTime || ''),
        otp:String(randomInt(100000,1000000)), createdAt:new Date().toISOString()
      };
      db.orders.unshift(order); writeDb(db);
      return send(res, 201, { success:true, order });
    }
    const chatMatch = route.match(/^\/api\/chat\/([^/]+)$/);
    if (chatMatch && req.method === 'GET') return send(res, 200, { success:true, chat:{ itemId:chatMatch[1], messages:db.chats[chatMatch[1]] || [] } });
    if (chatMatch && req.method === 'POST') {
      const input = await readBody(req);
      const messageText = String(input.text || '').trim();
      if (!messageText) return send(res, 400, { success:false, message:'Message cannot be empty.' });
      const messages = db.chats[chatMatch[1]] || [];
      const message = { id:randomUUID(), text:messageText.slice(0,500), senderId:String(input.senderId || 'guest'), senderName:String(input.senderName || 'Campus Student'), createdAt:new Date().toISOString() };
      messages.push(message); db.chats[chatMatch[1]] = messages; writeDb(db);
      return send(res, 201, { success:true, message });
    }
    if ((route === '/api/auth/login' || route === '/api/auth/register') && req.method === 'POST') {
      const input = await readBody(req);
      const email = String(input.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { success:false, message:'Enter a valid email address.' });
      let user = db.users.find(u => u.email === email);
      if (route.endsWith('/register')) {
        if (!String(input.name || '').trim()) return send(res, 400, { success:false, message:'Name is required.' });
        if (user) return send(res, 409, { success:false, message:'Account already exists.' });
        user = { id:randomUUID(), name:String(input.name).trim(), email, studentId:String(input.studentId || ''), hostel:String(input.hostel || '') };
        db.users.push(user);
      } else if (!user) {
        user = { id:randomUUID(), name:String(input.name || email.split('@')[0]), email, studentId:'', hostel:'' };
        db.users.push(user);
      }
      writeDb(db); return send(res, 200, { success:true, user });
    }
    return send(res, 404, { success:false, message:'API route not found.' });
  } catch (error) {
    console.error('UniHub API error:', error);
    return send(res, 500, { success:false, message:'Internal server error.' });
  }
};
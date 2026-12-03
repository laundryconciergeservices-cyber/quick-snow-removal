const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const BOOKINGS_FILE = path.join(DATA_DIR, 'bookings.json');
const PUBLIC_FILES = new Set(['/index.html', '/script.js', '/style.css', '/VnKcuMzCRf2mirpgETAFJw.jpg']);

fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(BOOKINGS_FILE)) fs.writeFileSync(BOOKINGS_FILE, '[]');

let bookings = JSON.parse(fs.readFileSync(BOOKINGS_FILE, 'utf8'));
const subscribers = new Set();

function saveBookings() {
  fs.writeFileSync(BOOKINGS_FILE, JSON.stringify(bookings, null, 2));
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  });
  response.end(JSON.stringify(body));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', chunk => {
      body += chunk;
      if (body.length > 100_000) {
        request.destroy();
        reject(new Error('Request too large'));
      }
    });
    request.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch (error) { reject(error); }
    });
  });
}

function notifySubscribers() {
  const message = `data: ${JSON.stringify({ bookedSlots: bookings.map(booking => `${booking.date}|${booking.time}`) })}\n\n`;
  for (const subscriber of subscribers) subscriber.write(message);
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === '/api/bookings' && request.method === 'GET') {
    sendJson(response, 200, { bookedSlots: bookings.map(booking => `${booking.date}|${booking.time}`) });
    return;
  }

  if (url.pathname === '/api/events' && request.method === 'GET') {
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    response.write(`data: ${JSON.stringify({ bookedSlots: bookings.map(booking => `${booking.date}|${booking.time}`) })}\n\n`);
    subscribers.add(response);
    request.on('close', () => subscribers.delete(response));
    return;
  }

  if (url.pathname === '/api/bookings' && request.method === 'POST') {
    try {
      const booking = await readJson(request);
      const date = String(booking.date || '').trim();
      const time = String(booking.time || '').trim();
      const slotKey = `${date}|${time}`;

      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !time) {
        sendJson(response, 400, { error: 'A valid date and time are required.' });
        return;
      }

      if (bookings.some(existing => `${existing.date}|${existing.time}` === slotKey)) {
        sendJson(response, 409, { error: 'That time slot was just reserved. Please choose another one.' });
        return;
      }

      bookings.push({
        date,
        time,
        service: String(booking.service || '').trim(),
        name: String(booking.name || '').trim(),
        address: String(booking.address || '').trim(),
        phone: String(booking.phone || '').trim(),
        createdAt: new Date().toISOString()
      });
      saveBookings();
      notifySubscribers();
      sendJson(response, 201, { bookedSlot: slotKey });
    } catch (error) {
      sendJson(response, 400, { error: 'Invalid booking request.' });
    }
    return;
  }

  if (request.method === 'GET') {
    const requestedPath = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!PUBLIC_FILES.has(requestedPath)) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }

    fs.readFile(path.join(__dirname, requestedPath), (error, content) => {
      if (error) {
        response.writeHead(404);
        response.end('Not found');
        return;
      }

      const extension = path.extname(requestedPath);
      const contentTypes = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.jpg': 'image/jpeg'
      };
      response.writeHead(200, { 'Content-Type': contentTypes[extension] || 'application/octet-stream' });
      response.end(content);
    });
    return;
  }

  response.writeHead(405);
  response.end('Method not allowed');
});

server.listen(PORT, () => {
  console.log(`Snow removal booking calendar running at http://localhost:${PORT}`);
});

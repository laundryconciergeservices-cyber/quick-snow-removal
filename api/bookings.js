const { Redis } = require('@upstash/redis');

const redis = Redis.fromEnv();
const KEY = 'bookings';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const bookedSlots = await redis.hkeys(KEY);
      return res.status(200).json({ bookedSlots });
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      const date = String(b.date || '').trim();
      const time = String(b.time || '').trim();

      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !time) {
        return res.status(400).json({ error: 'A valid date and time are required.' });
      }

      const slot = `${date}|${time}`;
      const record = JSON.stringify({
        date,
        time,
        service: String(b.service || '').trim(),
        name: String(b.name || '').trim(),
        address: String(b.address || '').trim(),
        phone: String(b.phone || '').trim(),
        createdAt: new Date().toISOString()
      });

      const added = await redis.hsetnx(KEY, slot, record);
      if (!added) {
        return res.status(409).json({ error: 'That time slot was just reserved.' });
      }
      return res.status(201).json({ bookedSlot: slot });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Server error' });
  }
};
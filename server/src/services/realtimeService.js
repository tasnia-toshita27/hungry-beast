const clients = new Set();

function addClient(res) {
  clients.add(res);
  return () => {
    clients.delete(res);
  };
}

function broadcast(eventName, payload) {
  if (clients.size === 0) return;
  const data = JSON.stringify({
    event: eventName,
    payload,
    timestamp: new Date().toISOString(),
  });
  const frame = `event: ${eventName}\ndata: ${data}\n\n`;

  for (const res of clients) {
    try {
      res.write(frame);
    } catch {
      clients.delete(res);
    }
  }
}

function broadcastStockUpdate(foods) {
  const list = Array.isArray(foods) ? foods : [foods];
  const updates = list
    .filter(Boolean)
    .map((f) => ({
      _id: f._id,
      stock: f.stock,
      isAvailable: f.isAvailable,
      price: f.price,
      name: f.name,
      image: f.image,
      category: f.category,
      description: f.description,
      prepTimeMinutes: f.prepTimeMinutes,
    }));
  if (updates.length > 0) {
    broadcast('stock_updated', { updates });
  }
}

module.exports = {
  addClient,
  broadcast,
  broadcastStockUpdate,
};

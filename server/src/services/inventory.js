const { Product, InventoryLog } = require('../models/Catalog');
const { ApiError } = require('../utils/helpers');
const email = require('./email');

/**
 * Atomically decrements stock. The filter `stock >= qty` inside $elemMatch makes each
 * decrement a single atomic operation, so two concurrent orders can never oversell,
 * and no multi-document transaction (replica set) is required.
 */
async function reserveStock(items, orderId) {
  const done = [];
  try {
    for (const it of items) {
      const res = await Product.updateOne(
        { _id: it.product, isPublished: true, variants: { $elemMatch: { _id: it.variantId, isActive: true, stock: { $gte: it.quantity } } } },
        { $inc: { 'variants.$.stock': -it.quantity, totalStock: -it.quantity } }
      );
      if (res.modifiedCount !== 1) {
        throw new ApiError(409, `Sorry, "${it.name}" does not have enough stock available`, { productId: String(it.product) });
      }
      done.push(it);
    }
  } catch (e) {
    for (const it of done) {
      await Product.updateOne({ _id: it.product, 'variants._id': it.variantId }, { $inc: { 'variants.$.stock': it.quantity, totalStock: it.quantity } });
    }
    throw e;
  }
  await logAndAlert(items, orderId, 'order_placed', -1);
}

async function restoreStock(items, orderId, reason = 'order_cancelled') {
  for (const it of items) {
    await Product.updateOne({ _id: it.product, 'variants._id': it.variantId }, { $inc: { 'variants.$.stock': it.quantity, totalStock: it.quantity } });
  }
  await logAndAlert(items, orderId, reason, 1);
}

async function logAndAlert(items, orderId, reason, sign) {
  for (const it of items) {
    try {
      const p = await Product.findById(it.product).select('name variants');
      const v = p?.variants.id(it.variantId);
      if (!v) continue;
      await InventoryLog.create({ product: it.product, variantId: it.variantId, change: sign * it.quantity, stockAfter: v.stock, reason, order: orderId });
      if (sign < 0 && v.stock <= v.lowStockThreshold) email.adminLowStock(p, v);
    } catch (e) {
      console.error('[inventory] log failed', e.message);
    }
  }
}

async function adjustStock({ productId, variantId, change, note, userId }) {
  const filter = { _id: productId, variants: { $elemMatch: { _id: variantId, ...(change < 0 ? { stock: { $gte: -change } } : {}) } } };
  const res = await Product.updateOne(filter, { $inc: { 'variants.$.stock': change, totalStock: change } });
  if (res.modifiedCount !== 1) throw new ApiError(400, 'Stock cannot go below zero');
  const p = await Product.findById(productId);
  const v = p.variants.id(variantId);
  await InventoryLog.create({ product: productId, variantId, change, stockAfter: v.stock, reason: 'manual_adjustment', performedBy: userId, note });
  return p;
}

module.exports = { reserveStock, restoreStock, adjustStock };

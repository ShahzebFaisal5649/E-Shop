// Every change to a product's stock is written down with the reason for it.
export const logStock = (q, productId, change, reason, userId = null) =>
  change ? q(
    `insert into eshop.stock_moves (product_id, change, stock_after, reason, user_id)
     select id, $2, stock, $3, $4 from eshop.products where id=$1`, [productId, change, reason, userId]) : null;

// Shoppers waiting for a sold-out product hear once that it is back.
export async function tellWaiting(q, p) {
  if (!p.active || p.stock < 1) return;
  await q(
    `insert into eshop.notifications (user_id, title, body, link)
     select user_id, 'Back in stock', $2, $3 from eshop.stock_alerts where product_id=$1`, [p.id, p.name, `/product/${p.id}`]);
  await q("delete from eshop.stock_alerts where product_id=$1", [p.id]);
}

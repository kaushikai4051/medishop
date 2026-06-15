const { Op } = require('sequelize');
const { Shop, CompanySubscription } = require('../models');

async function expireSubscriptions() {
  const today = new Date().toISOString().slice(0, 10);

  const expired = await CompanySubscription.findAll({
    where: {
      status: { [Op.in]: ['active', 'trial'] },
      expires_at: { [Op.lt]: today },
    },
  });

  for (const sub of expired) {
    await sub.update({ status: 'expired' });
    await Shop.update({ subscription_status: 'expired' }, { where: { id: sub.shop_id } });
  }

  console.log(`[expireSubscriptions] Expired ${expired.length} subscriptions on ${today}`);
  return expired.length;
}

module.exports = expireSubscriptions;

// Run directly: node jobs/expireSubscriptions.js
if (require.main === module) {
  require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
  require('../models');
  expireSubscriptions()
    .then((n) => { console.log(`Done. ${n} subscriptions expired.`); process.exit(0); })
    .catch((err) => { console.error(err); process.exit(1); });
}

const { Op } = require('sequelize');
const { sequelize, Shop, SubscriptionPlan, CompanySubscription } = require('../models');

function calcExpiresAt(startsAt, plan) {
  const d = new Date(startsAt);
  if (plan.duration_months > 0) {
    d.setMonth(d.getMonth() + plan.duration_months);
  } else {
    d.setDate(d.getDate() + plan.duration_days);
  }
  return d.toISOString().slice(0, 10);
}

exports.addSubscription = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const shop = await Shop.findByPk(req.params.id, { transaction: t });
    if (!shop) {
      await t.rollback();
      return res.status(404).json({ message: 'Company not found' });
    }

    const { plan_code, starts_at, amount_paid, payment_reference, notes } = req.body;
    if (!plan_code) {
      await t.rollback();
      return res.status(400).json({ message: 'plan_code is required' });
    }

    const plan = await SubscriptionPlan.findOne({ where: { code: plan_code, is_active: true }, transaction: t });
    if (!plan) {
      await t.rollback();
      return res.status(400).json({ message: `Plan '${plan_code}' not found` });
    }

    // Expire any currently active/trial subscription
    await CompanySubscription.update(
      { status: 'expired' },
      { where: { shop_id: shop.id, status: { [Op.in]: ['active', 'trial'] } }, transaction: t }
    );

    const startsAt = starts_at || new Date().toISOString().slice(0, 10);
    const expiresAt = calcExpiresAt(startsAt, plan);
    const status = plan.code === 'trial' ? 'trial' : 'active';

    const sub = await CompanySubscription.create({
      shop_id: shop.id,
      plan_id: plan.id,
      status,
      starts_at: startsAt,
      expires_at: expiresAt,
      amount_paid: amount_paid || 0,
      payment_reference: payment_reference || null,
      notes: notes || null,
      created_by: req.user.id,
    }, { transaction: t });

    await shop.update({
      subscription_status: status,
      subscription_expires_at: expiresAt,
      max_staff_users: plan.max_staff_users,
      max_products: plan.max_products,
    }, { transaction: t });

    await t.commit();

    res.status(201).json({
      id: sub.id,
      plan: plan.name,
      status: sub.status,
      starts_at: sub.starts_at,
      expires_at: sub.expires_at,
      amount_paid: sub.amount_paid,
    });
  } catch (err) {
    await t.rollback();
    next(err);
  }
};

exports.listSubscriptions = async (req, res, next) => {
  try {
    const shop = await Shop.findByPk(req.params.id);
    if (!shop) return res.status(404).json({ message: 'Company not found' });

    const subs = await CompanySubscription.findAll({
      where: { shop_id: shop.id },
      include: [{ model: SubscriptionPlan, as: 'plan', attributes: ['id', 'name', 'code', 'price'] }],
      order: [['created_at', 'DESC']],
    });

    res.json(subs);
  } catch (err) {
    next(err);
  }
};

exports.cancelSubscription = async (req, res, next) => {
  try {
    const sub = await CompanySubscription.findByPk(req.params.subId);
    if (!sub) return res.status(404).json({ message: 'Subscription not found' });

    if (['expired', 'cancelled'].includes(sub.status)) {
      return res.status(400).json({ message: `Subscription is already ${sub.status}` });
    }

    await sub.update({ status: 'cancelled' });
    await Shop.update(
      { subscription_status: 'cancelled' },
      { where: { id: sub.shop_id } }
    );

    res.json({ message: 'Subscription cancelled' });
  } catch (err) {
    next(err);
  }
};

const { Op, fn, col, literal } = require('sequelize');
const { sequelize, Shop, User, SubscriptionPlan, CompanySubscription, Setting } = require('../models');

function calcExpiresAt(startsAt, plan) {
  const d = new Date(startsAt);
  if (plan.duration_months > 0) {
    d.setMonth(d.getMonth() + plan.duration_months);
  } else {
    d.setDate(d.getDate() + plan.duration_days);
  }
  return d.toISOString().slice(0, 10);
}

exports.getDashboard = async (req, res, next) => {
  try {
    const [statusRows, revenueRows, expiringSoon] = await Promise.all([
      Shop.findAll({
        attributes: ['subscription_status', [fn('COUNT', col('id')), 'count']],
        group: ['subscription_status'],
        raw: true,
      }),
      CompanySubscription.findAll({
        attributes: [[fn('SUM', col('amount_paid')), 'total']],
        where: {
          starts_at: {
            [Op.gte]: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
        },
        raw: true,
      }),
      Shop.findAll({
        where: {
          subscription_expires_at: {
            [Op.between]: [
              new Date().toISOString().slice(0, 10),
              new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
            ],
          },
          subscription_status: { [Op.in]: ['active', 'trial'] },
        },
        include: [
          {
            model: CompanySubscription,
            as: 'subscriptions',
            where: { status: { [Op.in]: ['active', 'trial'] } },
            include: [{ model: SubscriptionPlan, as: 'plan', attributes: ['name'] }],
            required: false,
            limit: 1,
            order: [['created_at', 'DESC']],
          },
        ],
        attributes: ['id', 'name', 'subscription_expires_at'],
      }),
    ]);

    const summary = { total_companies: 0, active: 0, trial: 0, expired: 0, suspended: 0, cancelled: 0 };
    statusRows.forEach((r) => {
      const count = parseInt(r.count);
      summary.total_companies += count;
      if (r.subscription_status in summary) summary[r.subscription_status] = count;
    });

    const monthlyRevenue = parseFloat(revenueRows[0]?.total) || 0;

    res.json({
      summary,
      revenue: { this_month: monthlyRevenue },
      expiring_soon: expiringSoon.map((s) => ({
        id: s.id,
        name: s.name,
        expires_at: s.subscription_expires_at,
        plan: s.subscriptions?.[0]?.plan?.name || null,
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.listCompanies = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const where = {};
    if (status) where.subscription_status = status;
    if (search) where.name = { [Op.like]: `%${search}%` };

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const { count, rows } = await Shop.findAndCountAll({
      where,
      attributes: ['id', 'name', 'email', 'phone', 'is_active', 'subscription_status', 'subscription_expires_at', 'max_staff_users', 'max_products', 'created_at'],
      include: [
        {
          model: User,
          as: 'users',
          where: { role: 'admin', is_active: true },
          attributes: ['id', 'name', 'email'],
          required: false,
          limit: 1,
        },
      ],
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset,
      distinct: true,
    });

    const shopIds = rows.map((s) => s.id);
    const staffCounts = shopIds.length
      ? await User.findAll({
          where: { shop_id: { [Op.in]: shopIds }, role: 'staff', is_active: true },
          attributes: ['shop_id', [fn('COUNT', col('id')), 'count']],
          group: ['shop_id'],
          raw: true,
        })
      : [];
    const staffMap = {};
    staffCounts.forEach((r) => (staffMap[r.shop_id] = parseInt(r.count)));

    const activePlanNames = shopIds.length
      ? await CompanySubscription.findAll({
          where: { shop_id: { [Op.in]: shopIds }, status: { [Op.in]: ['active', 'trial'] } },
          include: [{ model: SubscriptionPlan, as: 'plan', attributes: ['name'] }],
          attributes: ['shop_id'],
        })
      : [];
    const planMap = {};
    activePlanNames.forEach((s) => (planMap[s.shop_id] = s.plan?.name || null));

    const data = rows.map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      phone: s.phone,
      is_active: s.is_active,
      subscription_status: s.subscription_status,
      subscription_expires_at: s.subscription_expires_at,
      plan_name: planMap[s.id] || null,
      staff_count: staffMap[s.id] || 0,
      max_staff_users: s.max_staff_users,
      max_products: s.max_products,
      admin_email: s.users?.[0]?.email || null,
      admin_name: s.users?.[0]?.name || null,
      created_at: s.created_at,
    }));

    res.json({ total: count, page: parseInt(page), limit: parseInt(limit), data });
  } catch (err) {
    next(err);
  }
};

exports.getCompany = async (req, res, next) => {
  try {
    const shop = await Shop.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: 'users',
          attributes: ['id', 'name', 'email', 'phone', 'role', 'is_active', 'created_at'],
        },
        {
          model: CompanySubscription,
          as: 'subscriptions',
          include: [{ model: SubscriptionPlan, as: 'plan', attributes: ['id', 'name', 'code', 'price'] }],
          order: [['created_at', 'DESC']],
        },
      ],
    });
    if (!shop) return res.status(404).json({ message: 'Company not found' });
    res.json(shop);
  } catch (err) {
    next(err);
  }
};

exports.createCompany = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { company, admin, subscription } = req.body;

    if (!company?.name || !admin?.name || !admin?.email || !admin?.password || !subscription?.plan_code) {
      await t.rollback();
      return res.status(400).json({ message: 'company.name, admin.name, admin.email, admin.password, and subscription.plan_code are required' });
    }

    const plan = await SubscriptionPlan.findOne({ where: { code: subscription.plan_code, is_active: true }, transaction: t });
    if (!plan) {
      await t.rollback();
      return res.status(400).json({ message: `Subscription plan '${subscription.plan_code}' not found` });
    }

    const existing = await User.findOne({ where: { email: admin.email }, transaction: t });
    if (existing) {
      await t.rollback();
      return res.status(409).json({ message: 'Admin email already registered' });
    }

    const startsAt = subscription.starts_at || new Date().toISOString().slice(0, 10);
    const expiresAt = calcExpiresAt(startsAt, plan);
    const status = plan.code === 'trial' ? 'trial' : 'active';

    const shop = await Shop.create({
      name: company.name,
      address: company.address || null,
      phone: company.phone || null,
      email: company.email || null,
      created_by: req.user.id,
      subscription_status: status,
      subscription_expires_at: expiresAt,
      max_staff_users: plan.max_staff_users,
      max_products: plan.max_products,
    }, { transaction: t });

    const adminUser = await User.create({
      name: admin.name,
      email: admin.email,
      password: admin.password,
      phone: admin.phone || null,
      role: 'admin',
      shop_id: shop.id,
    }, { transaction: t });

    const sub = await CompanySubscription.create({
      shop_id: shop.id,
      plan_id: plan.id,
      status,
      starts_at: startsAt,
      expires_at: expiresAt,
      amount_paid: subscription.amount_paid || 0,
      payment_reference: subscription.payment_reference || null,
      notes: subscription.notes || null,
      created_by: req.user.id,
    }, { transaction: t });

    await Setting.bulkCreate([
      { key: 'shop_name', value: company.name, shop_id: shop.id },
      { key: 'near_expiry_days', value: '90', shop_id: shop.id },
    ], { transaction: t, ignoreDuplicates: true });

    await t.commit();

    res.status(201).json({
      company: {
        id: shop.id,
        name: shop.name,
        email: shop.email,
        phone: shop.phone,
        address: shop.address,
        subscription_status: shop.subscription_status,
        subscription_expires_at: shop.subscription_expires_at,
      },
      admin: { id: adminUser.id, name: adminUser.name, email: adminUser.email, role: adminUser.role },
      subscription: { id: sub.id, plan: plan.name, starts_at: sub.starts_at, expires_at: sub.expires_at, status: sub.status },
    });
  } catch (err) {
    await t.rollback();
    next(err);
  }
};

exports.updateCompany = async (req, res, next) => {
  try {
    const shop = await Shop.findByPk(req.params.id);
    if (!shop) return res.status(404).json({ message: 'Company not found' });

    const { name, address, phone, email } = req.body;
    await shop.update({
      name: name ?? shop.name,
      address: address ?? shop.address,
      phone: phone ?? shop.phone,
      email: email ?? shop.email,
    });

    res.json({ id: shop.id, name: shop.name, address: shop.address, phone: shop.phone, email: shop.email });
  } catch (err) {
    next(err);
  }
};

exports.suspendCompany = async (req, res, next) => {
  try {
    const shop = await Shop.findByPk(req.params.id);
    if (!shop) return res.status(404).json({ message: 'Company not found' });

    await shop.update({ subscription_status: 'suspended' });
    await CompanySubscription.update(
      { status: 'suspended' },
      { where: { shop_id: shop.id, status: { [Op.in]: ['active', 'trial'] } } }
    );

    res.json({ message: 'Company suspended' });
  } catch (err) {
    next(err);
  }
};

exports.activateCompany = async (req, res, next) => {
  try {
    const shop = await Shop.findByPk(req.params.id, {
      include: [
        {
          model: CompanySubscription,
          as: 'subscriptions',
          where: { status: 'suspended' },
          required: false,
          limit: 1,
          order: [['created_at', 'DESC']],
        },
      ],
    });
    if (!shop) return res.status(404).json({ message: 'Company not found' });

    const latestSub = shop.subscriptions?.[0];
    const today = new Date().toISOString().slice(0, 10);
    const newStatus = latestSub && latestSub.expires_at >= today ? 'active' : 'expired';

    await shop.update({ subscription_status: newStatus });
    if (latestSub) await latestSub.update({ status: newStatus });

    res.json({ message: `Company reactivated. Status: ${newStatus}` });
  } catch (err) {
    next(err);
  }
};

exports.listPlans = async (req, res, next) => {
  try {
    const plans = await SubscriptionPlan.findAll({ order: [['price', 'ASC']] });
    res.json(plans);
  } catch (err) {
    next(err);
  }
};

exports.getExpiringSoon = async (req, res, next) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const from = new Date().toISOString().slice(0, 10);
    const to = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

    const shops = await Shop.findAll({
      where: {
        subscription_expires_at: { [Op.between]: [from, to] },
        subscription_status: { [Op.in]: ['active', 'trial'] },
      },
      include: [
        {
          model: CompanySubscription,
          as: 'subscriptions',
          where: { status: { [Op.in]: ['active', 'trial'] } },
          include: [{ model: SubscriptionPlan, as: 'plan', attributes: ['name'] }],
          required: false,
          limit: 1,
          order: [['created_at', 'DESC']],
        },
      ],
      attributes: ['id', 'name', 'email', 'subscription_expires_at', 'subscription_status'],
    });

    res.json(shops.map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      expires_at: s.subscription_expires_at,
      status: s.subscription_status,
      plan: s.subscriptions?.[0]?.plan?.name || null,
    })));
  } catch (err) {
    next(err);
  }
};

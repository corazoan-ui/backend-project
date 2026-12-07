const { Equipment } = require('../models/Equipment');
const { asyncHandler } = require('../middleware/errorHandler');

// GET /api/equipment
const getEquipment = asyncHandler(async (req, res) => {
  const { category, status, search, page = 1, limit = 20 } = req.query;
  const query = {};

  if (category) {
    query.category = category;
  }
  if (status) {
    query.status = status;
  }
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { assetTag: { $regex: search, $options: 'i' } },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Equipment.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
    Equipment.countDocuments(query),
  ]);

  res.status(200).json({
    success: true,
    data: items,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

// GET /api/equipment/:id
const getEquipmentById = asyncHandler(async (req, res) => {
  const item = await Equipment.findById(req.params.id);
  if (!item) {
    return res.status(404).json({ success: false, message: 'Equipment not found' });
  }
  res.status(200).json({ success: true, data: item });
});

// POST /api/equipment
const createEquipment = asyncHandler(async (req, res) => {
  const { name, category, assetTag, status, condition, notes } = req.body;

  // Check unique asset tag proactively for a clear error message
  const existing = await Equipment.findOne({ assetTag: assetTag.trim().toUpperCase() });
  if (existing) {
    return res.status(409).json({
      success: false,
      message: `Equipment with asset tag '${assetTag}' already exists`,
      errors: [{ field: 'assetTag', message: 'Asset tag must be unique' }],
    });
  }

  const item = await Equipment.create({
    name: name.trim(),
    category,
    assetTag: assetTag.trim().toUpperCase(),
    status: status || 'available',
    condition: condition || 'good',
    notes: notes ? notes.trim() : '',
  });

  res.status(201).json({ success: true, data: item });
});

// PUT /api/equipment/:id
const updateEquipment = asyncHandler(async (req, res) => {
  const { name, category, assetTag, status, condition, notes } = req.body;

  const item = await Equipment.findById(req.params.id);
  if (!item) {
    return res.status(404).json({ success: false, message: 'Equipment not found' });
  }

  if (assetTag && assetTag.trim().toUpperCase() !== item.assetTag) {
    const existing = await Equipment.findOne({ assetTag: assetTag.trim().toUpperCase() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Asset tag '${assetTag}' is already taken by another item`,
        errors: [{ field: 'assetTag', message: 'Asset tag must be unique' }],
      });
    }
    item.assetTag = assetTag.trim().toUpperCase();
  }

  if (name !== undefined) item.name = name.trim();
  if (category !== undefined) item.category = category;
  if (status !== undefined) item.status = status;
  if (condition !== undefined) item.condition = condition;
  if (notes !== undefined) item.notes = notes.trim();

  await item.save();

  res.status(200).json({ success: true, data: item });
});

// DELETE /api/equipment/:id
const deleteEquipment = asyncHandler(async (req, res) => {
  const item = await Equipment.findById(req.params.id);
  if (!item) {
    return res.status(404).json({ success: false, message: 'Equipment not found' });
  }

  if (item.status === 'issued') {
    return res.status(400).json({
      success: false,
      message: 'Cannot delete equipment that is currently issued. Process return or resolve issue first.',
    });
  }

  await Equipment.findByIdAndDelete(req.params.id);
  res.status(200).json({ success: true, message: 'Equipment deleted successfully' });
});

module.exports = {
  getEquipment,
  getEquipmentById,
  createEquipment,
  updateEquipment,
  deleteEquipment,
};

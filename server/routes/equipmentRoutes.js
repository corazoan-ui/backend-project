const express = require('express');
const router = express.Router();
const {
  getEquipment,
  getEquipmentById,
  createEquipment,
  updateEquipment,
  deleteEquipment,
} = require('../controllers/equipmentController');
const { validate, equipmentRules } = require('../validators/apiValidators');

router.route('/')
  .get(getEquipment)
  .post(validate(equipmentRules), createEquipment);

router.route('/:id')
  .get(getEquipmentById)
  .put(validate(equipmentRules), updateEquipment)
  .delete(deleteEquipment);

module.exports = router;

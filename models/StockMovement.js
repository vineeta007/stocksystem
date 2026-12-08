import mongoose from 'mongoose'

const StockMovementSchema = new mongoose.Schema({
  productId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true },
  type:        { type: String, enum: ['IN', 'OUT', 'ADJUST'], required: true },
  quantity:    { type: Number, required: true },
  before:      { type: Number, default: 0 },
  after:       { type: Number, default: 0 },
  refType:     { type: String, enum: ['invoice', 'invoice-cancel', 'manual'], default: 'manual' },
  refId:       { type: mongoose.Schema.Types.ObjectId },
  refNo:       { type: String, default: '' },
  note:        { type: String, default: '' },
  date:        { type: Date, default: Date.now },
}, { timestamps: true })

export default mongoose.models.StockMovement || mongoose.model('StockMovement', StockMovementSchema)

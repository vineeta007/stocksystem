import { NextResponse } from 'next/server'
import dbConnect from '@/lib/dbConnect'
import Invoice from '@/models/Invoice'
import Product from '@/models/Product'
import StockMovement from '@/models/StockMovement'
import Counter from '@/models/Counter'
import mongoose from 'mongoose'

const escapeRegex = (s = '') => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

async function findProduct(item) {
  if (item.productId && mongoose.isValidObjectId(item.productId)) {
    const byId = await Product.findById(item.productId)
    if (byId) return byId
  }
  if (!item.specification) return null
  return Product.findOne({ name: { $regex: `^${escapeRegex(item.specification)}$`, $options: 'i' } })
}

export async function GET(req) {
  await dbConnect()
  const { searchParams } = new URL(req.url)
  const customerId = searchParams.get('customerId')

  const filter = {}
  if (customerId) {
    try {
      filter.customerId = new mongoose.Types.ObjectId(customerId)
    } catch (_) {
      return NextResponse.json({ success: true, data: [] })
    }
  }

  const data = await Invoice.find(filter).sort({ createdAt: -1 }).lean()
  return NextResponse.json({ success: true, data })
}

export async function POST(req) {
  try {
    await dbConnect()
    const body = await req.json()

    const items = (body.items || []).map((item, idx) => ({
      no:            idx + 1,
      specification: item.specification,
      serialNo:      item.serialNo || '',
      stops:         item.stops || '',
      termPercent:   item.termPercent || 0,
      unitPrice:     item.unitPrice || 0,
      amount:        Math.round((item.unitPrice || 0) * (parseFloat(item.stops) || 0)),
      productId:     item.productId && mongoose.isValidObjectId(item.productId) ? item.productId : null,
    }))

    const subTotal    = items.reduce((s, i) => s + i.amount, 0)
    const discount    = Math.min(Math.max(0, Number(body.discount) || 0), subTotal)
    const taxable     = subTotal - discount
    const ppnPercent  = body.ppnPercent ?? 11
    const ppnAmount   = Math.round(taxable * ppnPercent / 100)
    const totalAmount = taxable + ppnAmount

    const today     = new Date()
    const mm        = String(today.getMonth() + 1).padStart(2, '0')
    const yy        = String(today.getFullYear()).slice(-2)
    const counterId = `invoice-${mm}-${yy}`

    const counter = await Counter.findByIdAndUpdate(
      counterId,
      { $inc: { seq: 1 } },
      { returnDocument: 'after', upsert: true }
    )
    const invoiceNo = `INV.KL.${mm}-${yy}/${String(counter.seq).padStart(3, '0')}`

    const invoice = new Invoice({
      invoiceNo,
      refNo:           body.refNo || '',
      quotationId:     body.quotationId || null,
      invoiceDate:     body.invoiceDate || new Date(),
      customerId:      body.customerId,
      clientName:      body.clientName,
      clientAddress:   body.clientAddress || '',
      projectLocation: body.projectLocation || '',
      paymentTerms:    body.paymentTerms || [],
      items,
      subTotal,
      discount,
      discountLabel:   body.discountLabel || 'Discount',
      ppnPercent,
      ppnAmount,
      totalAmount,
    })

    // Deduct catalog products that appear on the invoice. Service lines are skipped.
    const stockWarnings = []
    let deducted = false
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx]
      const qty = parseFloat(item.stops) || 0
      if (qty <= 0) continue
      try {
        const product = await findProduct(item)
        if (!product) continue
        const before = Number(product.quantity) || 0
        const take = Math.min(before, qty)
        if (take < qty) {
          stockWarnings.push(`${product.name}: only ${before} in stock, ${qty} needed`)
        }
        if (take > 0) {
          product.quantity = before - take
          await product.save()
          invoice.items[idx].stockTaken = take
          await StockMovement.create({
            productId: product._id,
            productName: product.name,
            type: 'OUT',
            quantity: take,
            before,
            after: product.quantity,
            refType: 'invoice',
            refId: invoice._id,
            refNo: invoiceNo,
            note: `Invoice ${invoiceNo}`,
          })
          deducted = true
        }
      } catch (err) {
        stockWarnings.push(`${item.specification}: ${err.message}`)
      }
    }
    invoice.stockDeducted = deducted
    await invoice.save()

    return NextResponse.json({ success: true, data: invoice, stockWarnings }, { status: 201 })
  } catch (err) {
    console.error('Invoice POST error:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}

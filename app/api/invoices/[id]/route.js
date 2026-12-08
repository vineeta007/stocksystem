import { NextResponse } from 'next/server'
import dbConnect from '@/lib/dbConnect'
import Invoice from '@/models/Invoice'
import Product from '@/models/Product'
import StockMovement from '@/models/StockMovement'
import mongoose from 'mongoose'
import { getSession } from '@/lib/session'

const PAYMENT_STATUS_ROLES = ['after_sales_1', 'after_sales_2', 'admin', 'admin_backup']

const escapeRegex = (s = '') => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

async function findProduct(item) {
  if (item.productId && mongoose.isValidObjectId(item.productId)) {
    const byId = await Product.findById(item.productId)
    if (byId) return byId
  }
  if (!item.specification) return null
  return Product.findOne({ name: { $regex: `^${escapeRegex(item.specification)}$`, $options: 'i' } })
}

export async function GET(req, { params }) {
  await dbConnect()
  const { id } = await params
  const inv = await Invoice.findById(id).lean()
  if (!inv) return NextResponse.json({ success: false }, { status: 404 })
  return NextResponse.json({ success: true, data: inv })
}

export async function PATCH(req, { params }) {
  await dbConnect()
  const { id } = await params
  const body = await req.json()

  const invoice = await Invoice.findById(id)
  if (!invoice) return NextResponse.json({ success: false }, { status: 404 })

  if (body.status !== undefined && body.status !== invoice.status) {
    const session = await getSession()
    if (!PAYMENT_STATUS_ROLES.includes(session?.role)) {
      return NextResponse.json({ error: 'Only After Sales can change invoice status.' }, { status: 403 })
    }
  }

  if (body.items) {
    body.items = body.items.map((item, idx) => ({
      ...item,
      no:     idx + 1,
      amount: Math.round((item.unitPrice || 0) * (parseFloat(item.stops) || 0)),
    }))
  }

  // Restore stock once when an invoiced sale is cancelled.
  if (body.status === 'Cancelled' && invoice.status !== 'Cancelled' && invoice.stockDeducted) {
    for (const item of invoice.items) {
      const qty = item.stockTaken != null ? Number(item.stockTaken) : (parseFloat(item.stops) || 0)
      if (qty <= 0) continue
      const product = await findProduct(item)
      if (!product) continue
      const before = Number(product.quantity) || 0
      product.quantity = before + qty
      await product.save()
      await StockMovement.create({
        productId: product._id,
        productName: product.name,
        type: 'IN',
        quantity: qty,
        before,
        after: product.quantity,
        refType: 'invoice-cancel',
        refId: invoice._id,
        refNo: invoice.invoiceNo,
        note: `Invoice cancelled ${invoice.invoiceNo}`,
      })
    }
    body.stockDeducted = false
  }

  const merged = { ...invoice.toObject(), ...body }
  delete merged._id
  delete merged.createdAt
  delete merged.updatedAt
  delete merged.__v
  merged.subTotal    = (merged.items || []).reduce((s, i) => s + (i.amount || 0), 0)
  merged.discount    = Math.min(Math.max(0, Number(merged.discount) || 0), merged.subTotal)
  const taxable      = merged.subTotal - merged.discount
  merged.ppnPercent  = merged.ppnPercent ?? 11
  merged.ppnAmount   = Math.round(taxable * merged.ppnPercent / 100)
  merged.totalAmount = taxable + merged.ppnAmount

  const updated = await Invoice.findByIdAndUpdate(id, { $set: merged }, { returnDocument: 'after' })
  return NextResponse.json({ success: true, data: updated })
}

export async function DELETE(req, { params }) {
  await dbConnect()
  const { id } = await params
  const invoice = await Invoice.findById(id)
  if (!invoice) return NextResponse.json({ success: false }, { status: 404 })

  if (invoice.stockDeducted) {
    for (const item of invoice.items) {
      const qty = item.stockTaken != null ? Number(item.stockTaken) : (parseFloat(item.stops) || 0)
      if (qty <= 0) continue
      const product = await findProduct(item)
      if (!product) continue
      const before = Number(product.quantity) || 0
      product.quantity = before + qty
      await product.save()
      await StockMovement.create({
        productId: product._id,
        productName: product.name,
        type: 'IN',
        quantity: qty,
        before,
        after: product.quantity,
        refType: 'invoice-cancel',
        refId: invoice._id,
        refNo: invoice.invoiceNo,
        note: `Invoice deleted ${invoice.invoiceNo}`,
      })
    }
  }

  await Invoice.findByIdAndDelete(id)
  return NextResponse.json({ success: true })
}

import { NextResponse } from 'next/server'
import dbConnect from '@/lib/dbConnect'
import Quotation from '@/models/Quotation'
import mongoose from 'mongoose'
import { getSession } from '@/lib/session'

const PAYMENT_STATUS_ROLES = ['after_sales_1', 'after_sales_2', 'admin', 'admin_backup']

export async function GET(req, { params }) {
  await dbConnect()
  const { id } = await params
  const q = await Quotation.findById(id).lean()
  if (!q) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ data: q })
}

export async function PATCH(req, { params }) {
  await dbConnect()
  const { id } = await params
  const body = await req.json()

  const q = await Quotation.findById(id)
  if (!q) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  if (body.status !== undefined && body.status !== q.status) {
    const session = await getSession()
    if (!PAYMENT_STATUS_ROLES.includes(session?.role)) {
      return NextResponse.json({ error: 'Only After Sales can change quotation status.' }, { status: 403 })
    }
  }

  const contentChange = body.items !== undefined || body.discount !== undefined || body.ppnPercent !== undefined
  if (contentChange && !['Draft', 'Sent'].includes(q.status)) {
    return NextResponse.json({ error: 'Only Draft or Sent quotations can be revised.' }, { status: 400 })
  }

  if (body.items) {
    q.items = body.items.map((item, idx) => ({
      no:           idx + 1,
      nama:         item.nama,
      jumlahUnit:   item.jumlahUnit || 1,
      tipe:         item.tipe || 'Service',
      hargaPerUnit: item.hargaPerUnit || 0,
      biaya:        (item.jumlahUnit || 1) * (item.hargaPerUnit || 0),
      productId:    item.productId && mongoose.isValidObjectId(item.productId) ? item.productId : null,
    }))
  }

  for (const key of ['clientName', 'clientAddress', 'clientPhone', 'project', 'perihal', 'quoteDate', 'validTill', 'ppnPercent', 'discount', 'discountLabel', 'status', 'syaratKondisi']) {
    if (body[key] !== undefined) q[key] = body[key]
  }

  if (contentChange) q.revision = (q.revision || 0) + 1
  await q.save()

  return NextResponse.json({ data: q })
}

export async function DELETE(req, { params }) {
  await dbConnect()
  const { id } = await params
  await Quotation.findByIdAndDelete(id)
  return NextResponse.json({ success: true })
}

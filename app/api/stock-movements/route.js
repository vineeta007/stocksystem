import { NextResponse } from 'next/server'
import dbConnect from '@/lib/dbConnect'
import StockMovement from '@/models/StockMovement'

export async function GET() {
  try {
    await dbConnect()
    const data = await StockMovement.find({}).sort({ date: -1, createdAt: -1 }).lean()
    return NextResponse.json({ success: true, data })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}

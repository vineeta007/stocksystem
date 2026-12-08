import { NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Product from '@/models/Product';
import StockMovement from '@/models/StockMovement';

export async function GET(request, context) {
  try {
    await dbConnect();
    const { id } = await context.params;
    const product = await Product.findById(id).lean();
    if (!product) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: product });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PATCH(request, context) {
  try {
    await dbConnect();
    const { id } = await context.params;
    const body = await request.json();

    const product = await Product.findById(id);
    if (!product) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });

    const before = Number(product.quantity) || 0;
    const fields = ['name', 'category', 'minStock', 'price', 'sku', 'unit', 'supplier', 'description', 'tipeItem', 'lokasiGudang', 'bisaDiklaim'];
    for (const key of fields) {
      if (body[key] !== undefined) product[key] = body[key];
    }
    if (body.quantity !== undefined) product.quantity = Number(body.quantity) || 0;

    await product.save();

    if (body.quantity !== undefined && product.quantity !== before) {
      const delta = product.quantity - before;
      await StockMovement.create({
        productId: product._id,
        productName: product.name,
        type: 'ADJUST',
        quantity: Math.abs(delta),
        before,
        after: product.quantity,
        refType: 'manual',
        note: `Manual stock ${delta > 0 ? 'increase' : 'decrease'}`,
      });
    }

    return NextResponse.json({ success: true, data: product });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    await dbConnect();
    const { id } = await context.params;
    await Product.findByIdAndUpdate(id, { $set: { isActive: false } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
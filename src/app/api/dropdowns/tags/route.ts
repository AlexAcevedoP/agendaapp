import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET() {
  try {
    const pool = getDbPool();

    const query = `
      SELECT id, c_label, c_value
      FROM app_fd_dropdowns
      WHERE c_grouping = 'tag_service_type'
      ORDER BY c_label ASC
    `;

    const [rows] = await pool.query(query);
    const tagsArray = rows as any[];

    const tags = tagsArray.map(tag => ({
      id: tag.id,
      label: tag.c_label,
      value: tag.c_value
    }));

    return NextResponse.json({ tags });
  } catch (err: any) {
    console.error("/api/dropdowns/tags error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}

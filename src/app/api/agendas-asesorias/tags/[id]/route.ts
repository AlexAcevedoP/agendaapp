import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotId } = await params;
    const body = await req.json();
    const { tags } = body;

    if (!Array.isArray(tags)) {
      return NextResponse.json(
        { error: true, message: "Tags must be an array" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const tagsString = tags.join(';');

    const query = `
      UPDATE app_fd_sol_cot_service
      SET c_service_tags = ?
      WHERE id = ?
    `;

    await pool.query(query, [tagsString, cotId]);

    return NextResponse.json({ 
      success: true, 
      message: "Tags updated successfully",
      tags: tagsString
    });
  } catch (err: any) {
    console.error("/api/agendas-asesorias/tags/[id] error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import db from "@/server/db";
import { requireAdmin } from "@/server/auth/requireAdmin";
import { dateRangeWhere } from "@/server/calls/aggregateMetrics";
import { CAMPAIGN_SOFTWARE, normalizeCampaign } from "@/lib/campaigns";

function parsePositiveInt(value, fallback) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) return fallback;
  return n;
}

function parseDateOnly(value) {
  if (!value || typeof value !== "string") return null;
  const v = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  return v;
}

function softwareUpdateAction(type) {
  if (type === "created") return "lead_created";
  if (type === "note_edit") return "lead_note_edit";
  if (type === "comment") return "lead_comment";
  if (type === "appointment") return "software_lead_appointment";
  return "lead_updated";
}

/** Software lead activity this user wrote in the range. Admin only. */
export async function GET(req, { params }) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const target = await db.User.findByPk(id, {
    attributes: ["id", "campaign"],
  });
  if (!target) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (normalizeCampaign(target.campaign) !== CAMPAIGN_SOFTWARE) {
    return NextResponse.json({ updates: [] });
  }

  const { searchParams } = new URL(req.url);
  const pageSize = Math.min(parsePositiveInt(searchParams.get("pageSize"), 100), 100);
  const fromDate = parseDateOnly(searchParams.get("fromDate"));
  const toDate = parseDateOnly(searchParams.get("toDate"));
  if (!fromDate || !toDate) {
    return NextResponse.json({ error: "fromDate and toDate are required" }, { status: 400 });
  }
  if (fromDate > toDate) {
    return NextResponse.json({ error: "fromDate must be before or equal to toDate" }, { status: 400 });
  }

  const rows = await db.SoftwareLeadUpdate.findAll({
    where: {
      userId: target.id,
      ...dateRangeWhere(fromDate, toDate),
    },
    include: [
      {
        model: db.SoftwareLead,
        as: "softwareLead",
        attributes: ["id", "fullName"],
        required: false,
      },
    ],
    order: [["createdAt", "DESC"]],
    limit: pageSize,
  });

  return NextResponse.json({
    updates: rows.map((row) => {
      const summary = row.body ? String(row.body) : null;
      return {
        id: row.id,
        softwareLeadId: row.softwareLeadId,
        type: row.type,
        action: softwareUpdateAction(row.type),
        body: summary,
        leadName: row.softwareLead?.fullName || null,
        createdAt: row.createdAt,
        metadata: {
          leadName: row.softwareLead?.fullName || null,
          summary: summary && summary.length > 200 ? `${summary.slice(0, 197)}…` : summary,
        },
      };
    }),
  });
}

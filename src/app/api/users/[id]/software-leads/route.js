import { NextResponse } from "next/server";
import { Op } from "sequelize";
import db from "@/server/db";
import { requireAdmin } from "@/server/auth/requireAdmin";
import { dateRangeWhere, dateRangeWhereOn } from "@/server/calls/aggregateMetrics";
import { serializeSoftwareLead, softwareLeadIncludes } from "@/server/softwareLeads/serialize";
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

function mergeSoftwareLeads(createdRows, updatedRows) {
  const createdIds = new Set();
  const updatedIds = new Set();
  const map = new Map();
  for (const row of createdRows) {
    if (!row?.id) continue;
    createdIds.add(row.id);
    if (!map.has(row.id)) map.set(row.id, row);
  }
  for (const row of updatedRows) {
    if (!row?.id) continue;
    updatedIds.add(row.id);
    if (!map.has(row.id)) map.set(row.id, row);
  }
  return [...map.values()]
    .map((lead) => ({
      ...lead,
      createdInRange: createdIds.has(lead.id),
      updatedInRange: updatedIds.has(lead.id),
    }))
    .sort((a, b) => {
      const at = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const bt = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return (Number.isNaN(bt) ? 0 : bt) - (Number.isNaN(at) ? 0 : at);
    });
}

/** Software leads this user created or edited in the range. Admin only. */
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
    return NextResponse.json({ leads: [], created: [], updated: [] });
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

  const createdRows = await db.SoftwareLead.findAll({
    where: {
      createdByUserId: target.id,
      ...dateRangeWhereOn("createdAt", fromDate, toDate),
    },
    include: softwareLeadIncludes,
    order: [["createdAt", "DESC"]],
    limit: pageSize,
  });

  const { fn, col } = db.sequelize;
  const updateRows = await db.SoftwareLeadUpdate.findAll({
    attributes: ["softwareLeadId", [fn("MAX", col("createdAt")), "lastUpdateAt"]],
    where: {
      userId: target.id,
      type: { [Op.ne]: "created" },
      ...dateRangeWhere(fromDate, toDate),
    },
    group: ["softwareLeadId"],
    order: [[fn("MAX", col("createdAt")), "DESC"]],
    limit: pageSize,
    raw: true,
    subQuery: false,
  });

  const updatedIds = updateRows
    .map((row) => Number(row.softwareLeadId))
    .filter((leadId) => Number.isInteger(leadId) && leadId > 0);

  const updatedLeadRows = updatedIds.length
    ? await db.SoftwareLead.findAll({
        where: { id: { [Op.in]: updatedIds } },
        include: softwareLeadIncludes,
      })
    : [];
  const updatedById = new Map(updatedLeadRows.map((lead) => [lead.id, lead]));
  const orderedUpdated = updatedIds.map((leadId) => updatedById.get(leadId)).filter(Boolean);

  const created = createdRows.map(serializeSoftwareLead);
  const updated = orderedUpdated.map(serializeSoftwareLead);

  return NextResponse.json({
    created,
    updated,
    leads: mergeSoftwareLeads(created, updated),
  });
}

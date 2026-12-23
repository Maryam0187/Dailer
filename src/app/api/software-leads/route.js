import { NextResponse } from "next/server";
import { Op } from "sequelize";
import db from "@/server/db";
import { getAuthedUser } from "@/server/auth/getAuthedUser";
import { canUseSoftwareLeads, softwareLeadListWhere } from "@/server/softwareLeads/access";
import { serializeSoftwareLead, softwareLeadIncludes } from "@/server/softwareLeads/serialize";
import {
  createSoftwareLeadUpdate,
  createdSoftwareLeadActivityBody,
} from "@/server/softwareLeads/softwareLeadUpdates";
import { dateRangeWhereOn } from "@/server/calls/aggregateMetrics";
import {
  parseSoftwareLeadSource,
  softwareLeadContactError,
} from "@/lib/softwareLeadSource";

function trimField(value, max) {
  if (value == null) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function parseDateOnly(value) {
  if (!value || typeof value !== "string") return null;
  const v = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  return v;
}

function andWhere(left, right) {
  const leftEmpty = !left || Object.keys(left).length === 0;
  const rightEmpty = !right || Object.keys(right).length === 0;
  if (leftEmpty) return rightEmpty ? {} : right;
  if (rightEmpty) return left;
  return { [Op.and]: [left, right] };
}

function parseAppointment(body) {
  const raw = body?.leadAppointmentAt;
  if (raw == null || String(raw).trim() === "") return { at: null, note: null };
  const at = new Date(raw);
  if (Number.isNaN(at.getTime())) return { error: "Invalid appointment time" };
  return { at, note: trimField(body?.leadAppointmentNote, 65535) };
}

export async function GET(req) {
  const authedUser = await getAuthedUser();
  if (!authedUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canUseSoftwareLeads(authedUser)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize")) || 50));
  const q = String(searchParams.get("q") || "").trim();
  const accessWhere = softwareLeadListWhere(authedUser);
  let where = accessWhere;
  if (q) {
    const like = { [Op.like]: `%${q}%` };
    const searchWhere = {
      [Op.or]: [{ fullName: like }, { phone: like }, { company: like }, { email: like }],
    };
    where = authedUser.role === "admin" ? searchWhere : { [Op.and]: [accessWhere, searchWhere] };
  }

  const fromDate = parseDateOnly(searchParams.get("fromDate"));
  const toDate = parseDateOnly(searchParams.get("toDate"));
  if ((fromDate && !toDate) || (!fromDate && toDate)) {
    return NextResponse.json({ error: "fromDate and toDate must both be provided" }, { status: 400 });
  }
  if (fromDate && toDate && fromDate > toDate) {
    return NextResponse.json({ error: "fromDate must be before or equal to toDate" }, { status: 400 });
  }
  if (fromDate && toDate) {
    where = andWhere(where, dateRangeWhereOn("createdAt", fromDate, toDate));
  }

  const { rows, count } = await db.SoftwareLead.findAndCountAll({
    where,
    include: softwareLeadIncludes,
    order: [["createdAt", "DESC"]],
    offset: (page - 1) * pageSize,
    limit: pageSize,
    distinct: true,
  });

  return NextResponse.json({
    leads: rows.map(serializeSoftwareLead),
    pagination: {
      page,
      pageSize,
      total: count,
      totalPages: Math.max(1, Math.ceil(count / pageSize)),
    },
  });
}

export async function POST(req) {
  const authedUser = await getAuthedUser();
  if (!authedUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canUseSoftwareLeads(authedUser)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const fullName = trimField(body?.fullName, 128);
  const phone = trimField(body?.phone, 32);
  const email = trimField(body?.email, 255);
  const source = parseSoftwareLeadSource(body?.source);
  if (!fullName) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (!source) {
    return NextResponse.json({ error: "Source must be Email or Call" }, { status: 400 });
  }
  const contactError = softwareLeadContactError({ source, phone, email });
  if (contactError) {
    return NextResponse.json({ error: contactError }, { status: 400 });
  }
  const appointment = parseAppointment(body);
  if (appointment.error) {
    return NextResponse.json({ error: appointment.error }, { status: 400 });
  }

  const lead = await db.SoftwareLead.create({
    fullName,
    phone,
    email,
    source,
    company: trimField(body?.company, 255),
    city: trimField(body?.city, 128),
    state: trimField(body?.state, 32),
    zipCode: trimField(body?.zipCode, 16),
    notes: trimField(body?.notes, 65535),
    assignedUserId: authedUser.id,
    createdByUserId: authedUser.id,
    leadContactTag: appointment.at ? "appointment" : null,
    leadAppointmentAt: appointment.at,
    leadAppointmentNote: appointment.at ? appointment.note : null,
  });

  await createSoftwareLeadUpdate({
    softwareLeadId: lead.id,
    userId: authedUser.id,
    type: "created",
    body: createdSoftwareLeadActivityBody(lead.notes, lead.source),
  });

  const fresh = await db.SoftwareLead.findByPk(lead.id, { include: softwareLeadIncludes });
  return NextResponse.json({ lead: serializeSoftwareLead(fresh) }, { status: 201 });
}

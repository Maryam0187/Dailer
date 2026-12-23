import { NextResponse } from "next/server";
import db from "@/server/db";
import { getAuthedUser } from "@/server/auth/getAuthedUser";
import { canUseSoftwareLeads, softwareLeadListWhere } from "@/server/softwareLeads/access";
import { serializeSoftwareLead, softwareLeadIncludes } from "@/server/softwareLeads/serialize";
import {
  buildSoftwareLeadAppointmentActivityBody,
  buildSoftwareLeadEditActivityBody,
  buildSoftwareLeadNotesActivityBody,
  createSoftwareLeadUpdate,
} from "@/server/softwareLeads/softwareLeadUpdates";
import {
  normalizeSoftwareLeadSource,
  parseSoftwareLeadSource,
  softwareLeadContactError,
} from "@/lib/softwareLeadSource";

function trimField(value, max) {
  if (value == null) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

async function loadLead(user, id) {
  return db.SoftwareLead.findOne({
    where: { id, ...softwareLeadListWhere(user) },
    include: softwareLeadIncludes,
  });
}

export async function GET(_req, { params }) {
  const authedUser = await getAuthedUser();
  if (!authedUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canUseSoftwareLeads(authedUser)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const lead = await loadLead(authedUser, id);
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ lead: serializeSoftwareLead(lead) });
}

export async function PATCH(req, { params }) {
  const authedUser = await getAuthedUser();
  if (!authedUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canUseSoftwareLeads(authedUser)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const lead = await loadLead(authedUser, id);
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const updates = {};
  if (body?.fullName !== undefined) {
    const fullName = trimField(body.fullName, 128);
    if (!fullName) return NextResponse.json({ error: "Name is required" }, { status: 400 });
    updates.fullName = fullName;
  }
  if (body?.phone !== undefined) updates.phone = trimField(body.phone, 32);
  if (body?.email !== undefined) updates.email = trimField(body.email, 255);
  if (body?.company !== undefined) updates.company = trimField(body.company, 255);
  if (body?.notes !== undefined) updates.notes = trimField(body.notes, 65535);
  if (body?.source !== undefined) {
    const source = parseSoftwareLeadSource(body.source);
    if (!source) return NextResponse.json({ error: "Source must be Email or Call" }, { status: 400 });
    updates.source = source;
  }

  const nextSource = updates.source !== undefined ? updates.source : normalizeSoftwareLeadSource(lead.source);
  const nextPhone = updates.phone !== undefined ? updates.phone : lead.phone;
  const nextEmail = updates.email !== undefined ? updates.email : lead.email;
  if (
    body?.source !== undefined ||
    body?.phone !== undefined ||
    body?.email !== undefined ||
    body?.fullName !== undefined
  ) {
    const contactError = softwareLeadContactError({
      source: nextSource,
      phone: nextPhone,
      email: nextEmail,
    });
    if (contactError) return NextResponse.json({ error: contactError }, { status: 400 });
  }
  if (body?.leadAppointmentAt !== undefined) {
    const raw = body.leadAppointmentAt;
    if (raw == null || String(raw).trim() === "") {
      updates.leadAppointmentAt = null;
      updates.leadAppointmentNote = null;
      updates.leadContactTag = null;
    } else {
      const at = new Date(raw);
      if (Number.isNaN(at.getTime())) {
        return NextResponse.json({ error: "Invalid appointment time" }, { status: 400 });
      }
      updates.leadAppointmentAt = at;
      updates.leadAppointmentNote = trimField(body?.leadAppointmentNote, 65535);
      updates.leadContactTag = "appointment";
    }
  } else if (body?.leadAppointmentNote !== undefined && lead.leadAppointmentAt) {
    updates.leadAppointmentNote = trimField(body.leadAppointmentNote, 65535);
  }

  const activity = [];
  const editBody = buildSoftwareLeadEditActivityBody(lead, updates);
  if (editBody) activity.push({ type: "lead_edit", body: editBody });
  if ("notes" in updates) {
    const notesBody = buildSoftwareLeadNotesActivityBody(lead.notes, updates.notes);
    if (notesBody) activity.push({ type: "note_edit", body: notesBody });
  }
  const appointmentBody = buildSoftwareLeadAppointmentActivityBody(lead, updates);
  if (appointmentBody) activity.push({ type: "appointment", body: appointmentBody });

  if (Object.keys(updates).length) await lead.update(updates);
  for (const entry of activity) {
    await createSoftwareLeadUpdate({
      softwareLeadId: id,
      userId: authedUser.id,
      type: entry.type,
      body: entry.body,
    });
  }
  const fresh = await loadLead(authedUser, id);
  return NextResponse.json({ lead: serializeSoftwareLead(fresh) });
}

import db from "@/server/db";
import { buildTextActivityDiff } from "@/server/leads/buildTextActivityDiff";
import { softwareLeadSourceLabel } from "@/lib/softwareLeadSource";

const EDIT_FIELD_LABELS = {
  fullName: "Name",
  phone: "Phone",
  company: "Company",
  email: "Email",
  source: "Source",
};

function displayValue(value, key) {
  if (value == null || value === "") return "(empty)";
  if (key === "source") return softwareLeadSourceLabel(value);
  return String(value);
}

function formatAppointmentWhen(value) {
  if (!value) return "(none)";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function appointmentTimesEqual(left, right) {
  const l = left ? new Date(left).getTime() : null;
  const r = right ? new Date(right).getTime() : null;
  return l === r;
}

export function serializeSoftwareLeadUpdate(row) {
  return {
    id: row.id,
    softwareLeadId: row.softwareLeadId,
    userId: row.userId,
    username: row.author?.username || null,
    authorRole: row.author?.role || null,
    type: row.type,
    body: row.body || null,
    createdAt: row.createdAt,
  };
}

export async function createSoftwareLeadUpdate({ softwareLeadId, userId, type, body }) {
  return db.SoftwareLeadUpdate.create({
    softwareLeadId,
    userId,
    type,
    body: body || null,
  });
}

export async function fetchSoftwareLeadUpdates(softwareLeadId) {
  const rows = await db.SoftwareLeadUpdate.findAll({
    where: { softwareLeadId },
    order: [["createdAt", "DESC"]],
    include: [{ model: db.User, as: "author", attributes: ["id", "username", "role"], required: false }],
  });
  return rows.map(serializeSoftwareLeadUpdate);
}

export function createdSoftwareLeadActivityBody(notes, source) {
  const trimmed = notes == null ? "" : String(notes).trim();
  const sourceLabel = softwareLeadSourceLabel(source);
  const created = sourceLabel && sourceLabel !== "—" ? `Lead created (${sourceLabel})` : "Lead created";
  return trimmed ? `${created}\nInitial notes: ${trimmed}` : created;
}

export function buildSoftwareLeadEditActivityBody(lead, update) {
  const lines = [];
  for (const key of Object.keys(EDIT_FIELD_LABELS)) {
    if (!(key in update)) continue;
    const previous = lead[key] ?? null;
    const next = update[key] ?? null;
    if (String(previous ?? "") === String(next ?? "")) continue;
    lines.push(`${EDIT_FIELD_LABELS[key]}: ${displayValue(previous, key)} → ${displayValue(next, key)}`);
  }
  return lines.length > 0 ? lines.join("\n") : null;
}

export function buildSoftwareLeadNotesActivityBody(previous, next) {
  const prevNotes = previous || "";
  const nextNotes = next || "";
  if (prevNotes === nextNotes) return null;
  return buildTextActivityDiff(prevNotes, nextNotes, { clearedLabel: "(cleared notes)" });
}

export function buildSoftwareLeadAppointmentActivityBody(lead, update) {
  const lines = [];
  if ("leadAppointmentAt" in update && !appointmentTimesEqual(lead.leadAppointmentAt, update.leadAppointmentAt)) {
    lines.push(
      `Appointment: ${formatAppointmentWhen(lead.leadAppointmentAt)} → ${formatAppointmentWhen(update.leadAppointmentAt)}`,
    );
  }
  if ("leadAppointmentNote" in update) {
    const previous = lead.leadAppointmentNote ?? null;
    const next = update.leadAppointmentNote ?? null;
    if (String(previous ?? "") !== String(next ?? "")) {
      lines.push(`Appointment note: ${displayValue(previous)} → ${displayValue(next)}`);
    }
  }
  return lines.length > 0 ? lines.join("\n") : null;
}

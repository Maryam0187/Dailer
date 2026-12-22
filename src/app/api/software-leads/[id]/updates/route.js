import { NextResponse } from "next/server";
import db from "@/server/db";
import { getAuthedUser } from "@/server/auth/getAuthedUser";
import { canUseSoftwareLeads, softwareLeadListWhere } from "@/server/softwareLeads/access";
import {
  createSoftwareLeadUpdate,
  fetchSoftwareLeadUpdates,
} from "@/server/softwareLeads/softwareLeadUpdates";

async function loadLead(user, id) {
  return db.SoftwareLead.findOne({
    where: { id, ...softwareLeadListWhere(user) },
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
  const updates = await fetchSoftwareLeadUpdates(id);
  return NextResponse.json({ updates });
}

export async function POST(req, { params }) {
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
  const comment = String(body?.comment || body?.body || "").trim();
  if (!comment) {
    return NextResponse.json({ error: "Comment is required" }, { status: 400 });
  }

  const update = await createSoftwareLeadUpdate({
    softwareLeadId: id,
    userId: authedUser.id,
    type: "comment",
    body: comment.slice(0, 65535),
  });

  const updates = await fetchSoftwareLeadUpdates(id);
  const created = updates.find((row) => row.id === update.id) || updates[0];
  return NextResponse.json({ ok: true, update: created, updates }, { status: 201 });
}

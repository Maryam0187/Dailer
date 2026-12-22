import { NextResponse } from "next/server";
import db from "@/server/db";
import { requireSalesBotTrainer } from "@/server/auth/requireSalesBotTrainer";
import {
  beginSalesBotSpeech,
  getOpenAiApiKey,
  SALES_BOT_LABEL,
  waitForSalesBotSession,
} from "@/server/calls/salesBot";
import {
  addSpeakingSalesBot,
  findLabeledParticipant,
  removeLabeledParticipant,
  setLabeledParticipantMuted,
} from "@/server/calls/salesBotJoin";
import { getRequestBaseUrlFromRequest } from "@/server/calls/conferenceVoice";
import { upgradeCallToConference, waitForInProgressConference } from "@/server/calls/upgradeToConference";
import { getTwilioContextForUserId } from "@/server/twilio/callOwnerTwilio";

export const runtime = "nodejs";

const RINGING_CUSTOMER = new Set(["queued", "ringing", "initiated"]);
const TERMINAL = new Set(["completed", "failed", "busy", "no-answer", "canceled", "cancelled"]);

function waiting(body) {
  return NextResponse.json({ waiting: true, retryable: true, ...body }, { status: 200 });
}

async function fetchCustomerStatus(call) {
  const sid = String(call?.customerCallSid || "").trim();
  if (!sid) return null;
  try {
    const { client } = await getTwilioContextForUserId(call.userId);
    const remote = await client.calls(sid).fetch();
    return String(remote?.status || "").toLowerCase() || null;
  } catch {
    return null;
  }
}

/**
 * Easy flow, AMD skipped:
 * softphone connects → customer is dialed → when the line is live, bot joins and speaks.
 */
export async function POST(req) {
  const { authedUser, errorResponse } = await requireSalesBotTrainer();
  if (errorResponse) return errorResponse;

  if (!getOpenAiApiKey()) {
    return NextResponse.json(
      { error: "Sales bot is not configured (missing OPENAI_API_KEY)." },
      { status: 503 },
    );
  }

  const body = await req.json().catch(() => null);
  if (String(body?.intent || "").trim() !== "sales_bot") {
    return NextResponse.json({ error: "intent must be sales_bot" }, { status: 400 });
  }
  const callId = Number(body?.callId);
  if (!Number.isInteger(callId) || callId <= 0) {
    return NextResponse.json({ error: "callId must be a positive integer" }, { status: 400 });
  }

  const origin = getRequestBaseUrlFromRequest(req);
  if (!origin) {
    return NextResponse.json(
      { error: "Could not determine public app URL for the sales bot." },
      { status: 500 },
    );
  }

  const call = await db.CallLog.findOne({
    where: { id: callId },
    attributes: ["id", "userId", "status", "twilioSid", "customerCallSid", "conferenceName"],
  });
  if (!call) return NextResponse.json({ error: "Call not found" }, { status: 404 });
  if (call.userId !== authedUser.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const status = String(call.status || "").toLowerCase();
  if (TERMINAL.has(status)) {
    return NextResponse.json({
      stop: true,
      error: "Call ended.",
      phase: "ended",
      retryable: false,
    });
  }

  const customerStatus = (await fetchCustomerStatus(call)) || null;
  const liveCustomer = customerStatus === "in-progress" || customerStatus === "answered";

  if (!String(call.customerCallSid || "").trim() || !customerStatus || RINGING_CUSTOMER.has(customerStatus)) {
    return waiting({
      error: "Customer is ringing. The bot joins when they answer.",
      phase: "ringing",
      botAttached: false,
      speaking: false,
      customerStatus,
    });
  }

  if (TERMINAL.has(customerStatus)) {
    return NextResponse.json({
      stop: true,
      error: customerStatus === "no-answer" ? "No answer." : "Call ended.",
      phase: "ended",
      retryable: false,
    });
  }

  if (!liveCustomer) {
    return waiting({
      error: "Waiting for the customer to answer.",
      phase: "ringing",
      botAttached: false,
      speaking: false,
      customerStatus,
    });
  }

  try {
    const upgraded = await upgradeCallToConference({ req, authedUser, callId });
    if (!upgraded.ok) {
      const err = String(upgraded.error || "");
      const stillRinging =
        /still ringing|not on the line yet|not live yet/i.test(err) ||
        /customer=ringing|customer=queued|customer=initiated/i.test(String(upgraded.twilioHint || ""));
      return waiting({
        error: upgraded.error || "Connecting the bot…",
        phase: stillRinging ? "ringing" : "connecting",
        twilioHint: upgraded.twilioHint,
      });
    }

    const conferenceName = String(upgraded.conferenceName || call.conferenceName || "").trim();
    const { client } = await getTwilioContextForUserId(call.userId);
    const conference = await waitForInProgressConference(client, conferenceName);
    if (!conference?.sid) {
      return waiting({
        error: "Customer answered. Opening the room for the bot…",
        phase: "connecting",
        conferenceName,
      });
    }

    let bot = await findLabeledParticipant(client, conference.sid, SALES_BOT_LABEL);
    if (!bot?.callSid) {
      await removeLabeledParticipant(client, conference.sid, SALES_BOT_LABEL).catch(() => {});
      await addSpeakingSalesBot({
        client,
        conferenceSid: conference.sid,
        origin,
        callId,
      });
      bot = await findLabeledParticipant(client, conference.sid, SALES_BOT_LABEL);
    }

    const session = await waitForSalesBotSession(callId, 8000);
    if (!session?.beginSpeaking) {
      return waiting({
        error: "Customer answered. Connecting the bot…",
        phase: "connecting",
        botAttached: Boolean(bot?.callSid),
        speaking: false,
        conferenceName,
      });
    }

    await setLabeledParticipantMuted(client, conference.sid, SALES_BOT_LABEL, false).catch(() => {});
    const spoken = await beginSalesBotSpeech({ callId });
    if (!spoken?.ok) {
      return waiting({
        error: spoken?.error || "Customer answered. The bot is about to speak…",
        phase: "connecting",
        botAttached: true,
        speaking: false,
        conferenceName,
      });
    }

    await call.update({ callKind: "sales_bot", dialMode: "sales_bot" }).catch(() => {});
    return NextResponse.json({
      ok: true,
      attached: true,
      botAttached: true,
      speaking: true,
      phase: "live",
      conferenceName,
      callMode: "conference",
    });
  } catch (err) {
    console.error("[sales-bot] attach failed:", err?.message || err);
    return NextResponse.json(
      { error: err?.message || "Failed to attach sales bot" },
      { status: 502 },
    );
  }
}

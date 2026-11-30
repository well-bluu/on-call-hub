import { createClient } from "npm:@supabase/supabase-js@2.116.0";
import nodemailer from "npm:nodemailer@10.6.1";

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

Deno.serve(async (request) => {
  const secret = Deno.env.get("WEBHOOK_SECRET");
  if (!secret || request.headers.get("x-webhook-secret") !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }

  let shiftId: string | undefined;
  try {
    const { record } = await request.json();
    if (record?.kind !== "shift_offer") return new Response("OK");
    shiftId = record.shift_id;

    const admin = createClient(requiredEnv("SUPABASE_URL"), requiredEnv("SUPABASE_SERVICE_ROLE_KEY"));
    const { data: profile, error } = await admin.from("profiles")
      .select("account_status").eq("id", record.recipient_id).maybeSingle();
    if (error) throw new Error("Profile lookup failed");
    if (profile?.account_status !== "active") return new Response("OK");

    const { data: { user }, error: authError } = await admin.auth.admin.getUserById(record.recipient_id);
    if (authError || !user?.email) throw new Error("Worker email lookup failed");

    const from = requiredEnv("GMAIL_USER");
    const link = new URL("/my_shift", requiredEnv("APP_URL")).href;
    const transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: from, pass: requiredEnv("GMAIL_APP_PASSWORD") },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
    const expiry = "This offer expires in 1 hour.";
    await transport.sendMail({
      from: { name: "On Call Hub", address: from },
      to: { name: "", address: user.email },
      subject: record.title,
      text: `${record.body}\n\n${expiry}\n\nMy Shifts: ${link}`,
      html: `<p>${escapeHtml(record.body)}</p><p>${expiry}</p><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 20px;background:#0050d3;color:#fff;border-radius:6px;text-decoration:none">My Shifts</a>`,
    });
  } catch (error) {
    // SMTP errors can contain recipient details. Log the code when available.
    const reason = error instanceof Error && "code" in error ? error.code
      : error instanceof Error ? error.message : "Unexpected error";
    console.error("Shift offer email failed", shiftId, reason);
  }
  return new Response("OK");
});

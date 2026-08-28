import { NextResponse } from "next/server";
import { Resend } from "resend";

export async function POST(req: Request) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    // Fallback recipient since no auth system exists yet. Once auth exists, use logged-in user's email.
    const toEmail = process.env.RESEND_TO_EMAIL || process.env.FALLBACK_EMAIL;

    if (!apiKey || !toEmail) {
      console.warn("RESEND_API_KEY or FALLBACK_EMAIL not set. Skipping email.");
      return NextResponse.json({ success: false, error: "Missing config" }, { status: 500 });
    }

    const resend = new Resend(apiKey);
    const body = await req.json();
    const { module_id, metric_key, value, threshold, message, timestamp } = body;

    const { data, error } = await resend.emails.send({
      from: "Nodeframe Alerts <onboarding@resend.dev>",
      to: [toEmail],
      subject: `CRITICAL ALERT: ${metric_key} on ${module_id}`,
      text: `Critical Alert Triggered!\n\nModule: ${module_id}\nMetric: ${metric_key}\nValue: ${value}\nThreshold Crossed: ${threshold || 'N/A'}\nMessage: ${message}\nTime: ${timestamp}\n\nPlease check the dashboard immediately.`,
    });

    if (error) {
      return NextResponse.json({ success: false, error }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 });
  }
}

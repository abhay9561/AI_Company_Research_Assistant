import { NextRequest, NextResponse } from 'next/server';
import { sendReportToDiscord } from '@/lib/discord';
import type { DiscordRequestBody } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as DiscordRequestBody;

    if (!body.botToken || !body.channelId) {
      return NextResponse.json(
        { error: 'Discord Bot Token and Channel ID are required. Save them in Discord Settings first.' },
        { status: 400 }
      );
    }
    if (!body.pdfBase64) {
      return NextResponse.json({ error: 'No PDF report to send yet — generate a report first.' }, { status: 400 });
    }

    const result = await sendReportToDiscord(body);
    if (!result.ok) {
      return NextResponse.json(
        { error: `Discord API rejected the request (${result.status}): ${result.detail.slice(0, 300)}` },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to send report to Discord.' }, { status: 500 });
  }
}

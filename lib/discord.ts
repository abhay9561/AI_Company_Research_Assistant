import type { DiscordRequestBody } from './types';

// Sends the report + PDF to a Discord channel via the bot HTTP API.
// Has to be multipart/form-data since we're attaching a file.
export async function sendReportToDiscord(body: DiscordRequestBody): Promise<{ ok: boolean; status: number; detail: string }> {
  const { botToken, channelId, applicantName, applicantEmail, companyName, companyWebsite, pdfBase64 } = body;

  if (!botToken || !channelId) {
    throw new Error('Discord Bot Token and Channel ID are required.');
  }

  const embed = {
    title: `New Company Research Report — ${companyName}`,
    color: 0x2fbfa3,
    fields: [
      { name: 'Applicant', value: applicantName || 'Unknown', inline: true },
      { name: 'Email', value: applicantEmail || 'Unknown', inline: true },
      { name: 'Company', value: companyName || 'Unknown', inline: false },
      { name: 'Website', value: companyWebsite || 'Unknown', inline: false },
    ],
    timestamp: new Date().toISOString(),
  };

  const payload = {
    embeds: [embed],
  };

  const pdfBuffer = Buffer.from(pdfBase64, 'base64');
  const fileName = `${(companyName || 'company').replace(/[^a-z0-9-_]+/gi, '_')}_report.pdf`;

  const form = new FormData();
  form.append('payload_json', JSON.stringify(payload));
  form.append(
    'files[0]',
    new Blob([pdfBuffer], { type: 'application/pdf' }),
    fileName
  );

  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bot ${botToken}`,
    },
    body: form,
    signal: AbortSignal.timeout(15_000),
  });

  const detail = await res.text().catch(() => '');
  return { ok: res.ok, status: res.status, detail };
}

import { NextRequest, NextResponse } from 'next/server';
import { generatePdfReport } from '@/lib/pdf-generator';
import type { CompanyReport } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const report = (await req.json()) as CompanyReport;
    if (!report?.companyName) {
      return NextResponse.json({ error: 'A valid company report is required.' }, { status: 400 });
    }

    const pdfBytes = await generatePdfReport(report);
    const fileName = `${report.companyName.replace(/[^a-z0-9-_]+/gi, '_')}_report.pdf`;

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to generate PDF.' }, { status: 500 });
  }
}

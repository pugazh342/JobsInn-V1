type SendEmailInput = {
  toEmail: string;
  toName?: string;
  subject: string;
  html: string;
  text: string;
};

function getSender() {
  return {
    email: process.env.MAIL_FROM_EMAIL || 'no-reply@vardhakah.com',
    name: process.env.MAIL_FROM_NAME || 'JobsIn by Vardhakah',
  };
}

export async function sendTransactionalEmail(input: SendEmailInput): Promise<{ skipped: boolean }> {
  const apiKey = process.env.BREVO_API_KEY;
  const isProd = process.env.NODE_ENV === 'production';

  if (!apiKey) {
    if (isProd) {
      throw new Error('BREVO_API_KEY is not configured');
    }
    console.info('[mail] Brevo email skipped (dev fallback, BREVO_API_KEY missing).', {
      to: input.toEmail,
      subject: input.subject,
    });
    return { skipped: true };
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': apiKey,
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: getSender(),
      to: [{ email: input.toEmail, ...(input.toName ? { name: input.toName } : {}) }],
      subject: input.subject,
      htmlContent: input.html,
      textContent: input.text,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Brevo send failed (${response.status}): ${body.slice(0, 200)}`);
  }

  return { skipped: false };
}

export async function sendOtpVerificationEmail(params: {
  toEmail: string;
  toName?: string;
  code: string;
  expiresMinutes?: number;
}): Promise<{ skipped: boolean }> {
  const minutes = params.expiresMinutes ?? 10;
  const subject = 'Your JobsIn verification code';
  const text = [
    `Your JobsIn verification code is: ${params.code}`,
    '',
    `This code expires in ${minutes} minutes.`,
    'If you did not request this code, you can ignore this email.',
    '',
    'JobsIn by Vardhakah Technologies Private Limited',
  ].join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a;max-width:560px;margin:0 auto;padding:24px">
      <h2 style="margin:0 0 12px;color:#071739;">Verify your JobsIn account</h2>
      <p>Use this 6-digit verification code to confirm your email address:</p>
      <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:20px 0;color:#0066FF;">${params.code}</p>
      <p>This code expires in <strong>${minutes} minutes</strong>.</p>
      <p style="color:#475569;font-size:13px;">If you did not request this code, you can ignore this email.</p>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
      <p style="color:#64748b;font-size:12px;">JobsIn by Vardhakah Technologies Private Limited</p>
    </div>
  `.trim();

  return sendTransactionalEmail({ toEmail: params.toEmail, toName: params.toName, subject, html, text });
}

export async function sendAccountActivatedEmail(params: {
  toEmail: string;
  toName?: string;
  role?: string;
}): Promise<{ skipped: boolean }> {
  const subject = 'Your JobsIn account is activated';
  const roleLabel = params.role ? params.role.replace('_', ' ') : 'user';
  const text = [
    'Your JobsIn account is now verified and activated.',
    '',
    `Account role: ${roleLabel}`,
    'You can now use JobsIn features that require a verified email.',
    '',
    'JobsIn by Vardhakah Technologies Private Limited',
  ].join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a;max-width:560px;margin:0 auto;padding:24px">
      <h2 style="margin:0 0 12px;color:#071739;">Account activated</h2>
      <p>Your JobsIn account is now verified and activated.</p>
      <p><strong>Account role:</strong> ${roleLabel}</p>
      <p>You can now use JobsIn features that require a verified email.</p>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
      <p style="color:#64748b;font-size:12px;">JobsIn by Vardhakah Technologies Private Limited</p>
    </div>
  `.trim();

  return sendTransactionalEmail({ toEmail: params.toEmail, toName: params.toName, subject, html, text });
}

export async function sendCompanyVerificationStatusEmail(params: {
  toEmail: string;
  toName?: string;
  companyName: string;
  status: 'verified' | 'rejected';
  note?: string;
}): Promise<{ skipped: boolean }> {
  const approved = params.status === 'verified';
  const subject = approved
    ? `Your company is verified on JobsIn`
    : `Your company verification update on JobsIn`;
  const text = [
    `Company: ${params.companyName}`,
    `Status: ${params.status}`,
    params.note ? `Note: ${params.note}` : '',
    '',
    approved
      ? 'Your company is verified. You can now send structured pitches on JobsIn.'
      : 'Your company verification was not approved. Please review the note and contact support if needed.',
    '',
    'JobsIn by Vardhakah Technologies Private Limited',
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a;max-width:560px;margin:0 auto;padding:24px">
      <h2 style="margin:0 0 12px;color:#071739;">Company verification update</h2>
      <p><strong>Company:</strong> ${params.companyName}</p>
      <p><strong>Status:</strong> ${params.status}</p>
      ${params.note ? `<p><strong>Note:</strong> ${params.note}</p>` : ''}
      <p>${approved ? 'Your company is verified. You can now send structured pitches on JobsIn.' : 'Your company verification was not approved. Please review the note and contact support if needed.'}</p>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
      <p style="color:#64748b;font-size:12px;">JobsIn by Vardhakah Technologies Private Limited</p>
    </div>
  `.trim();

  return sendTransactionalEmail({ toEmail: params.toEmail, toName: params.toName, subject, html, text });
}

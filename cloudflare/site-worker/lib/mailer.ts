import type { WorkerEnv } from './env.ts';
import type { ContactMessage, QuoteRequest } from './types.ts';

export function getRecipientEmail(env: WorkerEnv): string {
  return (env.QUOTE_RECIPIENT_EMAIL || 'commercial4ever@gmail.com').trim();
}

export function getHttpMailerDriver(env: WorkerEnv): 'resend-http' | 'brevo-http' | 'none' {
  if ((env.RESEND_API_KEY || '').trim()) return 'resend-http';
  if ((env.BREVO_API_KEY || '').trim()) return 'brevo-http';
  return 'none';
}

export function isHttpMailerConfigured(env: WorkerEnv): boolean {
  return getHttpMailerDriver(env) !== 'none';
}

async function sendViaHttpProvider(
  env: WorkerEnv,
  params: {
    to: string;
    replyTo: string;
    subject: string;
    text: string;
  },
): Promise<{ sent: boolean; note: string }> {
  const from = (env.EMAIL_FROM || '4EVER Madagascar <noreply@4ever-madagascar.mg>').trim();

  if (env.RESEND_API_KEY?.trim()) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.RESEND_API_KEY.trim()}`,
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        reply_to: params.replyTo,
        subject: params.subject,
        text: params.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => res.statusText);
      return {
        sent: false,
        note: `Échec envoi HTTP Resend (${res.status}) : ${body.slice(0, 140)}`,
      };
    }
    return {
      sent: true,
      note: `Demande transmise par e-mail (Resend HTTP) à ${params.to}.`,
    };
  }

  if (env.BREVO_API_KEY?.trim()) {
    const senderEmail = from.includes('<')
      ? from.slice(from.indexOf('<') + 1, from.indexOf('>')).trim()
      : from;
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.BREVO_API_KEY.trim(),
      },
      body: JSON.stringify({
        sender: { name: '4EVER Madagascar', email: senderEmail },
        to: [{ email: params.to }],
        replyTo: { email: params.replyTo },
        subject: params.subject,
        textContent: params.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => res.statusText);
      return {
        sent: false,
        note: `Échec envoi HTTP Brevo (${res.status}) : ${body.slice(0, 140)}`,
      };
    }
    return {
      sent: true,
      note: `Demande transmise par e-mail (Brevo HTTP) à ${params.to}.`,
    };
  }

  return {
    sent: false,
    note: "Service e-mail HTTP non configuré sur le Worker (RESEND_API_KEY ou BREVO_API_KEY). Utilisez l'envoi direct via votre messagerie.",
  };
}

export async function sendQuoteNotification(
  env: WorkerEnv,
  quote: QuoteRequest,
): Promise<{ sent: boolean; note: string }> {
  if (!isHttpMailerConfigured(env)) {
    return {
      sent: false,
      note: "Service e-mail HTTP non configuré sur le Worker. Utilisez l'envoi direct via votre messagerie.",
    };
  }

  try {
    const to = getRecipientEmail(env);
    const linesText =
      quote.products.length > 0
        ? quote.products
            .map((p) => `- ${p.code || 'Sans réf.'} | ${p.name} | Quantité : ${p.quantity}`)
            .join('\n')
        : 'Aucun article du catalogue sélectionné.';

    const body = [
      `Nouvelle demande de devis — ${quote.reference}`,
      `Date : ${new Date(quote.createdAt).toLocaleString('fr-FR')}`,
      '',
      '--- COORDONNÉES ---',
      `Nom et prénom : ${quote.fullName}`,
      `Entreprise / Organisation : ${quote.company || 'Non précisé'}`,
      `E-mail : ${quote.email}`,
      `Téléphone / WhatsApp : ${quote.phone}`,
      '',
      '--- PROJET ---',
      `Service ou catégorie : ${quote.serviceOrCategory || 'Non précisé'}`,
      `Dimensions : ${quote.dimensions || 'Non précisées'}`,
      `Matière souhaitée : ${quote.desiredMaterial || 'Non précisée'}`,
      `Type de personnalisation : ${quote.customizationType || 'Non précisé'}`,
      `Date souhaitée : ${quote.desiredDate || 'Non précisée'}`,
      '',
      '--- ARTICLES SÉLECTIONNÉS ---',
      linesText,
      '',
      '--- DESCRIPTION DU PROJET ---',
      quote.description || 'Aucune description complémentaire.',
    ].join('\n');

    return await sendViaHttpProvider(env, {
      to,
      replyTo: quote.email,
      subject: `[4EVER Devis ${quote.reference}] ${quote.fullName}${quote.company ? ` — ${quote.company}` : ''}`,
      text: body,
    });
  } catch (err) {
    return {
      sent: false,
      note: `Échec d'envoi e-mail HTTP (${err instanceof Error ? err.message : 'erreur réseau'}).`,
    };
  }
}

export async function sendContactNotification(
  env: WorkerEnv,
  contact: ContactMessage,
): Promise<{ sent: boolean; note: string }> {
  if (!isHttpMailerConfigured(env)) {
    return {
      sent: false,
      note: 'Service e-mail HTTP non configuré sur le Worker.',
    };
  }

  try {
    const to = getRecipientEmail(env);
    return await sendViaHttpProvider(env, {
      to,
      replyTo: contact.email,
      subject: `[4EVER Contact] ${contact.subject || 'Nouveau message'} — ${contact.fullName}`,
      text: [
        'Nouveau message depuis le site 4EVER Madagascar',
        `Nom : ${contact.fullName}`,
        `E-mail : ${contact.email}`,
        `Téléphone / WhatsApp : ${contact.phone || 'Non précisé'}`,
        '',
        contact.message,
      ].join('\n'),
    });
  } catch (err) {
    return {
      sent: false,
      note: err instanceof Error ? err.message : 'Erreur HTTP e-mail.',
    };
  }
}

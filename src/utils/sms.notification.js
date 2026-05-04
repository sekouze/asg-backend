// services/sms.service.js

// ─── Helper interne ──────────────────────────────────────────────────────────

async function sendSms(to, message) {
  const recipients = Array.isArray(to) ? to : [to];

  try {
    const response = await fetch(`${process.env.NIMBA_SMS_URL}`, {
      method:  "POST",
      headers: {
        "Authorization": `Basic ${process.env.NIMBA_SMS_TOKEN}`,
        "Content-Type":  "application/json"
      },
      body: JSON.stringify({
        sender_name: process.env.NIMBA_SMS_SENDER ?? "ASG",
        to:          recipients,
        message
      })
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`[SMS ERROR] to: ${recipients} | ${err}`);
    }
    console.log(`[SMS SENT] to: ${recipients} | message: "${message}"`);
  } catch (err) {
    // Ne jamais bloquer le flux principal
    console.error(`[SMS ERROR] ${err.message}`);
  }
}

// ─── 1. Nouvelle commande ────────────────────────────────────────────────────

export async function smsOrderCreated(order) {
  if (!order.client?.phone) return;
  await sendSms(
    order.client.phone,
    `Bonjour ${order.client.name}, votre commande #${order.id.slice(0, 8).toUpperCase()} de ${order.total.toLocaleString()} GNF a été enregistrée. Merci !`
  );
}

// ─── 2. Statut commande changé ───────────────────────────────────────────────

export async function smsOrderStatusChanged(order) {
  if (!order.client?.phone) return;

  const labels = {
    PAID:      "payée ✅",
    DELIVERED: "livrée 🚚",
    CANCELLED: "annulée ❌",
    PENDING:   "en attente ⏳"
  };

  await sendSms(
    order.client.phone,
    `Commande #${order.id.slice(0, 8).toUpperCase()} : statut mis à jour → ${labels[order.status] ?? order.status}.`
  );
}

// ─── 3. Commande annulée ─────────────────────────────────────────────────────

export async function smsOrderCancelled(order) {
  if (!order.client?.phone) return;
  await sendSms(
    order.client.phone,
    `Commande #${order.id.slice(0, 8).toUpperCase()} annulée. Contactez-nous pour plus d'infos.`
  );
}

// ─── 4. Paiement reçu ────────────────────────────────────────────────────────

export async function smsPaymentReceived(payment, order) {
  if (!order.client?.phone) return;
  const reste = payment.balance?.remaining ?? 0;
  await sendSms(
    order.client.phone,
    `Paiement de ${payment.amount.toLocaleString()} GNF reçu pour cmd #${order.id.slice(0, 8).toUpperCase()}. ${reste > 0 ? `Reste: ${reste.toLocaleString()} GNF.` : "Soldé ✅"}`
  );
}

// ─── 5. Crédit créé ──────────────────────────────────────────────────────────

export async function smsCreditCreated(credit) {
  if (!credit.client?.phone) return;
  const deadline = new Date(credit.limitedDate).toLocaleDateString("fr-FR");
  await sendSms(
    credit.client.phone,
    `Crédit de ${credit.amount.toLocaleString()} GNF accordé. À rembourser avant le ${deadline}.`
  );
}

// ─── 6. Crédit expiré bientôt ────────────────────────────────────────────────

export async function smsCreditExpiringSoon(credit, daysLeft) {
  if (!credit.client?.phone) return;
  const deadline = new Date(credit.limitedDate).toLocaleDateString("fr-FR");
  await sendSms(
    credit.client.phone,
    `⚠️ Votre crédit de ${credit.amount.toLocaleString()} GNF expire dans ${daysLeft}j (${deadline}). Merci de régulariser.`
  );
}

// ─── 7. Nouveau compte créé ──────────────────────────────────────────────────

export async function smsAccountCreated({ name, phone }) {
  if (!phone) return;
  await sendSms(
    phone,
    `Bienvenue ${name ?? ""} ! Votre compte a été créé avec succès.`
  );
}

// ─── 8. SMS marketing ────────────────────────────────────────────────────────

export async function sendMarketingSms(phones, message) {
  if (!phones || phones.length === 0) return;
  // Nimba accepte plusieurs numéros en une seule requête
  await sendSms(phones, message);
}
// services/notification.service.js
import nodemailer from "nodemailer";

// ─── Transporter ────────────────────────────────────────────────────────────

const transporter = nodemailer.createTransport({
  host:   process.env.EMAIL_HOST,
  port:   parseInt(process.env.EMAIL_PORT),
  secure: process.env.EMAIL_PORT === '465',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

const FROM = `"${process.env.EMAIL_FROM_NAME}" <${process.env.EMAIL_FROM}>`;

// ─── Helper interne ─────────────────────────────────────────────────────────

async function sendMail({ to, subject, html }) {
  try {
    await transporter.sendMail({ from: FROM, to, subject, html });
  } catch (err) {
    // On log sans bloquer le flux principal
    // console.log(err);
    console.error(`[MAIL ERROR] to: ${to} | subject: ${subject} | ${err.message}`);
  }
}

// ─── Templates HTML ────────────────────────────────────────────────────────

function baseTemplate(content) {
  return `
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8"/>
      <style>
        body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
        .wrapper { max-width: 600px; margin: 30px auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
        .header  { background: #1a1a2e; padding: 24px 32px; }
        .header h1 { color: #fff; margin: 0; font-size: 22px; }
        .body    { padding: 32px; color: #333; line-height: 1.6; }
        .body h2 { color: #1a1a2e; margin-top: 0; }
        .badge   { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 13px; font-weight: bold; }
        .badge.PENDING   { background: #fff3cd; color: #856404; }
        .badge.PAID      { background: #d4edda; color: #155724; }
        .badge.CANCELLED { background: #f8d7da; color: #721c24; }
        .badge.DELIVERED { background: #cce5ff; color: #004085; }
        .badge.ACTIVE    { background: #d4edda; color: #155724; }
        .badge.EXPIRED   { background: #f8d7da; color: #721c24; }
        table  { width: 100%; border-collapse: collapse; margin: 16px 0; }
        th, td { text-align: left; padding: 10px 12px; font-size: 14px; }
        th     { background: #f0f0f0; color: #555; }
        td     { border-bottom: 1px solid #eee; }
        .total { font-size: 16px; font-weight: bold; color: #1a1a2e; }
        .btn   { display: inline-block; margin-top: 20px; padding: 12px 24px; background: #1a1a2e; color: #fff; text-decoration: none; border-radius: 6px; font-size: 14px; }
        .footer { background: #f0f0f0; padding: 16px 32px; font-size: 12px; color: #999; text-align: center; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="header">
          <h1>${process.env.APP_NAME ?? "ASG"}</h1>
        </div>
        <div class="body">${content}</div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} ${process.env.APP_NAME ?? "ASG"} — Tous droits réservés
        </div>
      </div>
    </body>
    </html>
  `;
}

function orderItemsTable(items = []) {
  const rows = items.map(item => `
    <tr>
      <td>${item.product?.name ?? "Produit"}</td>
      <td>${item.quantity}</td>
      <td>${item.price.toLocaleString()} GNF</td>
      <td>${(item.price * item.quantity).toLocaleString()} GNF</td>
    </tr>
  `).join("");

  return `
    <table>
      <thead>
        <tr>
          <th>Produit</th><th>Qté</th><th>Prix unitaire</th><th>Sous-total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

// ─── 1. Nouvelle commande créée ──────────────────────────────────────────────

export async function notifyOrderCreated(order) {
  const itemsTable = orderItemsTable(order.items ?? []);

  // console.log('client email:', order.client?.email);

  // Email client
  if (order.client?.email) {
    await sendMail({
      to:      order.client.email,
      subject: `✅ Commande #${order.id.slice(0, 8).toUpperCase()} confirmée`,
      html: baseTemplate(`
        <h2>Bonjour ${order.client.name},</h2>
        <p>Votre commande a bien été enregistrée. Voici le récapitulatif :</p>
        ${itemsTable}
        <p class="total">Total : ${order.total.toLocaleString()} GNF</p>
        <p>Mode de règlement : <strong>${order.isCredit ? "Crédit" : "Paiement direct"}</strong></p>
      `)
    });
  }

  // Email admin
  if (process.env.ADMIN_EMAIL) {
    await sendMail({
      to:      process.env.ADMIN_EMAIL,
      subject: `🛒 Nouvelle commande de ${order.client?.name} — #${order.id.slice(0, 8).toUpperCase()}`,
      html: baseTemplate(`
        <h2>Nouvelle commande reçue</h2>
        <p><strong>Client :</strong> ${order.client?.name} (${order.client?.email ?? "sans email"})</p>
        <p><strong>Commande :</strong> #${order.id.slice(0, 8).toUpperCase()}</p>
        ${itemsTable}
        <p class="total">Total : ${order.total.toLocaleString()} GNF</p>
        <p><strong>Crédit :</strong> ${order.isCredit ? "Oui" : "Non"}</p>
      `)
    });
  }
}

// ─── 2. Statut commande changé ───────────────────────────────────────────────

export async function notifyOrderStatusChanged(order, oldStatus) {
  const statusLabels = {
    PENDING:   "En attente",
    PAID:      "Payée",
    CANCELLED: "Annulée",
    DELIVERED: "Livrée"
  };

  // console.log(await order);

  if (await order.client?.email) {
    await sendMail({
      to:      order.client.email,
      subject: `🔄 Mise à jour de votre commande #${order.id.slice(0, 8)}`,
      html: baseTemplate(`
        <h2>Bonjour ${order.client.name},</h2>
        <p>Le statut de votre commande <strong>#${order.id.slice(0, 8).toUpperCase()}</strong> a été mis à jour.</p>
        <table>
          <tr><th>Ancien statut</th><td><span class="badge ${oldStatus}">${statusLabels[oldStatus] ?? oldStatus}</span></td></tr>
          <tr><th>Nouveau statut</th><td><span class="badge ${order.status}">${statusLabels[order.status] ?? order.status}</span></td></tr>
          <tr><th>Total</th><td>${order.total.toLocaleString()} GNF</td></tr>
        </table>
      `)
    });
  }

  if (process.env.ADMIN_EMAIL) {
    await sendMail({
      to:      process.env.ADMIN_EMAIL,
      subject: `🔄 Commande #${order.id.slice(0, 8)} → ${statusLabels[order.status]}`,
      html: baseTemplate(`
        <h2>Changement de statut</h2>
        <p><strong>Client :</strong> ${order.client?.name}</p>
        <p><strong>Commande :</strong> #${order.id}</p>
        <p><strong>Ancien statut :</strong> <span class="badge ${oldStatus}">${statusLabels[oldStatus]}</span></p>
        <p><strong>Nouveau statut :</strong> <span class="badge ${order.status}">${statusLabels[order.status]}</span></p>
      `)
    });
  }
}

// ─── 3. Commande annulée ─────────────────────────────────────────────────────

export async function notifyOrderCancelled(order) {
  const itemsTable = orderItemsTable(order.items ?? []);

  if (order.client?.email) {
    await sendMail({
      to:      order.client.email,
      subject: `❌ Commande #${order.id.slice(0, 8).toUpperCase()} annulée`,
      html: baseTemplate(`
        <h2>Bonjour ${order.client.name},</h2>
        <p>Votre commande <strong>#${order.id.slice(0, 8).toUpperCase()}</strong> a été annulée.</p>
        ${itemsTable}
        <p class="total">Total annulé : ${order.total.toLocaleString()} GNF</p>
        <p>Si vous pensez qu'il s'agit d'une erreur, contactez-nous.</p>
      `)
    });
  }

  if (process.env.ADMIN_EMAIL) {
    await sendMail({
      to:      process.env.ADMIN_EMAIL,
      subject: `❌ Commande annulée — #${order.id.slice(0, 8).toUpperCase()}`,
      html: baseTemplate(`
        <h2>Commande annulée</h2>
        <p><strong>Client :</strong> ${order.client?.name}</p>
        <p><strong>Commande :</strong> #${order.id.slice(0, 8).toUpperCase()}</p>
        <p class="total">Total : ${order.total.toLocaleString()} GNF</p>
      `)
    });
  }
}

// ─── 4. Paiement reçu ────────────────────────────────────────────────────────

export async function notifyPaymentReceived(payment, order) {
  if (order.client?.email) {
    await sendMail({
      to:      order.client.email,
      subject: `💳 Paiement reçu — Commande #${order.id.slice(0, 8).toUpperCase()}`,
      html: baseTemplate(`
        <h2>Bonjour ${order.client.name},</h2>
        <p>Nous avons bien reçu votre paiement.</p>
        <table>
          <tr><th>Commande</th><td>#${order.id.slice(0, 8).toUpperCase()}</td></tr>
          <tr><th>Montant payé</th><td>${payment.amount.toLocaleString()} GNF</td></tr>
          <tr><th>Méthode</th><td>${payment.method}</td></tr>
          ${payment.reference ? `<tr><th>Référence</th><td>${payment.reference}</td></tr>` : ""}
        </table>
      `)
    });
  }

  if (process.env.ADMIN_EMAIL) {
    await sendMail({
      to:      process.env.ADMIN_EMAIL,
      subject: `💳 Paiement reçu de ${order.client?.name} — ${payment.amount.toLocaleString()} GNF`,
      html: baseTemplate(`
        <h2>Nouveau paiement</h2>
        <p><strong>Client :</strong> ${order.client?.name}</p>
        <p><strong>Commande :</strong> #${order.id.slice(0, 8).toUpperCase()}</p>
        <p><strong>Montant :</strong> ${payment.amount.toLocaleString()} GNF</p>
        <p><strong>Méthode :</strong> ${payment.method}</p>
      `)
    });
  }
}

// ─── 5. Crédit créé ──────────────────────────────────────────────────────────

export async function notifyCreditCreated(credit) {
  const deadline = new Date(credit.limitedDate).toLocaleDateString("fr-FR");

  if (credit.client?.email) {
    await sendMail({
      to:      credit.client.email,
      subject: `📋 Crédit accordé — ${credit.amount.toLocaleString()} GNF`,
      html: baseTemplate(`
        <h2>Bonjour ${credit.client.name},</h2>
        <p>Un crédit vous a été accordé pour votre commande.</p>
        <table>
          <tr><th>Montant du crédit</th><td>${credit.amount.toLocaleString()} GNF</td></tr>
          <tr><th>Date limite de remboursement</th><td>${deadline}</td></tr>
          <tr><th>Statut</th><td><span class="badge ACTIVE">Actif</span></td></tr>
        </table>
        <p>Merci de régler ce montant avant le <strong>${deadline}</strong>.</p>
      `)
    });
  }

  if (process.env.ADMIN_EMAIL) {
    await sendMail({
      to:      process.env.ADMIN_EMAIL,
      subject: `📋 Nouveau crédit — ${credit.client?.name} — ${credit.amount.toLocaleString()} GNF`,
      html: baseTemplate(`
        <h2>Nouveau crédit créé</h2>
        <p><strong>Client :</strong> ${credit.client?.name}</p>
        <p><strong>Montant :</strong> ${credit.amount.toLocaleString()} GNF</p>
        <p><strong>Date limite :</strong> ${deadline}</p>
      `)
    });
  }
}

// ─── 6. Crédit expiré bientôt ────────────────────────────────────────────────

export async function notifyCreditExpiringSoon(credit, daysLeft) {
  const deadline = new Date(credit.limitedDate).toLocaleDateString("fr-FR");

  if (credit.client?.email) {
    await sendMail({
      to:      credit.client.email,
      subject: `⚠️ Votre crédit expire dans ${daysLeft} jour(s)`,
      html: baseTemplate(`
        <h2>Bonjour ${credit.client.name},</h2>
        <p>Votre crédit de <strong>${credit.amount.toLocaleString()} GNF</strong> expire dans <strong>${daysLeft} jour(s)</strong>.</p>
        <table>
          <tr><th>Montant restant</th><td>${credit.amount.toLocaleString()} GNF</td></tr>
          <tr><th>Date limite</th><td>${deadline}</td></tr>
          <tr><th>Statut</th><td><span class="badge ACTIVE">Actif</span></td></tr>
        </table>
        <p>Merci de régulariser votre situation avant le <strong>${deadline}</strong> pour éviter tout blocage.</p>
      `)
    });
  }

  if (process.env.ADMIN_EMAIL) {
    await sendMail({
      to:      process.env.ADMIN_EMAIL,
      subject: `⚠️ Crédit expirant bientôt — ${credit.client?.name} — J-${daysLeft}`,
      html: baseTemplate(`
        <h2>Crédit bientôt expiré</h2>
        <p><strong>Client :</strong> ${credit.client?.name}</p>
        <p><strong>Montant restant :</strong> ${credit.amount.toLocaleString()} GNF</p>
        <p><strong>Date limite :</strong> ${deadline}</p>
        <p><strong>Jours restants :</strong> ${daysLeft}</p>
      `)
    });
  }
}

// ─── 7. Nouveau compte créé ──────────────────────────────────────────────────

export async function notifyAccountCreated({ name, email, role, tempPassword = null }) {
  if (!email) return;

  await sendMail({
    to:      email,
    subject: `🎉 Bienvenue sur ${process.env.APP_NAME ?? "notre plateforme"}`,
    html: baseTemplate(`
      <h2>Bienvenue ${name ?? ""} !</h2>
      <p>Votre compte a bien été créé sur <strong>${process.env.APP_NAME ?? "notre plateforme"}</strong>.</p>
      <table>
        <tr><th>Email</th><td>${email}</td></tr>
        <tr><th>Rôle</th><td>${role}</td></tr>
        ${tempPassword ? `<tr><th>Mot de passe temporaire</th><td><strong>${tempPassword}</strong></td></tr>` : ""}
      </table>
      ${tempPassword ? "<p>⚠️ Veuillez changer votre mot de passe dès votre première connexion.</p>" : ""}
    `)
  });

  if (process.env.ADMIN_EMAIL && email !== process.env.ADMIN_EMAIL) {
    await sendMail({
      to:      process.env.ADMIN_EMAIL,
      subject: `👤 Nouveau compte créé — ${name ?? email}`,
      html: baseTemplate(`
        <h2>Nouveau compte créé</h2>
        <p><strong>Nom :</strong> ${name ?? "—"}</p>
        <p><strong>Email :</strong> ${email}</p>
        <p><strong>Rôle :</strong> ${role}</p>
      `)
    });
  }
}

// ─── 8. Email marketing ──────────────────────────────────────────────────────

export async function sendMarketingEmail({ to, subject, title, body, ctaText, ctaUrl }) {
  if (!to || !subject) return;

  const recipients = Array.isArray(to) ? to : [to];

  for (const email of recipients) {
    await sendMail({
      to: email,
      subject,
      html: baseTemplate(`
        <h2>${title ?? subject}</h2>
        <p>${body}</p>
        ${ctaText && ctaUrl
          ? `<a href="${ctaUrl}" class="btn">${ctaText}</a>`
          : ""
        }
      `)
    });
  }
}
export type Enquiry = {
  guest_name: string;
  phone: string;
  email: string | null;
  arrival: string;
  departure: string;
  guests: number;
  listings: { name: string; host: string };
};

export function templateMessage(
  enquiry: Enquiry,
  recipient: string,
  reminder: boolean,
  language: string,
) {
  const { arrival, departure, guest_name, phone, email, guests, listings } =
    enquiry;
  const parameters = reminder
    ? [listings.name, arrival, departure]
    : [
        listings.host,
        listings.name,
        arrival,
        departure,
        String(guests),
        guest_name,
        "+" + phone,
        email || "Not provided",
      ];
  return {
    messaging_product: "whatsapp",
    to: recipient,
    type: "template",
    template: {
      name: reminder ? "stay_calendar_reminder" : "stay_booking_enquiry",
      language: { code: language },
      components: [
        {
          type: "body",
          parameters: parameters.map((text) => ({
            type: "text",
            text: text.replace(/\s+/g, " ").trim(),
          })),
        },
      ],
    },
  };
}

export async function validSignature(
  bytes: ArrayBuffer,
  signature: string,
  secret: string,
) {
  if (!secret || !/^sha256=[a-f0-9]{64}$/.test(signature)) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const mac = Uint8Array.from(signature.slice(7).match(/../g)!, (hex) =>
    parseInt(hex, 16),
  );
  return crypto.subtle.verify("HMAC", key, mac, bytes);
}

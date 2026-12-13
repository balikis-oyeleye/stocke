import env from "../configs/env";
import { resend } from "../configs/resend";
import { EmailDeliveryError } from "../utils/error";

interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export const sendEmail = async ({ to, subject, html }: EmailPayload) => {
  if (env.NODE_ENV === "development" && env.EMAIL_MODE === "mock") {
    console.log({
      to,
      subject,
      html,
    });

    return { id: "mock-email-id" };
  }

  const { data, error } = await resend.emails.send({
    from: "Stocke <onboarding@resend.dev>",
    to,
    subject,
    html,
  });

  if (error) {
    throw new EmailDeliveryError(error.message);
  }

  return data;
};

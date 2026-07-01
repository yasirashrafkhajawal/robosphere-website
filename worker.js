// Allowed website origins for browser requests.
const ALLOWED_ORIGINS = new Set([
  "https://robosphere.co.in",
  "https://www.robosphere.co.in",
]);

// Resend email delivery settings.
const RESEND_API_URL = "https://api.resend.com/emails";
const EMAIL_TO = "robosphere5@gmail.com";
const EMAIL_FROM = "RoboSphere <onboarding@resend.dev>";
const EMAIL_SUBJECT = "🚀 New Demo Request | RoboSphere Website";
const WEBSITE_URL = "https://robosphere.co.in";

export default {
  async fetch(request, env) {
    // Build CORS headers for trusted website origins only.
    const corsHeaders = getCorsHeaders(request);

    // Handle CORS preflight requests before any other logic.
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    // Accept enquiry submissions through POST only.
    if (request.method !== "POST") {
      return jsonResponse(
        { success: false, message: "Method not allowed." },
        405,
        corsHeaders,
        { Allow: "POST, OPTIONS" }
      );
    }

    // Reject browser requests from domains outside the approved website list.
    if (!isAllowedOrigin(request)) {
      return jsonResponse(
        { success: false, message: "Origin not allowed." },
        403,
        corsHeaders
      );
    }

    // Ensure the Resend API key exists without revealing its value.
    if (!env.RESEND_API_KEY) {
      return jsonResponse(
        { success: false, message: "Email service is not configured." },
        500,
        corsHeaders
      );
    }

    try {
      // Parse the submitted JSON body.
      let data;
      try {
        data = await parseJsonBody(request);
      } catch (parseError) {
        return jsonResponse(
          { success: false, message: "Request body must be valid JSON." },
          400,
          corsHeaders
        );
      }

      // Validate required enquiry fields before sending email.
      const validationError = validateEnquiry(data);
      if (validationError) {
        return jsonResponse(
          { success: false, message: validationError },
          400,
          corsHeaders
        );
      }

      // Generate a safe, professional HTML email.
      const submittedAt = new Date();
      const html = buildEmailHtml(data, submittedAt);

      // Send the enquiry email through Resend.
      const resendResponse = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: EMAIL_FROM,
          to: [EMAIL_TO],
          subject: EMAIL_SUBJECT,
          html,
        }),
      });

      // Handle Resend delivery failures without exposing vendor details.
      if (!resendResponse.ok) {
        return jsonResponse(
          { success: false, message: "Unable to send enquiry right now." },
          502,
          corsHeaders
        );
      }

      // Confirm successful enquiry delivery.
      return jsonResponse({ success: true }, 200, corsHeaders);
    } catch (error) {
      // Return a safe generic error and avoid exposing stack traces.
      return jsonResponse(
        { success: false, message: "Invalid request or temporary server error." },
        500,
        corsHeaders
      );
    }
  },
};

// Create CORS headers and echo only approved origins.
function getCorsHeaders(request) {
  const origin = request.headers.get("Origin");
  const headers = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };

  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

// Check whether the request came from an approved browser origin.
function isAllowedOrigin(request) {
  const origin = request.headers.get("Origin");
  return Boolean(origin && ALLOWED_ORIGINS.has(origin));
}

// Parse JSON and reject malformed bodies.
async function parseJsonBody(request) {
  const contentType = request.headers.get("Content-Type") || "";

  if (!contentType.toLowerCase().includes("application/json")) {
    throw new Error("Expected JSON request body.");
  }

  return request.json();
}

// Validate all required form fields.
function validateEnquiry(data) {
  if (!data || typeof data !== "object") {
    return "Request body must be valid JSON.";
  }

  const requiredFields = [
    "parentName",
    "inquiryType",
    "grade",
    "phone",
    "email",
  ];

  for (const field of requiredFields) {
    if (!isNonEmptyString(data[field])) {
      return `${field} is required.`;
    }
  }

  if (!isValidEmail(data.email)) {
    return "A valid email address is required.";
  }

  if (!isValidPhone(data.phone)) {
    return "A valid phone number is required.";
  }

  return null;
}

// Confirm a value is a non-empty string after trimming.
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// Validate email format with a practical browser-form friendly pattern.
function isValidEmail(email) {
  const normalizedEmail = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
}

// Validate phone length using digits only, allowing common separators in input.
function isValidPhone(phone) {
  const digitsOnly = phone.replace(/\D/g, "");
  return digitsOnly.length >= 7 && digitsOnly.length <= 15;
}

// Escape user-provided values before placing them into HTML.
function escapeHtml(value) {
  return String(value)
    .trim()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Build the HTML email body with inline CSS for broad email-client support.
function buildEmailHtml(data, submittedAt) {
  const safeParentName = escapeHtml(data.parentName);
  const safeInquiryType = escapeHtml(data.inquiryType);
  const safeGrade = escapeHtml(data.grade);
  const safePhone = escapeHtml(data.phone);
  const safeEmail = escapeHtml(data.email);
  const safeDate = escapeHtml(formatDate(submittedAt));
  const safeTime = escapeHtml(formatTime(submittedAt));
  const safeWebsite = escapeHtml(WEBSITE_URL);

  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;background:#f4f7fb;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
            <tr>
              <td style="background:#0f172a;color:#ffffff;padding:24px;text-align:center;">
                <h1 style="margin:0;font-size:26px;line-height:1.3;font-weight:700;">RoboSphere</h1>
                <p style="margin:8px 0 0;font-size:14px;line-height:1.5;color:#cbd5e1;">New website enquiry received</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;">
                  ${tableRow("Parent Name", safeParentName)}
                  ${tableRow("Inquiry Type", safeInquiryType)}
                  ${tableRow("Grade", safeGrade)}
                  ${tableRow("Phone", safePhone)}
                  ${tableRow("Email", safeEmail)}
                  ${tableRow("Date", safeDate)}
                  ${tableRow("Time", safeTime)}
                  ${tableRow("Website", safeWebsite)}
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

// Create one table row for the enquiry email.
function tableRow(label, value) {
  return `<tr>
    <td style="width:38%;padding:13px 16px;background:#f9fafb;border-bottom:1px solid #e5e7eb;font-size:14px;font-weight:700;color:#374151;">${label}</td>
    <td style="padding:13px 16px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#111827;">${value}</td>
  </tr>`;
}

// Format the submission date for India-based business operations.
function formatDate(date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "long",
    day: "2-digit",
  }).format(date);
}

// Format the submission time for India-based business operations.
function formatTime(date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}

// Return consistent JSON responses with no sensitive internals.
function jsonResponse(body, status, corsHeaders, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      ...extraHeaders,
      "Content-Type": "application/json; charset=UTF-8",
    },
  });
}

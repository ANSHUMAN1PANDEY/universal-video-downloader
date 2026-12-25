from __future__ import annotations

import logging
import re
import smtplib
import ssl
from email.message import EmailMessage

from app.config import (
    FEEDBACK_TO_EMAIL,
    SMTP_HOST,
    SMTP_PASS,
    SMTP_PORT,
    SMTP_USER,
)
from app.models import FeedbackRecord

logger = logging.getLogger("uvd.mailer")
_SAFE_EMAIL_RE = re.compile(r"^[^@\s\r\n]+@[^@\s\r\n]+\.[^@\s\r\n]+$")


def is_mailer_configured() -> bool:
    return bool(SMTP_HOST and SMTP_USER and SMTP_PASS and FEEDBACK_TO_EMAIL)


def send_feedback_email(record: FeedbackRecord) -> tuple[bool, str]:
    """Send a feedback submission privately to the owner's configured inbox."""
    if not is_mailer_configured():
        logger.info("Feedback %s saved to DB (SMTP not configured; skipping email).", record.id)
        return False, "SMTP not configured"

    msg = EmailMessage()
    msg["Subject"] = f"[UVD {record.category.upper()}] New Website Feedback (#{record.id})"
    msg["From"] = f"Universal Video Downloader <{SMTP_USER}>"
    msg["To"] = FEEDBACK_TO_EMAIL

    reply_to = (record.email or "").strip()
    if reply_to and _SAFE_EMAIL_RE.match(reply_to):
        msg["Reply-To"] = reply_to

    body_lines = [
        "New feedback submitted on Universal Video Downloader (UVD):",
        "",
        f"Category   : {record.category}",
        f"Feedback ID: {record.id}",
        f"Sender Mail: {reply_to or 'Not provided'}",
        f"Session ID : {record.session_id}",
        f"Submitted  : {record.created_at}",
        "",
        "Message:",
        "-" * 48,
        record.message,
        "-" * 48,
    ]
    msg.set_content("\n".join(body_lines))

    try:
        context = ssl.create_default_context()
        if SMTP_PORT == 465:
            with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=12, context=context) as server:
                server.login(SMTP_USER, SMTP_PASS)
                server.send_message(msg)
        else:
            with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=12) as server:
                server.ehlo()
                server.starttls(context=context)
                server.ehlo()
                server.login(SMTP_USER, SMTP_PASS)
                server.send_message(msg)
        logger.info("Dispatched feedback email for %s.", record.id)
        return True, "sent"
    except Exception as exc:
        logger.warning("Failed to send feedback email for %s: %s", record.id, exc)
        return False, str(exc)

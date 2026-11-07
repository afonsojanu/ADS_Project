import asyncio
import logging
import smtplib
from datetime import UTC, datetime, timedelta
from email.message import EmailMessage

from sqlalchemy import delete, select

from ads.database import session_factory
from ads.models import MailOutbox

logger = logging.getLogger(__name__)


def send_mail(settings, message: MailOutbox):
    email = EmailMessage()
    email["From"] = settings.smtp_from
    email["To"] = message.recipient
    email["Subject"] = message.subject
    email.set_content(message.body)
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=5) as smtp:
        if settings.smtp_starttls:
            smtp.starttls()
        if settings.smtp_user:
            smtp.login(settings.smtp_user, settings.smtp_password.get_secret_value())
        smtp.send_message(email)


async def mail_loop(app):
    settings = app.state.settings
    while True:
        async with session_factory(app.state.engine)() as session:
            try:
                await session.execute(
                    delete(MailOutbox).where(
                        MailOutbox.created_at < datetime.now(UTC) - timedelta(hours=1)
                    )
                )
                message = await session.scalar(
                    select(MailOutbox)
                    .where(MailOutbox.next_attempt_at <= datetime.now(UTC))
                    .order_by(MailOutbox.created_at)
                    .with_for_update(skip_locked=True)
                    .limit(1)
                )
                if message:
                    try:
                        await asyncio.to_thread(send_mail, settings, message)
                        await session.delete(message)
                    except (OSError, smtplib.SMTPException):
                        message.attempts += 1
                        message.next_attempt_at = datetime.now(UTC) + timedelta(
                            seconds=min(3600, 30 * 2 ** min(message.attempts, 7))
                        )
                        logger.warning("Falha de entrega de email, nova tentativa agendada")
                await session.commit()
            except Exception:
                await session.rollback()
                logger.exception("Não foi possível processar a fila de email")
        await asyncio.sleep(2)

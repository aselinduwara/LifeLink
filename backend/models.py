from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)

class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(190), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(16), nullable=False, index=True)
    verified = db.Column(db.Boolean, default=False, nullable=False)
    phone = db.Column(db.String(30), default="", nullable=False)
    district = db.Column(db.String(40), default="", nullable=False)
    blood_group = db.Column(db.String(3), default="", nullable=False)
    available = db.Column(db.Boolean, default=False, nullable=False)
    screening_ready = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=now, nullable=False)

class BloodRequest(db.Model):
    __tablename__ = "blood_requests"
    id = db.Column(db.Integer, primary_key=True)
    requester_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    hospital = db.Column(db.String(140), nullable=False)
    district = db.Column(db.String(40), nullable=False)
    blood_group = db.Column(db.String(3), nullable=False)
    units = db.Column(db.Integer, nullable=False)
    urgency = db.Column(db.String(16), nullable=False)
    notes = db.Column(db.String(500), default="", nullable=False)
    status = db.Column(db.String(16), default="pending", nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=now, nullable=False)

class Invitation(db.Model):
    __tablename__ = "invitations"
    __table_args__ = (db.UniqueConstraint("request_id", "donor_id", name="uq_request_donor"),)
    id = db.Column(db.Integer, primary_key=True)
    request_id = db.Column(db.Integer, db.ForeignKey("blood_requests.id"), nullable=False)
    donor_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    sender_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    status = db.Column(db.String(16), default="pending", nullable=False)
    created_at = db.Column(db.DateTime, default=now, nullable=False)

class Donation(db.Model):
    __tablename__ = "donations"
    id = db.Column(db.Integer, primary_key=True)
    invitation_id = db.Column(db.Integer, db.ForeignKey("invitations.id"), nullable=False, unique=True)
    recorded_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    donation_date = db.Column(db.Date, nullable=False)
    created_at = db.Column(db.DateTime, default=now, nullable=False)

class Notification(db.Model):
    __tablename__ = "notifications"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    message = db.Column(db.String(300), nullable=False)
    read = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=now, nullable=False)

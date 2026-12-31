import os, re, secrets
from datetime import date, timedelta
from functools import wraps
from pathlib import Path
import click
from dotenv import load_dotenv
from flask import Flask, request, jsonify, session, g, send_from_directory
from sqlalchemy.exc import IntegrityError
from sqlalchemy import event
from werkzeug.security import generate_password_hash, check_password_hash
from models import db, User, BloodRequest, Invitation, Donation, Notification, now
from matching import DISTRICTS, BLOOD_GROUPS, rank_donors

BASE = Path(__file__).resolve().parent
load_dotenv(BASE / ".env")
STAFF = ("staff", "admin")
DIST = BASE.parent / "frontend" / "dist"

def create_app(config=None):
    app = Flask(__name__, static_folder=None)
    app.config.update(
        SECRET_KEY=os.getenv("SECRET_KEY") or secrets.token_hex(32),
        SQLALCHEMY_DATABASE_URI=os.getenv("DATABASE_URL") or "sqlite:///" + str(BASE / "lifelink.db"),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=os.getenv("SESSION_COOKIE_SECURE", "").lower()=="true",
        DEMO_MODE=os.getenv("DEMO_MODE", "").lower()=="true",
        PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
        MAX_CONTENT_LENGTH=64*1024,
    )
    if config:
        app.config.update(config)
    db.init_app(app)
    with app.app_context():
        if db.engine.dialect.name == "sqlite":
            @event.listens_for(db.engine, "connect")
            def sqlite_foreign_keys(connection, record):
                connection.execute("PRAGMA foreign_keys=ON")

    def fail(message, status=400):
        return jsonify(error=message), status

    def data():
        payload = request.get_json(silent=True)
        return payload if isinstance(payload, dict) else {}

    def field(payload, key, maxlen, required=True):
        value = payload.get(key, "")
        if not isinstance(value, str) or len(value.strip()) > maxlen or (required and not value.strip()):
            raise ValueError(f"Enter a valid {key.replace('_', ' ')} (max {maxlen} characters).")
        return value.strip()

    def choice(payload, key, choices):
        value = payload.get(key)
        if not isinstance(value, str) or value not in choices:
            raise ValueError(f"Choose a valid {key.replace('_', ' ')}.")
        return value

    def boolean(payload, key):
        if not isinstance(payload.get(key), bool):
            raise ValueError(f"Invalid {key.replace('_', ' ')}.")
        return payload[key]

    def export_user(u, private=False):
        result = dict(id=u.id, name=u.name, role=u.role, verified=u.verified,
                      district=u.district, blood_group=u.blood_group, available=u.available,
                      screening_ready=u.screening_ready)
        if private:
            result.update(email=u.email, phone=u.phone)
        return result

    def export_request(r):
        return dict(id=r.id, hospital=r.hospital, district=r.district, blood_group=r.blood_group,
                    units=r.units, urgency=r.urgency, notes=r.notes, status=r.status,
                    requester_id=r.requester_id, created_at=r.created_at.isoformat() + "Z",
                    invitations=Invitation.query.filter_by(request_id=r.id).count())

    def export_invitation(i):
        r = db.session.get(BloodRequest, i.request_id)
        donor = db.session.get(User, i.donor_id)
        # Donors do not see patient notes or other users' personal details.
        return dict(id=i.id, request_id=r.id, hospital=r.hospital, district=r.district,
                    blood_group=r.blood_group, urgency=r.urgency, request_status=r.status,
                    status=i.status, donor_name=donor.name if g.user.role in STAFF else
                        ("You" if g.user.id==donor.id else f"Donor #{donor.id:04d}"),
                    created_at=i.created_at.isoformat()+"Z",
                    recorded=Donation.query.filter_by(invitation_id=i.id).first() is not None)

    def export_donation(d):
        i = db.session.get(Invitation, d.invitation_id)
        r = db.session.get(BloodRequest, i.request_id)
        u = db.session.get(User, i.donor_id)
        return dict(id=d.id, request_id=r.id, hospital=r.hospital, district=r.district,
                    blood_group=r.blood_group, donor_name=u.name if g.user.role in STAFF else "You",
                    donation_date=d.donation_date.isoformat())

    def notify(user_id, message):
        db.session.add(Notification(user_id=user_id, message=message[:300]))

    def token():
        if "csrf" not in session:
            session["csrf"] = secrets.token_urlsafe(32)
        return session["csrf"]

    @app.before_request
    def begin():
        g.user = db.session.get(User, session["uid"]) if session.get("uid") else None
        if request.path.startswith("/api/") and request.method in ("POST","PATCH","DELETE","PUT"):
            supplied = request.headers.get("X-CSRF-Token", "")
            if not session.get("csrf") or not secrets.compare_digest(session["csrf"], supplied):
                return fail("Session token expired. Refresh the page and try again.", 403)

    @app.after_request
    def headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "same-origin"
        response.headers["X-Frame-Options"] = "DENY"
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    def auth(*roles, verified=False):
        def decorator(fn):
            @wraps(fn)
            def wrapped(*args, **kwargs):
                if not g.user:
                    return fail("Please sign in first.", 401)
                if roles and g.user.role not in roles:
                    return fail("You do not have access to this action.", 403)
                if verified and not g.user.verified:
                    return fail("Account verification is required.", 403)
                return fn(*args, **kwargs)
            return wrapped
        return decorator

    def can_view(r):
        return (g.user.role in STAFF and g.user.verified) or r.requester_id == g.user.id

    @app.errorhandler(ValueError)
    def value_error(e):
        db.session.rollback()
        return fail(str(e))

    @app.errorhandler(IntegrityError)
    def integrity_error(e):
        db.session.rollback()
        return fail("This record already exists or conflicts with existing data.", 409)

    @app.get("/api/session")
    def get_session():
        return jsonify(user=export_user(g.user, True) if g.user else None, csrf=token(),
                       districts=DISTRICTS, blood_groups=BLOOD_GROUPS, demo_mode=app.config["DEMO_MODE"])

    @app.post("/api/register")
    def register():
        p = data()
        name = field(p,"name",100)
        email = field(p,"email",190).lower()
        password = field(p,"password",128)
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise ValueError("Enter a valid email address.")
        if len(password)<8:
            raise ValueError("Password must have at least 8 characters.")
        role = choice(p,"role",["donor","requester"])
        district = choice(p,"district",DISTRICTS)
        phone = field(p,"phone",30,False)
        group = choice(p,"blood_group",BLOOD_GROUPS) if role=="donor" else ""
        u = User(name=name,email=email,password_hash=generate_password_hash(password),
                 role=role,district=district,phone=phone,blood_group=group)
        db.session.add(u); db.session.commit()
        session.clear(); session["uid"]=u.id; session.permanent=True
        return jsonify(user=export_user(u,True),csrf=token()),201

    @app.post("/api/login")
    def login():
        p=data()
        email=field(p,"email",190).lower()
        password=field(p,"password",128)
        u=User.query.filter_by(email=email).first()
        if not u or not check_password_hash(u.password_hash,password):
            return fail("Incorrect email or password.",401)
        if "role" in p and p["role"] != u.role:
            return fail("This account belongs to a different role. Select the correct role and sign in again.",403)
        session.clear(); session["uid"]=u.id; session.permanent=True
        return jsonify(user=export_user(u,True),csrf=token())

    @app.post("/api/logout")
    def logout():
        session.clear()
        return jsonify(csrf=token())

    @app.patch("/api/profile")
    @auth()
    def profile():
        p=data(); u=g.user
        for key,maxlen in [("name",100),("phone",30)]:
            if key in p: setattr(u,key,field(p,key,maxlen,key=="name"))
        if "district" in p: u.district=choice(p,"district",DISTRICTS)
        if u.role=="donor":
            if "blood_group" in p: u.blood_group=choice(p,"blood_group",BLOOD_GROUPS)
            for key in ("available","screening_ready"):
                if key in p: setattr(u,key,boolean(p,key))
        db.session.commit()
        return jsonify(user=export_user(u,True))

    @app.get("/api/requests")
    @auth("requester",*STAFF)
    def requests_list():
        q=BloodRequest.query
        if g.user.role=="requester": q=q.filter_by(requester_id=g.user.id)
        elif not g.user.verified: return fail("Account verification is required.",403)
        return jsonify([export_request(r) for r in q.order_by(BloodRequest.created_at.desc()).all()])

    @app.post("/api/requests")
    @auth("requester",*STAFF,verified=True)
    def create_request():
        p=data(); units=p.get("units")
        if type(units) is not int or not 1<=units<=100:
            raise ValueError("Units must be a whole number between 1 and 100.")
        r=BloodRequest(requester_id=g.user.id,hospital=field(p,"hospital",140),
            district=choice(p,"district",DISTRICTS),blood_group=choice(p,"blood_group",BLOOD_GROUPS),
            units=units,urgency=choice(p,"urgency",["routine","urgent","critical"]),
            notes=field(p,"notes",500,False),status="open" if g.user.role in STAFF else "pending")
        db.session.add(r);db.session.flush()
        if r.status=="pending":
            for staff in User.query.filter(User.role.in_(STAFF),User.verified.is_(True)).all():
                notify(staff.id,f"Blood request LL-{r.id:04d} awaits review.")
        db.session.commit()
        return jsonify(export_request(r)),201

    @app.patch("/api/requests/<int:rid>/status")
    @auth("requester",*STAFF,verified=True)
    def request_status(rid):
        r=db.session.get(BloodRequest,rid)
        if not r or not can_view(r): return fail("Request not found.",404)
        status=choice(data(),"status",["open","rejected","fulfilled","cancelled"])
        allowed={"pending":{"open","rejected","cancelled"},"open":{"fulfilled","cancelled"}}
        if status not in allowed.get(r.status,set()) or (g.user.role=="requester" and status!="cancelled"):
            return fail("This status change is not allowed.",403)
        r.status=status
        notify(r.requester_id,f"Request LL-{r.id:04d} is now {status}.")
        if status in ("cancelled","fulfilled","rejected"):
            for inv in Invitation.query.filter_by(request_id=r.id).all():
                if inv.status=="pending": inv.status="closed"
                notify(inv.donor_id,f"Request LL-{r.id:04d} is now {status}.")
        db.session.commit()
        return jsonify(export_request(r))

    @app.get("/api/requests/<int:rid>/matches")
    @auth("requester",*STAFF,verified=True)
    def matches(rid):
        r=db.session.get(BloodRequest,rid)
        if not r or not can_view(r): return fail("Request not found.",404)
        if r.status!="open": return fail("Only open, staff-reviewed requests can be matched.",409)
        results=[]
        for u, score, reasons in rank_donors(User.query.filter_by(role="donor").all(),r):
            invite=Invitation.query.filter_by(request_id=rid,donor_id=u.id).first()
            results.append(dict(id=u.id,name=u.name if g.user.role in STAFF else f"Donor #{u.id:04d}",
                district=u.district,blood_group=u.blood_group,score=score,reasons=reasons,
                invitation_status=invite.status if invite else None))
        return jsonify(results)

    @app.post("/api/requests/<int:rid>/invite")
    @auth("requester",*STAFF,verified=True)
    def invite(rid):
        r=db.session.get(BloodRequest,rid)
        if not r or not can_view(r): return fail("Request not found.",404)
        if r.status!="open": return fail("Request is not open.",409)
        donor_id=data().get("donor_id")
        if type(donor_id) is not int: raise ValueError("Choose a donor.")
        donor=db.session.get(User,donor_id)
        if not donor or not rank_donors([donor],r): return fail("Donor is no longer a potential match.",409)
        i=Invitation(request_id=rid,donor_id=donor_id,sender_id=g.user.id)
        db.session.add(i)
        notify(donor_id,f"Donation invitation: {r.blood_group} at {r.hospital}, {r.district}. Review and respond in Invitations.")
        db.session.commit()
        return jsonify(message="Invitation sent."),201

    @app.get("/api/invitations")
    @auth()
    def invitations():
        q=Invitation.query
        if g.user.role=="donor": q=q.filter_by(donor_id=g.user.id)
        elif g.user.role=="requester": q=q.join(BloodRequest).filter(BloodRequest.requester_id==g.user.id)
        elif not g.user.verified: return fail("Account verification is required.",403)
        return jsonify([export_invitation(i) for i in q.order_by(Invitation.created_at.desc()).all()])

    @app.patch("/api/invitations/<int:iid>")
    @auth("donor",verified=True)
    def respond(iid):
        i=db.session.get(Invitation,iid)
        if not i or i.donor_id!=g.user.id: return fail("Invitation not found.",404)
        r=db.session.get(BloodRequest,i.request_id)
        if i.status!="pending" or r.status!="open": return fail("This invitation is closed.",409)
        i.status=choice(data(),"status",["accepted","declined"])
        for uid in {i.sender_id,r.requester_id}:
            notify(uid,f"A donor {i.status} the invitation for LL-{r.id:04d}.")
        db.session.commit()
        return jsonify(export_invitation(i))

    @app.get("/api/donations")
    @auth("donor",*STAFF)
    def donations():
        q=Donation.query.join(Invitation)
        if g.user.role=="donor": q=q.filter(Invitation.donor_id==g.user.id)
        elif not g.user.verified: return fail("Account verification is required.",403)
        return jsonify([export_donation(d) for d in q.order_by(Donation.donation_date.desc()).all()])

    @app.post("/api/donations")
    @auth(*STAFF,verified=True)
    def record_donation():
        p=data(); iid=p.get("invitation_id")
        if type(iid) is not int: raise ValueError("Choose an invitation.")
        i=db.session.get(Invitation,iid)
        if not i or i.status!="accepted": return fail("An accepted invitation is required.",409)
        r=db.session.get(BloodRequest,i.request_id)
        if r.status!="open": return fail("Record donations before closing the request.",409)
        if p.get("confirmed_by_staff") is not True:
            raise ValueError("Confirm that hospital staff recorded the completed donation.")
        try: day=date.fromisoformat(field(p,"donation_date",10))
        except ValueError: raise ValueError("Enter a valid donation date.")
        if day>now().date() or day<i.created_at.date():
            raise ValueError("Donation date must be between the invitation date and today.")
        d=Donation(invitation_id=i.id,recorded_by=g.user.id,donation_date=day)
        db.session.add(d)
        notify(i.donor_id,f"Your donation at {r.hospital} was recorded. Thank you!")
        db.session.commit()
        return jsonify(export_donation(d)),201

    @app.get("/api/donors")
    @auth("requester",*STAFF,verified=True)
    def donors():
        q=User.query.filter_by(role="donor")
        # Requesters receive only opted-in, verified profiles; staff can review accounts.
        if g.user.role=="requester": q=q.filter_by(verified=True,available=True)
        group=request.args.get("blood_group")
        district=request.args.get("district")
        if group: q=q.filter_by(blood_group=group)
        if district: q=q.filter_by(district=district)
        results=[]
        for u in q.order_by(User.id).all():
            row=export_user(u, g.user.role in STAFF)
            if g.user.role=="requester": row["name"]=f"Donor #{u.id:04d}"
            results.append(row)
        return jsonify(results)

    @app.get("/api/users")
    @auth(*STAFF,verified=True)
    def users():
        q=User.query
        if g.user.role=="staff": q=q.filter(User.role.in_(["donor","requester"]))
        return jsonify([export_user(u,True) for u in q.order_by(User.id.desc()).all()])

    @app.patch("/api/users/<int:uid>/verification")
    @auth(*STAFF,verified=True)
    def verify(uid):
        u=db.session.get(User,uid)
        if not u or u.role=="admin" or (u.role=="staff" and g.user.role!="admin"):
            return fail("Account cannot be modified.",403)
        u.verified=boolean(data(),"verified")
        notify(u.id, "Your account has been verified." if u.verified else "Your account verification has been withdrawn.")
        db.session.commit()
        return jsonify(export_user(u,True))

    @app.get("/api/notifications")
    @auth()
    def notifications():
        return jsonify([dict(id=n.id,message=n.message,read=n.read,created_at=n.created_at.isoformat()+"Z")
            for n in Notification.query.filter_by(user_id=g.user.id).order_by(Notification.created_at.desc()).all()])

    @app.post("/api/notifications/read")
    @auth()
    def read_notifications():
        Notification.query.filter_by(user_id=g.user.id,read=False).update({"read":True})
        db.session.commit()
        return jsonify(message="Notifications marked as read.")

    @app.get("/api/dashboard")
    @auth()
    def dashboard():
        u=g.user
        stats=dict(unread=Notification.query.filter_by(user_id=u.id,read=False).count())
        if u.role=="donor":
            stats.update(invitations=Invitation.query.filter_by(donor_id=u.id,status="pending").count(),
                accepted=Invitation.query.filter_by(donor_id=u.id,status="accepted").count(),
                donations=Donation.query.join(Invitation).filter(Invitation.donor_id==u.id).count(),
                available=u.available)
        elif u.role=="requester" or not u.verified:
            q=BloodRequest.query.filter_by(requester_id=u.id)
            stats.update(requests=q.count(),open=q.filter_by(status="open").count(),
                pending=q.filter_by(status="pending").count(),fulfilled=q.filter_by(status="fulfilled").count())
        else:
            stats.update(donors=User.query.filter_by(role="donor").count(),
                available=User.query.filter_by(role="donor",available=True,verified=True).count(),
                open=BloodRequest.query.filter_by(status="open").count(),
                pending=BloodRequest.query.filter_by(status="pending").count(),
                fulfilled=BloodRequest.query.filter_by(status="fulfilled").count(),
                donations=Donation.query.count(),unverified=User.query.filter_by(verified=False).count())
            stats["groups"]={group:User.query.filter_by(role="donor",blood_group=group,available=True,verified=True).count()
                for group in BLOOD_GROUPS}
        return jsonify(stats)

    @app.cli.command("init-db")
    def init_db():
        db.create_all()
        click.echo("Database tables ready.")

    @app.cli.command("create-staff")
    @click.option("--name",prompt=True)
    @click.option("--email",prompt=True)
    @click.option("--role",type=click.Choice(STAFF),prompt=True)
    @click.password_option()
    def create_staff(name,email,role,password):
        db.create_all()
        if len(password)<8: raise click.ClickException("Use at least 8 characters.")
        if User.query.filter_by(email=email.lower()).first(): raise click.ClickException("Account exists.")
        db.session.add(User(name=name,email=email.lower().strip(),role=role,
                            password_hash=generate_password_hash(password),verified=True))
        db.session.commit();click.echo("Staff account created.")

    @app.cli.command("seed-demo")
    def seed_demo():
        db.create_all()
        if User.query.first():
            raise click.ClickException("Demo seed requires an empty database; no existing data was changed.")
        from seed import seed
        seed()
        click.echo("Fictional demo data created. See README for login credentials.")

    @app.get("/")
    @app.get("/<path:path>")
    def frontend(path=""):
        if path.startswith("api/"): return fail("Endpoint not found.",404)
        if path and (DIST/path).is_file(): return send_from_directory(DIST,path)
        if (DIST/"index.html").is_file(): return send_from_directory(DIST,"index.html")
        return "LifeLink API is running. Start the Vite frontend or build it with npm run build.",200

    return app

app=create_app()

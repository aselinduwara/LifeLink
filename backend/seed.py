"""Fictional records for local demonstration only."""
from werkzeug.security import generate_password_hash
from models import db, User, BloodRequest, Invitation, Donation, Notification, now
from datetime import timedelta

def seed():
    pw=generate_password_hash("LifeLinkDemo123!")
    def user(name,email,role,district="Colombo",group="",available=False,verified=True,ready=False):
        u=User(name=name,email=email,password_hash=pw,role=role,district=district,
               blood_group=group,available=available,verified=verified,screening_ready=ready)
        db.session.add(u);db.session.flush();return u
    admin=user("Demo Administrator","admin@lifelink.test","admin")
    staff=user("Nethmi Perera","staff@lifelink.test","staff")
    requester=user("Kavindu Silva","requester@lifelink.test","requester")
    donor=user("Amani Fernando","donor@lifelink.test","donor","Colombo","O+",True,True,True)
    ds=[]
    for idx,(name,group,district,available) in enumerate([
        ("Dinuka Perera","O+","Gampaha",True),("Sewmini Jayasinghe","A+","Colombo",True),
        ("Ravindu Silva","B+","Kandy",True),("Ishara De Silva","O-","Galle",True),
        ("Tharushi Bandara","AB+","Colombo",True),("Kasun Kumara","A-","Kalutara",True),
        ("Hiruni Dissanayake","O+","Colombo",True),("Malith Jayawardena","B-","Kandy",False),
        ("Sachini Peiris","AB-","Matara",True),("Nimal Rathnayake","A+","Gampaha",True),
        ("Isuru Wijeratne","O+","Colombo",False),("Anjali Dias","B+","Colombo",True)]):
        ds.append(user(name,f"donor{idx+2}@lifelink.test","donor",district,group,available,True,idx%3!=0))
    user("New Demo Donor","newdonor@lifelink.test","donor","Colombo","O+",True,False)
    user("New Demo Requester","newrequester@lifelink.test","requester",verified=False)
    reqs=[]
    for idx,(hospital,dist,group,units,urgency,status) in enumerate([
        ("Demo General Hospital","Colombo","O+",3,"critical","open"),
        ("Demo Teaching Hospital","Kandy","A+",2,"urgent","open"),
        ("Demo District Hospital","Galle","O-",1,"urgent","pending"),
        ("Demo Community Hospital","Gampaha","B+",2,"routine","open"),
        ("Demo General Hospital","Colombo","AB+",1,"routine","fulfilled"),
        ("Demo Teaching Hospital","Kandy","B- ",2,"routine","cancelled")]):
        r=BloodRequest(requester_id=requester.id,hospital=hospital,district=dist,blood_group=group.strip(),
            units=units,urgency=urgency,status=status,notes="Fictional demonstration request. Staff review required.",
            created_at=now()-timedelta(days=idx))
        db.session.add(r);db.session.flush();reqs.append(r)
    inv=Invitation(request_id=reqs[0].id,donor_id=donor.id,sender_id=staff.id)
    previous=Invitation(request_id=reqs[4].id,donor_id=ds[4].id,sender_id=staff.id,status="accepted",
                        created_at=now()-timedelta(days=5))
    db.session.add_all([inv,previous]);db.session.flush()
    db.session.add(Donation(invitation_id=previous.id,recorded_by=staff.id,donation_date=(now()-timedelta(days=4)).date()))
    db.session.add_all([
        Notification(user_id=donor.id,message="You have a new donation invitation. Review it in Invitations."),
        Notification(user_id=admin.id,message="A blood request is awaiting staff review."),
        Notification(user_id=staff.id,message="Two new accounts are awaiting verification."),
        Notification(user_id=requester.id,message="Your request LL-0001 has been approved and is open."),
    ])
    db.session.commit()

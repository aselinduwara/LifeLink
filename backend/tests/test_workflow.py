"""Run: python -m unittest discover -s tests -v"""
import unittest
from datetime import date
from app import create_app
from models import db
from seed import seed

class LifeLinkTest(unittest.TestCase):
    def setUp(self):
        self.app=create_app({"TESTING":True,"SECRET_KEY":"test-only","SQLALCHEMY_DATABASE_URI":"sqlite:///:memory:"})
        with self.app.app_context():
            db.create_all();seed()
        self.client=self.app.test_client()
        self.csrf=self.client.get("/api/session").json["csrf"]

    def send(self,path,method="GET",body=None,expected=200):
        result=self.client.open("/api"+path,method=method,json=body,headers={"X-CSRF-Token":self.csrf})
        self.assertEqual(result.status_code,expected,result.get_json())
        j=result.get_json()
        if isinstance(j,dict) and "csrf" in j: self.csrf=j["csrf"]
        return j

    def login(self,role):
        return self.send("/login","POST",{"email":role+"@lifelink.test","password":"LifeLinkDemo123!"})["user"]

    def test_complete_staff_request_donation_workflow(self):
        self.login("requester")
        r=self.send("/requests","POST",{"hospital":"Test Hospital","district":"Colombo","blood_group":"O+","units":2,"urgency":"urgent","notes":"Demo only"},201)
        self.assertEqual(r["status"],"pending")
        self.send(f"/requests/{r['id']}/matches",expected=409)
        self.send(f"/requests/{r['id']}/status","PATCH",{"status":"open"},403)
        self.login("staff")
        self.send(f"/requests/{r['id']}/status","PATCH",{"status":"open"})
        matches=self.send(f"/requests/{r['id']}/matches")
        self.assertTrue(matches)
        self.assertEqual(matches[0]["score"],100)
        self.assertTrue(all(m["blood_group"]=="O+" for m in matches))
        donor_id=matches[0]["id"]
        self.login("requester")
        masked=self.send(f"/requests/{r['id']}/matches")[0]
        self.assertTrue(masked["name"].startswith("Donor #"))
        self.assertNotIn("email",masked)
        self.send(f"/requests/{r['id']}/invite","POST",{"donor_id":donor_id},201)
        self.send(f"/requests/{r['id']}/invite","POST",{"donor_id":donor_id},409)
        self.login("donor")
        inv=next(i for i in self.send("/invitations") if i["request_id"]==r["id"])
        self.send("/invitations/"+str(inv["id"]),"PATCH",{"status":"accepted"})
        self.send("/requests",expected=403)
        self.login("staff")
        body={"invitation_id":inv["id"],"donation_date":date.today().isoformat(),"confirmed_by_staff":False}
        self.send("/donations","POST",body,400)
        body["confirmed_by_staff"]=True
        self.send("/donations","POST",body,201)
        self.send("/donations","POST",body,409)
        self.send(f"/requests/{r['id']}/status","PATCH",{"status":"fulfilled"})
        self.login("donor")
        self.assertEqual(len(self.send("/donations")),1)
        self.assertGreater(len(self.send("/notifications")),0)
        self.send("/notifications/read","POST")
        self.assertTrue(all(n["read"] for n in self.send("/notifications")))

    def test_access_and_validation(self):
        self.send("/dashboard",expected=401)
        self.assertEqual(self.client.post("/api/login",json={}).status_code,403)
        p={"name":"New user","email":"fresh@example.test","password":"Password123!","role":"admin","district":"Colombo","blood_group":"O+"}
        self.send("/register","POST",p,400)
        p["role"]="requester"
        u=self.send("/register","POST",p,201)["user"]
        self.assertFalse(u["verified"])
        self.send("/requests","POST",{},403)
        self.send("/users",expected=403)
        self.login("admin")
        self.send(f"/users/{u['id']}/verification","PATCH",{"verified":True})
        self.send("/logout","POST")
        self.send("/login","POST",{"email":p["email"],"password":p["password"]})
        self.send("/requests","POST",{"units":0},400)
        self.send("/requests/1/matches",expected=404)
        self.assertEqual(self.send("/requests"),[])
        donors=self.send("/donors")
        self.assertTrue(all(d["verified"] and d["available"] and "email" not in d for d in donors))

    def test_availability_and_district(self):
        u=self.login("donor")
        self.send("/profile","PATCH",{"available":False})
        self.login("staff")
        self.assertNotIn(u["id"],[m["id"] for m in self.send("/requests/1/matches")])
        self.assertTrue(all(d["district"]=="Kandy" for d in self.send("/donors?district=Kandy")))

    def test_staff_review_and_donor_privacy(self):
        self.login("donor")
        self.send("/donors",expected=403)
        self.send("/users",expected=403)
        self.send("/invitations/999","PATCH",{"status":"accepted"},404)
        self.login("staff")
        self.send("/users/1/verification","PATCH",{"verified":False},403)
        self.send("/requests/3/status","PATCH",{"status":"rejected"})
        self.send("/requests/3/matches",expected=409)

if __name__=="__main__":
    unittest.main()

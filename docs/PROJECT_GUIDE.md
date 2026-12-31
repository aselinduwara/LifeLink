# LifeLink — Implementation guide

## Scope and use cases
The original proposal identifies fragmented calls and messages, difficulty locating available donors, and delays coordinating blood requests. This implementation provides four user roles with workflows described below. It uses exact recorded group matching only, not blood-product-specific compatibility.

| Use case | Donor | Requester | Staff | Admin |
|---|---|---|---|---|
| Self-register | Yes | Yes | CLI only | CLI only |
| Edit own profile | Yes | Yes | Yes | Yes |
| Submit and view blood requests | No | Own, verified | All, verified | All, verified |
| Approve/reject/fulfill request | No | Cancel own only | Yes | Yes |
| Search donors / potential matches | No | Yes, anonymized | Yes | Yes |
| Invite matched donor | No | Own approved requests | Yes | Yes |
| Respond to invitation | Own | No | No | No |
| Record completed donation | No | No | Yes | Yes |
| View donation records | Own | No | All | All |
| Verify users | No | No | Donor/requester | Donor/requester/staff |
| In-app notifications | Own | Own | Own | Own |

## Architecture

React UI -> same-origin Flask JSON API -> SQLAlchemy -> MySQL or SQLite.
Flask verifies the session and role server-side for every restricted route. Vite's proxy is used during development; the compiled frontend is served by Flask in demo mode. The API client obtains a per-session CSRF token from /api/session and attaches it to mutation requests. Passwords are hashed with Werkzeug. The database stores the status and history of each request.

## Database relationships

- users (PK id): email unique, name, password hash, role, administrative verification; donor blood group/district/availability/screening preference.
- blood_requests (PK id, FK requester_id -> users): hospital, requested blood group, district, units, urgency, coordination note, status.
- invitations (PK id, FK request_id -> blood_requests, donor_id/sender_id -> users): one invitation per donor per request (unique pair); response state.
- donations (PK id, FK invitation_id -> invitations, recorded_by -> users): one staff-recorded donation per accepted invitation; date.
- notifications (PK id, FK user_id -> users): message, read status, timestamp.

Relationship: one user to many requests; one request to many invitations; one donor to many invitations; one invitation to zero or one donation; one user to many notifications.

## Matching algorithm

Hard filters: role=donor; verified platform account; available; same recorded blood group.
Score for the remaining potential matches:
- 60 base points for same recorded group and the availability/account gates.
- +30 for the same district.
- +10 for willingness to attend staff screening.
Sort by descending score and ascending donor ID as tie-breaker. A 100/100 score means only that all ranking preferences are met, not confirmed eligibility. No distance calculation, compatibility inference, clinical tests or cross-group suggestions are performed.

## Status flows

Request: pending -> open or rejected or cancelled; open -> fulfilled or cancelled. Staff-created requests start open. Requester may cancel only their own pending/open request; staff approves, rejects or marks fulfilled. Closing a request closes pending invitations.

Invitation: pending -> accepted / declined by invited verified donor while request open; pending -> closed when request closes. Staff can record a donation only on an accepted invitation while its request is open and after explicit confirmation. Duplicate invitation and donation records are prevented by unique database constraints.

## API reference

All routes begin with /api. Requests with mutations require X-CSRF-Token from GET /api/session and the session cookie. JSON bodies are used. Server returns {error: message} on validation/authorization errors.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /session | Current user, CSRF, reference district/group data |
| POST | /register | name,email,password,role,district,phone,blood_group (donor) |
| POST | /login | email,password |
| POST | /logout | End session |
| PATCH | /profile | name,phone,district,blood_group,available,screening_ready |
| GET | /dashboard | Role-specific counts |
| GET / POST | /requests | List or submit request; hospital,district,blood_group,units,urgency,notes |
| PATCH | /requests/:id/status | status |
| GET | /requests/:id/matches | Ranked potential matches for open request |
| POST | /requests/:id/invite | donor_id |
| GET | /invitations | Role-scoped invitation list |
| PATCH | /invitations/:id | status accepted/declined |
| GET / POST | /donations | List or record; invitation_id, donation_date, confirmed_by_staff |
| GET | /donors | Optional blood_group, district query filters |
| GET | /users | Staff/admin account management |
| PATCH | /users/:id/verification | verified boolean |
| GET | /notifications | Current user's notifications |
| POST | /notifications/read | Mark current user's notifications read |

## Test checklist

Automated tests live in backend/tests/test_workflow.py. For manual checks:
- Account sign-in, invalid password, sign-out, unauthorized API requests.
- Register a donor/requester, verify via staff, update donor profile.
- Request lifecycle: create pending, approve, find matches, send invitation, respond, record donation and mark fulfilled.
- Try sending a duplicate invitation or recording a duplicate donation; expect an error.
- Check requester's donor directory masks donor identity and excludes unavailable/unverified donors.
- Use map, blood group/district filters and mobile navigation.
- Check pending/accepted invitations and notification read status.
- Verify MySQL setup separately on your machine before submission.

## Future work

Optional email/SMS notifications; verified institutional integrations; audit trails, production authentication/security review, map services based on opt-in coarse location, consent and data retention controls. No future feature should substitute for clinical verification.

## Verification performed

- React production build succeeded.
- Four automated backend workflow test cases passed with in-memory SQLite.
- Browser smoke checks passed for admin dashboard, request details and potential matches, donor directory filters, user management, profile, donor invitation page, and mobile navigation. Screenshots in docs/screenshots show fictional data.
- Live MySQL integration and production-grade security testing remain to be completed locally.

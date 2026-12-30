# KIBAR Leeds services

Use Node.js 24 with a writable persistent directory and curl. Run `npm start`.
Serve through HTTPS. This version uses the Node server. A static copy of public/
cannot run bookings, moderation, or reports. No Cloudflare or Google account is
required. The older Sheets experiment is not the active booking route.

## Owners and storage

Set independent, randomly generated KIBAR_ADMIN and KIBAR_CARE secrets (at least
20 characters each). Without these, first start creates ADMIN.key and CARE.key
in private/ or KIBAR_DATA. Keep this directory outside public/. Do not send
keys in links, store them in Git, or share the care key with general organisers.
Use /insights.html. The login lasts in the tab until logout or 15 minutes after
the last dashboard request. The care login shows private callback contacts only.

Store and back up community.sqlite on an access-controlled volume. A new database
imports existing bookings once from jumat-berkah.sqlite for 18 December 2026.
Set a deletion schedule for contacts, booking data and backups before production.
Offers disappear from the public page after 30 days. Remove fulfilled requests
using Hapus. Review every title for contact details before publishing it.
Work with consenting adults, arrange introductions privately and avoid recording
children's details or case histories. Follow-up is manual. No messages are sent.

## Friday lunch

Publish one confirmed Friday at a time under Atur agenda. The venue is Woodsley
Terrace Park and the start time is 13:00 London time. A new date means a fresh
ticket and fresh calendar download. Cancellations and notes appear on the web,
without automatic updates to saved calendars. No end time is assumed.
A family ticket checks in the whole party. Adjust group size before check-in.
Select the correct date. Scan the ticket or search by code, verify the party,
then confirm once. Camera scanning requires BarcodeDetector and HTTPS. A phone
camera can open the QR link separately. Access still requires an organiser key.

## VisitBeat

Set KIBAR_VISITBEAT_JOIN only to the public KIBAR enrolment URL on visitbeat.com.
In VisitBeat Customers, download the active member CSV. In Insights, load it
locally and search by name. Supported headings include Name, Full Name, Member
Name and Customer Name. Names are discarded on logout. Verify the actual pass
in VisitBeat. Tick Kartu VisitBeat diperiksa for one verified pass holder on
that group ticket. This counts tickets with a checked pass, not every member
of the party. No loyalty points are changed. There is no automatic VisitBeat
sync. Keep downloaded CSVs private.

Run `node --test tests/community.test.mjs` with temporary data to test the routes.
